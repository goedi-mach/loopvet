import { timingSafeEqual } from 'node:crypto';
import { requireRole } from './_auth.js';
import {
  buildReminderEmail, fetchByIds, isValidEmail, loadTemplate, loadTriggers,
  logSendFailure, nextClinicDate, sbFetch, sbInsert, sbPatchRows, sendBatch,
} from './_email.js';
import { fromAddress, loadOrg, orgTemplateVars, orgToday } from './_org.js';

// Nightly job (Vercel cron): emails reminders for vaccinations due about 2 weeks and 1 week out.
// Sender, logo, links and footer come from the Settings page (see _org.js).

function addDays(ymd, n) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

// Reminders go out for vaccinations due within a 3-day window around N weeks from today
// (in the organization's time zone).
async function getDateWindow(weeksOut) {
  const today = await orgToday();
  const center = weeksOut * 7;
  return { start: addDays(today, center - 1), end: addDays(today, center + 1) };
}

// True only when the request carries the cron secret (Vercel adds it automatically
// when a CRON_SECRET environment variable exists).
function isCron(req) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given    = Buffer.from(req.headers.authorization || '');
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

// Atomically mark a reminder as "ours". Only one run can win this for a given row.
async function claim(vaxId, sentField) {
  const rows = await sbPatchRows(
    `vaccinations?id=eq.${encodeURIComponent(vaxId)}&${sentField}=eq.false`,
    { [sentField]: true }
  );
  return rows.length === 1;
}

async function unclaim(vaxIds, sentField) {
  for (let i = 0; i < vaxIds.length; i += 100) {
    const chunk = vaxIds.slice(i, i + 100);
    const rows = await sbPatchRows(`vaccinations?id=in.(${chunk.join(',')})`, { [sentField]: false });
    if (rows.length !== chunk.length) {
      console.error(`Could not release ${chunk.length - rows.length} reminder flag(s) after a failed send; use Reset Flags in the Sent Log.`);
    }
  }
}

// Remembers results for one run, so the same template or clinic date isn't fetched for every record.
function cached(load) {
  const cache = new Map();
  return (...args) => {
    const key = args.join('|');
    if (!cache.has(key)) cache.set(key, load(...args));
    return cache.get(key);
  };
}

// ─── PROCESS REMINDERS ─────────────────────────────────────────
async function processReminders(weeksOut, sentField) {
  // A missing sender address stops the run here, before any reminder is claimed
  const org  = await loadOrg();
  const from = fromAddress(org);
  const orgVars = orgTemplateVars(org);
  const { start, end } = await getDateWindow(weeksOut);
  const templateKey    = weeksOut === 2 ? 'reminder_2w' : 'reminder_1w';
  const stats = { found: 0, queued: 0, sent: 0, failed: 0, skipped: 0, claimedElsewhere: 0, logFailures: 0 };

  // Vaccinations due in the window that haven't had this reminder yet.
  const records = await sbFetch(
    `vaccinations?select=id,vaccine_name,next_due,` +
    `pets(id,name,archived,clients(id,name,email,zip,preferred_language,archived))` +
    `&next_due=gte.${start}&next_due=lte.${end}&${sentField}=eq.false&order=id.asc&limit=1000`
  );
  stats.found = records.length;
  if (!records.length) return stats;

  const getTpl        = cached(loadTemplate);
  const getNextClinic = cached(nextClinicDate);

  // Triggers for this reminder type, and their templates.
  const triggers = await loadTriggers(templateKey);
  await Promise.all(triggers.flatMap(t => [getTpl(t.template_en), getTpl(t.template_es)]));

  // All pets for the clients involved, in one go (for trigger conditions).
  const clientIds = [...new Set(records.map(v => v.pets?.clients?.id).filter(Boolean))];
  const allPets = clientIds.length
    ? await fetchByIds('pets', 'client_id', clientIds,
        'archived=eq.false&select=id,client_id,altered,microchip_number&limit=5000')
    : [];
  const petsByClient = {};
  allPets.forEach(p => { (petsByClient[p.client_id] ||= []).push(p); });

  const sendQueue = [];

  for (const vax of records) {
    const pet    = vax.pets;
    const client = pet?.clients;
    if (!pet || !client || pet.archived || client.archived) { stats.skipped++; continue; }
    if (!isValidEmail(client.email)) { stats.skipped++; continue; }

    const email = await buildReminderEmail({
      org, orgVars, vax, pet, client,
      clientPets: petsByClient[client.id] || [],
      templateKey, triggers, getTpl, getNextClinic,
    });
    if (!email) {
      console.warn(`Missing template for a ${templateKey} reminder, skipping`);
      stats.skipped++;
      continue;
    }

    sendQueue.push({
      client, vaxId: vax.id, subject: email.subject, html: email.html,
      tags: [
        { name: 'client_id',      value: String(client.id) },
        { name: 'email_type',     value: email.emailType },
        { name: 'vaccination_id', value: String(vax.id) },
      ],
    });
  }
  stats.queued = sendQueue.length;

  // ── BATCH SEND ──────────────────────────────────────────────
  const BATCH_CHUNK = 100; // Resend's per-call max
  for (let i = 0; i < sendQueue.length; i += BATCH_CHUNK) {
    const chunk = sendQueue.slice(i, i + BATCH_CHUNK);

    // Claim first: only reminders we actually flipped from "not sent" to "sent" are ours to email.
    // A second overlapping run loses the claim and sends nothing, so nobody is emailed twice.
    const claims = await Promise.all(chunk.map(item => claim(item.vaxId, sentField)));
    const mine = chunk.filter((_, idx) => claims[idx]);
    stats.claimedElsewhere += chunk.length - mine.length;
    if (!mine.length) continue;

    try {
      const resendIds = await sendBatch(mine.map(item => ({
        to:      item.client.email.trim(),
        subject: item.subject,
        html:    item.html,
        tags:    item.tags,
      })), from);
      stats.sent += mine.length;

      const logged = await Promise.all(mine.map((item, idx) =>
        sbInsert('reminder_email_log', {
          vaccination_id:  item.vaxId,
          reminder_type:   weeksOut === 2 ? '2w' : '1w',
          resend_email_id: resendIds[idx] || null,
        }, { ignoreDuplicates: true })
      ));
      stats.logFailures += logged.filter(ok => !ok).length;
    } catch (batchErr) {
      console.error(`Batch send failed for ${mine.length} reminder(s): ${batchErr.message}`);
      stats.failed += mine.length;
      // Hand the reminders back so tomorrow's run retries them, and show the failure in the app.
      await unclaim(mine.map(item => item.vaxId), sentField);
      await Promise.all(mine.map(item => logSendFailure({
        client_id: item.client.id, email: item.client.email, context: templateKey, error: batchErr.message,
      })));
    }
  }

  return stats;
}

// ─── MAIN HANDLER ─────────────────────────────────────────────
export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Allowed: the scheduler (with CRON_SECRET) or a signed-in admin running it by hand.
  if (!isCron(req)) {
    const caller = await requireRole(req, res, ['admin']);
    if (!caller) return;
  }

  const results = {};
  const errors  = [];
  for (const [name, weeks, field] of [
    ['twoWeek', 2, 'reminder_2w_sent'],
    ['oneWeek', 1, 'reminder_1w_sent'],
  ]) {
    try {
      results[name] = await processReminders(weeks, field);
    } catch (e) {
      console.error(`[${name}] ${e.message}`);
      errors.push(`${name}: ${e.message}`);
      results[name] = null;
    }
  }

  console.log(JSON.stringify({ job: 'send-reminders', results, errors }));

  if (errors.length) return res.status(500).json({ ok: false, errors, results });
  return res.status(200).json({ ok: true, results });
}
