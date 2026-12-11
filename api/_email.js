// Shared code for the email functions (send-reminders, send-reminder-manual, send-postclinic).
// Files starting with "_" are helpers, not API routes.

import { emailFooter, emailHeader, esc } from './_org.js';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isValidEmail = email => !!email && EMAIL_RE.test(email.trim());

// ─── SUPABASE (service role: bypasses row-level security) ─────
// Read at call time, not when the file loads, so tests can set them.
const sbUrl = path => `${process.env.SUPABASE_URL}/rest/v1/${path}`;
const sbHeaders = () => ({
  apikey:        process.env.SUPABASE_SERVICE_ROLE_KEY,
  Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
});

export async function sbFetch(path) {
  const res  = await fetch(sbUrl(path), { headers: sbHeaders() });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.message || `Database error (${res.status})`);
  return data;
}

// Fetch rows where `column` is in a long list of ids, in chunks so the URL stays short.
export async function fetchByIds(table, column, ids, query) {
  const out = [];
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    out.push(...await sbFetch(`${table}?${column}=in.(${chunk.join(',')})&${query}`));
  }
  return out;
}

// Insert one row. Returns true if it was saved; never throws (used for logs).
export async function sbInsert(table, row, { ignoreDuplicates = false } = {}) {
  try {
    const res = await fetch(sbUrl(table), {
      method: 'POST',
      headers: {
        ...sbHeaders(),
        'Content-Type': 'application/json',
        ...(ignoreDuplicates && { Prefer: 'resolution=ignore-duplicates' }),
      },
      body: JSON.stringify(row),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// PATCH and return the rows that were actually changed ([] on any failure).
export async function sbPatchRows(path, body) {
  try {
    const res = await fetch(sbUrl(path), {
      method: 'PATCH',
      headers: { ...sbHeaders(), 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: JSON.stringify(body),
    });
    if (!res.ok) return [];
    const rows = await res.json().catch(() => []);
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

// Shows a failed send on the Reminders page (Failures tab).
export function logSendFailure(fields) {
  return sbInsert('email_send_failures', fields);
}

// ─── TEMPLATES ─────────────────────────────────────────────────
// HTML version: turns a literal "\n" into <br>.
export function fill(str, vars) {
  return (str || '')
    .replace(/{{(\w+)}}/g, (_, k) => vars[k] ?? '')
    .replace(/\\n/g, '<br>');
}

// Plain-text version for subject lines.
export function fillPlain(str, vars) {
  return (str || '')
    .replace(/{{(\w+)}}/g, (_, k) => vars[k] ?? '')
    .replace(/\\n/g, ' ')
    .replace(/[\r\n]+/g, ' ');
}

export async function loadTemplate(id) {
  const rows = await sbFetch(`email_templates?id=eq.${encodeURIComponent(id)}&select=id,subject,body`);
  return Array.isArray(rows) && rows[0] ? rows[0] : null;
}

export async function loadTriggers(event) {
  const rows = await sbFetch(
    `triggers?event=eq.${encodeURIComponent(event)}&active=eq.true&order=created_at.asc`
  );
  return Array.isArray(rows) ? rows : [];
}

// ─── TRIGGER CONDITIONS ────────────────────────────────────────
// Does this client match a trigger's conditions? All are optional; a missing one means "no restriction".
//   has_intact_pet     — true: client has any pet with altered = 'no' or 'unknown'
//   has_microchip      — true: client has any pet with a microchip_number
//   zip                — array of ZIP strings: client's ZIP must be in the list
//   preferred_language — 'en' | 'es'
// Post-clinic emails also pass `context`, which enables two more:
//   clinic_type        — 'Vaccine Clinic' | 'Booster Clinic'
//   has_upcoming_due   — true: a pet's next due date falls before the next booster clinic
// Reminders pass no context, so those two are ignored there.
export function evaluateConditions(conditions, client, clientPets, context = null) {
  if (!conditions || Object.keys(conditions).length === 0) return true;

  if (conditions.has_intact_pet === true) {
    if (!clientPets.some(p => p.altered === 'no' || p.altered === 'unknown')) return false;
  }

  if (conditions.has_microchip === true) {
    if (!clientPets.some(p => !!p.microchip_number)) return false;
  }

  if (Array.isArray(conditions.zip)) {
    if (!conditions.zip.includes((client.zip || '').trim())) return false;
  }

  if ('preferred_language' in conditions) {
    if (conditions.preferred_language !== client.preferred_language) return false;
  }

  if (context) {
    if (conditions.has_upcoming_due === true && !context.hasUpcomingDue) return false;
    if ('clinic_type' in conditions && conditions.clinic_type !== context.clinicType) return false;
  }

  return true;
}

// The extra EN and ES blocks a trigger adds to an email. chip_links is a per-client variable.
export function buildTriggerBlock(tplEn, tplEs, vars, includeChipList) {
  const block = tpl => tpl ? `
    <hr style="margin:1.5rem 0;border:none;border-top:1px solid #e5e7eb;">
    <p><strong>${fill(tpl.subject, vars)}</strong></p>
    <p>${fill(tpl.body, vars)}</p>
    ${includeChipList && vars.chip_links ? `<ul style="margin:0.5rem 0 0 1rem;">${vars.chip_links}</ul>` : ''}
  ` : '';
  return { en: block(tplEn), es: block(tplEs) };
}

// ─── WHOLE EMAIL ───────────────────────────────────────────────
// English section, divider, Spanish section. Each section: { heading?, body, extra }.
export function emailHtml(org, en, es) {
  const section = s =>
    (s.heading != null ? `<h2 style="color:${org.primary_color};">${s.heading}</h2>\n  ` : '') +
    `<p style="white-space:pre-line;">${s.body}</p>\n  ${s.extra}`;

  return `
<!DOCTYPE html>
<html>
<body style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:1.5rem;color:#1a1a2e;">
  ${emailHeader(org)}

  ${section(en)}

  <hr style="border:none;border-top:2px solid #dce6f9;margin:1.5rem 0;">

  ${section(es)}

  <hr style="border:none;border-top:1px solid #e5e7eb;margin:1.5rem 0;">
  ${emailFooter(org)}
</body>
</html>`;
}

// ─── VACCINE REMINDER ──────────────────────────────────────────
// The next unfinished clinic of this type on or after a date, written out in EN and ES. null if none.
export async function nextClinicDate(clinicType, afterDate) {
  const rows = await sbFetch(
    `events?clinic_type=eq.${encodeURIComponent(clinicType)}&event_date=gte.${afterDate}&completed=eq.false&order=event_date.asc&limit=1`
  );
  if (!Array.isArray(rows) || !rows.length) return null;
  const date = new Date(rows[0].event_date + 'T12:00:00');
  return {
    en: date.toLocaleDateString('en-US', { month:'long', day:'numeric', year:'numeric' }),
    es: date.toLocaleDateString('es-MX', { day:'numeric', month:'long', year:'numeric' }),
  };
}

// Builds one reminder email. Used by the nightly job and by "send now" on the Reminders page,
// so both send exactly the same thing. Returns null when its templates are missing.
//   templateKey  'reminder_2w' | 'reminder_1w'
//   getTpl(id)   loads a template (the nightly job caches these)
//   getNextClinic(clinicType, afterDate)  like nextClinicDate (the nightly job caches these)
//   triggers     active triggers for templateKey; clientPets: the client's non-archived pets
export async function buildReminderEmail({ org, orgVars, vax, pet, client, clientPets, templateKey, triggers, getTpl, getNextClinic }) {
  const rawOwner = (client.name || 'there').split(' ')[0];
  const rawPet   = pet.name || 'your pet';
  const vaccine  = vax.vaccine_name || 'vaccine';
  const dueDate  = new Date(vax.next_due + 'T12:00:00')
    .toLocaleDateString('en-US', { month:'long', day:'numeric', year:'numeric' });

  const isBooster     = vaccine.toLowerCase().includes('booster');
  const clinicType    = isBooster ? 'Booster Clinic' : 'Vaccine Clinic';
  const clinicLabelEs = isBooster ? 'Clínica de Refuerzo' : 'Clínica de Vacunas';
  const nextClinic    = await getNextClinic(clinicType, vax.next_due);

  const clinic_date_line_en = nextClinic
    ? ` We have a ${clinicType} scheduled on ${nextClinic.en} — we hope to see you there!`
    : ` Please keep an eye out for our upcoming ${clinicType} announcements.`;
  const clinic_date_line_es = nextClinic
    ? ` Tenemos una ${clinicLabelEs} programada el ${nextClinic.es} — ¡esperamos verlos!`
    : ` Estén atentos a los anuncios de nuestra próxima ${clinicLabelEs}.`;

  const shared = { due_date: dueDate, clinic_date_line_en, clinic_date_line_es, chip_links: '' };
  // HTML version (values from client records escaped); plain-text version for the subject line.
  const htmlVars = { owner_name: esc(rawOwner), pet_name: esc(rawPet), vaccine: esc(vaccine), ...shared, ...orgVars.html, chip_links: '' };
  const textVars = { owner_name: rawOwner, pet_name: rawPet, vaccine, ...shared, ...orgVars.text, chip_links: '' };

  const suffix = isBooster ? '_booster' : '';
  const enTpl  = await getTpl(`${templateKey}_en${suffix}`);
  const esTpl  = await getTpl(`${templateKey}_es${suffix}`);
  if (!enTpl || !esTpl) return null;

  let extraEn = '';
  let extraEs = '';
  for (const trigger of triggers) {
    if (!evaluateConditions(trigger.conditions, client, clientPets)) continue;
    const block = buildTriggerBlock(
      await getTpl(trigger.template_en),
      await getTpl(trigger.template_es),
      htmlVars,
      trigger.conditions?.has_microchip === true
    );
    extraEn += block.en;
    extraEs += block.es;
  }

  return {
    emailType: `${templateKey}${suffix}`,
    subject:   `${fillPlain(enTpl.subject, textVars)} / ${fillPlain(esTpl.subject, textVars)}`,
    html:      emailHtml(org,
      { body: fill(enTpl.body, htmlVars), extra: extraEn },
      { body: fill(esTpl.body, htmlVars), extra: extraEs }),
  };
}

// ─── RESEND ────────────────────────────────────────────────────
// Sends up to 100 emails in one call. Returns Resend's email ids, in order.
export async function sendBatch(items, from) {
  const res = await fetch('https://api.resend.com/emails/batch', {
    method: 'POST',
    headers: {
      Authorization:  `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(items.map(item => ({
      from,
      to:      item.to,
      subject: item.subject,
      html:    item.html,
      tags:    item.tags,
    }))),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Resend batch error (${res.status})`);
  }

  const { data } = await res.json();
  return (data || []).map(d => d.id);
}
