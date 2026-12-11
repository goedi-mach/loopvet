import { requireRole } from './_auth.js';
import {
  buildTriggerBlock, emailHtml, evaluateConditions, fetchByIds, fill, isValidEmail,
  loadTemplate, loadTriggers, logSendFailure, sbFetch, sbInsert, sendBatch,
} from './_email.js';
import { chipRegisterUrl, esc, fromAddress, loadOrg, orgTemplateVars, orgToday } from './_org.js';

// "Thanks for coming" email after a clinic, sent in batches from the Reminders page.
// Sender, logo, links and footer come from the Settings page (see _org.js).

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ─── LOAD MAIN EMAIL TEMPLATES (subject + EN/ES body) ─────────
async function getMainTemplates(prefix) {
  const ids = [`${prefix}_subject`, `${prefix}_en`, `${prefix}_es`];
  const map = {};
  await Promise.all(ids.map(async id => {
    const tpl = await loadTemplate(id);
    if (tpl) map[id] = tpl;
  }));
  return map;
}

// ─── NEXT BOOSTER CLINIC ───────────────────────────────────────
async function getNextBoosterClinic(afterDate) {
  const records = await sbFetch(
    `events?clinic_type=eq.Booster%20Clinic&completed=eq.false&event_date=gt.${afterDate}&order=event_date.asc&limit=1`
  );
  if (!Array.isArray(records) || !records.length) return null;
  const e    = records[0];
  const date = new Date(e.event_date + 'T12:00:00');
  const loc  = esc(e.location);
  return {
    date: e.event_date, // raw ISO date string, used for due-date cutoff comparisons
    en: `${date.toLocaleDateString('en-US', { weekday:'long', month:'long', day:'numeric', year:'numeric' })} at ${loc}`,
    es: `${date.toLocaleDateString('es-MX', { weekday:'long', day:'numeric', month:'long', year:'numeric' })} en ${loc}`,
  };
}

// ─── DUE DATE BLOCK ────────────────────────────────────────────
function buildDueDates(pets, vaccinations, today) {
  const byPet = {};
  vaccinations.forEach(v => {
    if (!v.next_due || v.next_due <= today) return;
    if (!byPet[v.pet_id]) byPet[v.pet_id] = [];
    byPet[v.pet_id].push(v);
  });

  const lines = [];
  pets.forEach(pet => {
    const vaxes = byPet[pet.id];
    if (!vaxes || !vaxes.length) return;
    const items = vaxes.map(v => ({
      name: v.vaccine_name,
      due:  new Date(v.next_due + 'T12:00:00')
    })).sort((a, b) => a.due - b.due);
    lines.push({ petName: pet.name, items });
  });

  if (!lines.length) return { en: '', es: '' };

  const fmtEn = d => d.toLocaleDateString('en-US', { month:'long', day:'numeric', year:'numeric' });
  const fmtEs = d => d.toLocaleDateString('es-MX', { day:'numeric', month:'long', year:'numeric' });

  const enLines = lines.map(l =>
    `<li><strong>${esc(l.petName)}:</strong> ${l.items.map(i => `${esc(i.name)} due ${fmtEn(i.due)}`).join(' · ')}</li>`
  ).join('');
  const esLines = lines.map(l =>
    `<li><strong>${esc(l.petName)}:</strong> ${l.items.map(i => `${esc(i.name)} vence ${fmtEs(i.due)}`).join(' · ')}</li>`
  ).join('');

  return {
    en: `📅 <strong>Your pet's upcoming vaccine due dates:</strong><ul style="margin:0.5rem 0 0 1rem;">${enLines}</ul>`,
    es: `📅 <strong>Fechas próximas de vacunas de su mascota:</strong><ul style="margin:0.5rem 0 0 1rem;">${esLines}</ul>`,
  };
}

// ─── MAIN HANDLER ─────────────────────────────────────────────
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  // Only signed-in staff/admin may preview or send.
  const caller = await requireRole(req, res, ['staff', 'admin']);
  if (!caller) return;

  const body = req.body || {};
  const { eventDate, clinicType, preview, testClientId } = body;
  const offset    = Number.isInteger(body.offset) && body.offset >= 0 ? body.offset : 0;
  const batchSize = Math.min(Math.max(parseInt(body.batchSize, 10) || 40, 1), 100);

  if (typeof eventDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
    return res.status(400).json({ error: 'eventDate must look like YYYY-MM-DD' });
  }
  if (typeof clinicType !== 'string' || !/^[\w \-]{1,40}$/.test(clinicType)) {
    return res.status(400).json({ error: 'clinicType is missing or invalid' });
  }
  if (testClientId && !UUID_RE.test(testClientId)) {
    return res.status(400).json({ error: 'testClientId is not a valid client ID' });
  }

  const isBooster  = clinicType === 'Booster Clinic';
  const prefix     = isBooster ? 'postclinic_booster' : 'postclinic_vaccine';
  const triggerEvent = isBooster ? 'post_booster' : 'post_clinic';

  try {
    const today = await orgToday();
    const org   = await loadOrg();
    const orgVars = orgTemplateVars(org).html;
    // Checked before anything is built, so a missing sender address fails right away
    const from = preview ? null : fromAddress(org);

    // Load main templates and active triggers in parallel
    const [tpl, triggers] = await Promise.all([
      getMainTemplates(prefix),
      loadTriggers(triggerEvent),
    ]);

    // Pre-load all trigger templates in parallel (EN + ES for each trigger)
    const triggerTemplates = {};
    await Promise.all(triggers.flatMap(t => [
      loadTemplate(t.template_en).then(r => { triggerTemplates[t.template_en] = r; }),
      loadTemplate(t.template_es).then(r => { triggerTemplates[t.template_es] = r; }),
    ]));

    // Determine who actually attended this clinic by checking who received a vaccine
    // that day — NOT clients.event_date, which only reflects a client's original
    // registration date and is never updated on return visits.
    let allClients;
    if (testClientId) {
      allClients = await sbFetch(
        `clients?id=eq.${testClientId}&archived=eq.false&select=id,name,email,zip,preferred_language`
      );
    } else {
      const attendeeRows = await sbFetch(
        `vaccinations?date_given=eq.${eventDate}&select=pet_id,pets(client_id)&limit=5000`
      );
      const attendeeClientIds = [...new Set(
        attendeeRows.map(r => r.pets?.client_id).filter(Boolean)
      )];

      allClients = attendeeClientIds.length
        ? await fetchByIds('clients', 'id', attendeeClientIds,
            'archived=eq.false&select=id,name,email,zip,preferred_language')
        : [];
    }
    if (!Array.isArray(allClients)) throw new Error('Could not load clients');

    // One fixed order for the whole run, so offsets always mean the same thing.
    allClients.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

    if (!allClients.length) {
      return res.status(200).json({
        ok: true, preview: !!preview, sent: 0, skipped: 0, done: true,
        nextOffset: null, totalClients: 0, totalRecipients: 0, variants: [],
      });
    }

    // Who has already received this clinic's email? (Test mode ignores the log so you can resend to a test client.)
    let alreadySentSet = new Set();
    if (!testClientId) {
      const logged = await sbFetch(
        `postclinic_email_log?event_date=eq.${eventDate}&clinic_type=eq.${encodeURIComponent(clinicType)}` +
        `&select=client_id&limit=10000`
      );
      alreadySentSet = new Set(logged.map(r => r.client_id));
    }

    // This call's slice of the FULL list. People already emailed are skipped inside the slice,
    // so a batch never shifts the list under the next batch's offset.
    const slice = preview ? allClients : allClients.slice(offset, offset + batchSize);
    const clients = preview ? allClients : slice.filter(c => !alreadySentSet.has(c.id));
    const alreadySentInSlice = slice.length - clients.length;

    // Pets and future vaccinations only for the clients we're actually processing
    const clientIds = clients.map(c => c.id);
    const pets = clientIds.length
      ? await fetchByIds('pets', 'client_id', clientIds,
          'archived=eq.false&select=id,client_id,name,microchip_number,altered')
      : [];

    const petIds = pets.map(p => p.id);
    const vaccinations = petIds.length
      ? await fetchByIds('vaccinations', 'pet_id', petIds,
          `next_due=gt.${today}&select=pet_id,vaccine_name,next_due`)
      : [];

    // Group pets by client
    const petsByClient = {};
    pets.forEach(p => {
      if (!petsByClient[p.client_id]) petsByClient[p.client_id] = [];
      petsByClient[p.client_id].push(p);
    });

    // Next booster clinic date (vaccine sends only)
    const nextBooster = !isBooster ? await getNextBoosterClinic(eventDate) : null;

    const clinicDate = new Date(eventDate + 'T12:00:00');

    let sent = 0, skipped = 0, logFailures = 0;
    const failedEmails = [];
    const previewVariants = preview ? new Map() : null;
    const sendQueue = [];

    for (const client of clients) {
      if (!isValidEmail(client.email)) { skipped++; continue; }

      const rawFirstName = (client.name || 'there').split(' ')[0];
      const firstName    = esc(rawFirstName);
      const clientPets   = petsByClient[client.id] || [];
      const dueDates     = buildDueDates(clientPets, vaccinations, today);

      // Only counts as "upcoming due" if the pet's next due date falls on or before
      // the next scheduled booster clinic — not just any future date.
      const boosterCutoff = nextBooster?.date || null;
      const hasUpcomingDue = boosterCutoff
        ? clientPets.some(p =>
            vaccinations.some(
              v => v.pet_id === p.id && v.next_due && v.next_due > today && v.next_due <= boosterCutoff
            )
          )
        : false;

      // Build chip_links for any trigger templates that need {{chip_links}}
      // Without a registry link in Settings, list the chip numbers only
      const chipLinks = clientPets
        .filter(p => p.microchip_number)
        .map(p => {
          const url = chipRegisterUrl(org, p.microchip_number);
          const chip = url
            ? `<a href="${esc(url)}" style="color:${org.primary_color};">Register chip ${esc(p.microchip_number)}</a>`
            : `Chip ${esc(p.microchip_number)}`;
          return `<li><strong>${esc(p.name)}:</strong> ${chip}</li>`;
        }).join('');

      const baseVars = {
        ...orgVars,
        owner_name:             firstName,
        clinic_date:            clinicDate.toLocaleDateString('en-US', { month:'long', day:'numeric', year:'numeric' }),
        clinic_date_es:         clinicDate.toLocaleDateString('es-MX', { day:'numeric', month:'long', year:'numeric' }),
        pet_due_dates_en:       dueDates.en,
        pet_due_dates_es:       dueDates.es,
        next_booster_clinic:    nextBooster ? nextBooster.en : 'TBD — stay tuned for announcements',
        next_booster_clinic_es: nextBooster ? nextBooster.es : 'por anunciar — estén atentos',
        chip_links:             chipLinks,
      };

      // Evaluate each trigger and build conditional blocks
      let extraBlocksEn = '';
      let extraBlocksEs = '';
      const firedTriggerIds = [];

      for (const trigger of triggers) {
        if (!evaluateConditions(trigger.conditions, client, clientPets, { clinicType, hasUpcomingDue })) continue;
        firedTriggerIds.push(trigger.id);

        const tplEn = triggerTemplates[trigger.template_en];
        const tplEs = triggerTemplates[trigger.template_es];
        const isChipTrigger = trigger.conditions?.has_microchip === true;
        const block = buildTriggerBlock(tplEn, tplEs, baseVars, isChipTrigger);
        extraBlocksEn += block.en;
        extraBlocksEs += block.es;
      }

      // Build main email body
      const enHeading = fill(tpl[`${prefix}_en`]?.subject, baseVars);
      const enBody    = fill(tpl[`${prefix}_en`]?.body,    baseVars);
      const esHeading = fill(tpl[`${prefix}_es`]?.subject, baseVars);
      const esBody    = fill(tpl[`${prefix}_es`]?.body,    baseVars);
      // The subject line is plain text, so it gets the unescaped name and no line breaks.
      const subject   = fill(tpl[`${prefix}_subject`]?.subject, { ...baseVars, owner_name: rawFirstName, org_name: org.org_name })
        .replace(/[\r\n]+/g, ' ');

      const html = emailHtml(org,
        { heading: enHeading, body: enBody, extra: extraBlocksEn },
        { heading: esHeading, body: esBody, extra: extraBlocksEs });

      if (preview) {
        const sortedIds  = [...firedTriggerIds].sort();
        const variantKey = sortedIds.join(',') || '__none__';

        if (!previewVariants.has(variantKey)) {
          previewVariants.set(variantKey, {
            triggerIds:   sortedIds,
            triggerNames: triggers.filter(t => sortedIds.includes(t.id)).map(t => t.name),
            sampleClient: client.name,
            recipientCount: 1,
            subject,
            html,
          });
        } else {
          previewVariants.get(variantKey).recipientCount++;
        }
        continue; // do not actually send in preview mode
      }

      sendQueue.push({
        client, subject, html,
        tags: [
          { name: 'client_id',  value: String(client.id) },
          { name: 'email_type', value: prefix },
          { name: 'event_date', value: eventDate },
        ],
      });
    }

    // ── BATCH SEND ──────────────────────────────────────────────
    if (!preview) {
      const BATCH_CHUNK = 100; // Resend's per-call max
      for (let i = 0; i < sendQueue.length; i += BATCH_CHUNK) {
        const chunk = sendQueue.slice(i, i + BATCH_CHUNK);
        try {
          const resendIds = await sendBatch(chunk.map(item => ({
            to:      item.client.email,
            subject: item.subject,
            html:    item.html,
            tags:    item.tags,
          })), from);
          sent += chunk.length;

          // Record who was emailed. If a log write fails, count it so staff are warned
          // (a re-run could email that person again).
          const logged = await Promise.all(chunk.map((item, idx) =>
            sbInsert('postclinic_email_log', {
              client_id:       item.client.id,
              event_date:      eventDate,
              clinic_type:     clinicType,
              resend_email_id: resendIds[idx] || null,
            }, { ignoreDuplicates: true })
          ));
          const failedLogs = logged.filter(ok => !ok).length;
          if (failedLogs) {
            logFailures += failedLogs;
            console.error(`${failedLogs} email log write(s) failed for ${eventDate} ${clinicType}`);
          }
        } catch (batchErr) {
          console.error(`Batch send failed for ${chunk.length} client(s): ${batchErr.message}`);
          skipped += chunk.length;
          for (const item of chunk) {
            failedEmails.push({ name: item.client.name, email: item.client.email, error: batchErr.message });
          }
          await Promise.all(chunk.map(item => logSendFailure({
            client_id:   item.client.id,
            email:       item.client.email,
            context:     prefix,
            event_date:  eventDate,
            clinic_type: clinicType,
            error:       batchErr.message,
          })));
        }
      }
    }

    if (preview) {
      return res.status(200).json({
        ok: true,
        preview: true,
        totalRecipients: clients.filter(c => c.email).length,
        skipped: clients.filter(c => !c.email).length,
        alreadySentCount: allClients.filter(c => alreadySentSet.has(c.id)).length,
        variants: Array.from(previewVariants.values()),
      });
    }

    const nextOffset = offset + batchSize;
    const done = nextOffset >= allClients.length;

    return res.status(200).json({
      ok: true,
      sent,
      skipped,
      done,
      nextOffset: done ? null : nextOffset,
      totalClients: allClients.length,
      alreadySentCount: alreadySentInSlice,
      logFailures,
      failedEmails,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
}