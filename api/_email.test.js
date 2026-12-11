import { describe, expect, test } from 'vitest';
import { buildReminderEmail, buildTriggerBlock, evaluateConditions, fill, fillPlain, isValidEmail } from './_email.js';
import { esc } from './_org.js';

describe('isValidEmail', () => {
  test('accepts a normal address, even with spaces around it', () => {
    expect(isValidEmail(' ana@example.com ')).toBe(true);
  });

  test('rejects missing or broken addresses', () => {
    expect(isValidEmail(null)).toBe(false);
    expect(isValidEmail('')).toBe(false);
    expect(isValidEmail('ana@example')).toBe(false);
    expect(isValidEmail('ana example@x.com')).toBe(false);
  });
});

describe('esc', () => {
  test('makes client-typed text safe to put in an email', () => {
    expect(esc(`<b>O'Brien & "Co"</b>`)).toBe('&lt;b&gt;O&#39;Brien &amp; &quot;Co&quot;&lt;/b&gt;');
  });
});

describe('fill', () => {
  test('replaces {{variables}} and turns a typed \\n into a line break', () => {
    expect(fill('Hi {{owner_name}},\\nsee you', { owner_name: 'Ana' })).toBe('Hi Ana,<br>see you');
  });

  test('unknown variables become empty instead of showing {{braces}}', () => {
    expect(fill('Hi {{nope}}!', {})).toBe('Hi !');
  });

  test('an empty template gives empty text', () => {
    expect(fill(null, {})).toBe('');
  });
});

describe('fillPlain', () => {
  test('keeps subject lines on one line', () => {
    expect(fillPlain('Hi {{owner_name}}\\nand\nmore', { owner_name: 'Ana' })).toBe('Hi Ana and more');
  });
});

describe('evaluateConditions', () => {
  const client = { zip: '60618', preferred_language: 'es' };
  const intact = [{ altered: 'no', microchip_number: null }];
  const chipped = [{ altered: 'yes', microchip_number: '985112' }];

  test('no conditions means everyone', () => {
    expect(evaluateConditions(null, client, [])).toBe(true);
    expect(evaluateConditions({}, client, [])).toBe(true);
  });

  test('intact pet: "no" or "unknown" counts', () => {
    expect(evaluateConditions({ has_intact_pet: true }, client, intact)).toBe(true);
    expect(evaluateConditions({ has_intact_pet: true }, client, [{ altered: 'unknown' }])).toBe(true);
    expect(evaluateConditions({ has_intact_pet: true }, client, chipped)).toBe(false);
  });

  test('microchip', () => {
    expect(evaluateConditions({ has_microchip: true }, client, chipped)).toBe(true);
    expect(evaluateConditions({ has_microchip: true }, client, intact)).toBe(false);
  });

  test('ZIP list ignores spaces around the client ZIP', () => {
    expect(evaluateConditions({ zip: ['60618'] }, { zip: ' 60618 ' }, [])).toBe(true);
    expect(evaluateConditions({ zip: ['60647'] }, client, [])).toBe(false);
  });

  test('preferred language', () => {
    expect(evaluateConditions({ preferred_language: 'es' }, client, [])).toBe(true);
    expect(evaluateConditions({ preferred_language: 'en' }, client, [])).toBe(false);
  });

  test('every condition must match', () => {
    expect(evaluateConditions({ has_microchip: true, zip: ['60618'] }, client, chipped)).toBe(true);
    expect(evaluateConditions({ has_microchip: true, zip: ['60647'] }, client, chipped)).toBe(false);
  });

  test('clinic type and upcoming due only apply to post-clinic emails', () => {
    const cond = { clinic_type: 'Booster Clinic', has_upcoming_due: true };
    // Reminders pass no context: ignored
    expect(evaluateConditions(cond, client, [])).toBe(true);
    // Post-clinic emails pass the clinic type and whether a vaccine is due before the next booster clinic
    expect(evaluateConditions(cond, client, [], { clinicType: 'Booster Clinic', hasUpcomingDue: true })).toBe(true);
    expect(evaluateConditions(cond, client, [], { clinicType: 'Vaccine Clinic', hasUpcomingDue: true })).toBe(false);
    expect(evaluateConditions(cond, client, [], { clinicType: 'Booster Clinic', hasUpcomingDue: false })).toBe(false);
  });
});

describe('buildTriggerBlock', () => {
  const tplEn = { subject: 'Register chip', body: 'For {{owner_name}}' };
  const tplEs = { subject: 'Registrar chip', body: 'Para {{owner_name}}' };

  test('builds an English and a Spanish block', () => {
    const block = buildTriggerBlock(tplEn, tplEs, { owner_name: 'Ana' }, false);
    expect(block.en).toContain('<strong>Register chip</strong>');
    expect(block.en).toContain('For Ana');
    expect(block.es).toContain('Para Ana');
  });

  test('adds the chip list only when asked and when there is one', () => {
    const vars = { owner_name: 'Ana', chip_links: '<li>Otto</li>' };
    expect(buildTriggerBlock(tplEn, tplEs, vars, true).en).toContain('<li>Otto</li>');
    expect(buildTriggerBlock(tplEn, tplEs, vars, false).en).not.toContain('<li>Otto</li>');
  });

  test('a missing template gives an empty block', () => {
    expect(buildTriggerBlock(tplEn, null, {}, false).es).toBe('');
    expect(buildTriggerBlock(null, null, {}, false)).toEqual({ en: '', es: '' });
  });
});

describe('buildReminderEmail', () => {
  const org = { org_name: 'Test Clinic', primary_color: '#cc0000', logo_url: null, website_url: null, city_region: null };
  const orgVars = { html: { org_name: 'Test Clinic' }, text: { org_name: 'Test Clinic' } };
  const templates = {
    reminder_2w_en:         { subject: 'Reminder for {{pet_name}}', body: 'Hi {{owner_name}}, {{vaccine}} is due {{due_date}}.' },
    reminder_2w_es:         { subject: 'Recordatorio {{pet_name}}', body: 'Hola {{owner_name}}' },
    reminder_2w_en_booster: { subject: 'Booster for {{pet_name}}',  body: 'Hi {{owner_name}}.{{clinic_date_line_en}}' },
    reminder_2w_es_booster: { subject: 'Refuerzo {{pet_name}}',     body: 'Hola.{{clinic_date_line_es}}' },
    chip_en:                { subject: 'Chip', body: 'Register it' },
  };
  const getTpl = async id => templates[id] || null;
  const nextClinic = async () => ({ en: 'January 10, 2027', es: '10 de enero de 2027' });
  const noClinic = async () => null;

  const base = {
    org, orgVars,
    vax: { id: 'v1', vaccine_name: 'Rabies', next_due: '2026-12-24' },
    pet: { name: 'Otto' },
    client: { id: 'c1', name: 'Ana Gómez', zip: '60618', preferred_language: 'en' },
    clientPets: [],
    templateKey: 'reminder_2w',
    triggers: [],
    getTpl,
    getNextClinic: nextClinic,
  };

  test('uses the first name and fills in the template', async () => {
    const email = await buildReminderEmail(base);
    expect(email.emailType).toBe('reminder_2w');
    expect(email.subject).toBe('Reminder for Otto / Recordatorio Otto');
    expect(email.html).toContain('Hi Ana, Rabies is due December 24, 2026.');
    expect(email.html).not.toContain('Gómez');
  });

  test('booster reminders say when the next booster clinic is, in both languages', async () => {
    const email = await buildReminderEmail({ ...base, vax: { ...base.vax, vaccine_name: 'DAPP Booster' } });
    expect(email.emailType).toBe('reminder_2w_booster');
    expect(email.html).toContain('We have a Booster Clinic scheduled on January 10, 2027');
    expect(email.html).toContain('Tenemos una Clínica de Refuerzo programada el 10 de enero de 2027');
  });

  test('booster reminders with no clinic scheduled ask people to watch for announcements', async () => {
    const email = await buildReminderEmail({ ...base, vax: { ...base.vax, vaccine_name: 'DAPP Booster' }, getNextClinic: noClinic });
    expect(email.html).toContain('Please keep an eye out for our upcoming Booster Clinic announcements.');
  });

  test('client-typed names are escaped in the email but not in the subject', async () => {
    const email = await buildReminderEmail({ ...base, pet: { name: 'Otto <3' } });
    expect(email.subject).toContain('Otto <3');
    expect(email.html).not.toContain('Otto <3');
  });

  test('adds a trigger block when the client matches', async () => {
    const triggers = [{ template_en: 'chip_en', template_es: null, conditions: { has_microchip: true } }];
    const withChip = await buildReminderEmail({ ...base, triggers, clientPets: [{ microchip_number: '985112' }] });
    const without  = await buildReminderEmail({ ...base, triggers, clientPets: [] });
    expect(withChip.html).toContain('Register it');
    expect(without.html).not.toContain('Register it');
  });

  test('returns null when a template is missing', async () => {
    expect(await buildReminderEmail({ ...base, getTpl: async () => null })).toBeNull();
  });
});
