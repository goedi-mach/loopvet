import { requireRole } from './_auth.js';
import {
  buildReminderEmail, isValidEmail, loadTemplate, loadTriggers, logSendFailure,
  nextClinicDate, sbFetch, sbPatchRows, sendBatch,
} from './_email.js';
import { fromAddress, loadOrg, orgTemplateVars } from './_org.js';

// "Send now" for one reminder on the Reminders page. Builds the email with the same code
// as the nightly job (_email.js), so a reminder looks the same however it was sent.

const ID_RE = /^[\w-]{1,64}$/;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  // Only signed-in staff/admin may send reminders.
  const caller = await requireRole(req, res, ['staff', 'admin']);
  if (!caller) return;

  const { vaccinationId, type } = req.body || {};
  if (typeof vaccinationId !== 'string' && typeof vaccinationId !== 'number') {
    return res.status(400).json({ error: 'Invalid request' });
  }
  const vaxId = String(vaccinationId);
  if (!ID_RE.test(vaxId) || !['2w', '1w'].includes(type)) {
    return res.status(400).json({ error: 'Invalid request' });
  }

  try {
    const templateKey = type === '2w' ? 'reminder_2w' : 'reminder_1w';
    const sentField   = type === '2w' ? 'reminder_2w_sent' : 'reminder_1w_sent';

    const vaxRows = await sbFetch(
      `vaccinations?id=eq.${encodeURIComponent(vaxId)}` +
      `&select=id,vaccine_name,next_due,pets(name,archived,clients(id,name,email,zip,preferred_language,archived))`
    );
    const vax = vaxRows?.[0];
    if (!vax) return res.status(404).json({ error: 'Vaccination not found' });

    const pet    = vax.pets;
    const client = pet?.clients;
    if (!pet || !client) return res.status(400).json({ error: 'This record is missing its pet or client' });
    if (pet.archived || client.archived) {
      return res.status(400).json({ error: 'This pet or client is archived, so no reminder was sent' });
    }
    if (!isValidEmail(client.email)) {
      return res.status(400).json({ error: 'No valid email on file for this client' });
    }
    if (!vax.next_due) {
      return res.status(400).json({ error: 'This vaccination has no due date' });
    }

    // Sender and links come from the Settings page (see _org.js)
    const org  = await loadOrg();
    const from = fromAddress(org);

    const [triggers, clientPets] = await Promise.all([
      loadTriggers(templateKey),
      sbFetch(`pets?client_id=eq.${encodeURIComponent(client.id)}&archived=eq.false&select=id,client_id,altered,microchip_number`),
    ]);

    const email = await buildReminderEmail({
      org, orgVars: orgTemplateVars(org), vax, pet, client, clientPets,
      templateKey, triggers, getTpl: loadTemplate, getNextClinic: nextClinicDate,
    });
    if (!email) return res.status(500).json({ error: 'Templates not found in database' });

    try {
      await sendBatch([{
        to:      client.email.trim(),
        subject: email.subject,
        html:    email.html,
        tags: [
          { name: 'client_id',      value: String(client.id) },
          { name: 'email_type',     value: email.emailType },
          { name: 'vaccination_id', value: vaxId },
        ],
      }], from);
    } catch (sendErr) {
      // Log the failure so it surfaces in the Failures tab, and don't mark as sent.
      await logSendFailure({ client_id: client.id, email: client.email, context: email.emailType, error: sendErr.message });
      return res.status(502).json({ error: sendErr.message });
    }

    // The email is out. If we can't record that, say so loudly: the nightly job
    // would otherwise send this same reminder again.
    const flagged = await sbPatchRows(`vaccinations?id=eq.${encodeURIComponent(vaxId)}`, { [sentField]: true });
    if (flagged.length !== 1) {
      console.error(`Reminder sent but ${sentField} could not be set on vaccination ${vaxId}`);
      return res.status(200).json({
        ok: true,
        warning: 'The email was sent, but the record could not be marked as sent. The nightly job may send it again. Check this vaccination in the Sent Log.'
      });
    }

    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: e.message });
  }
}
