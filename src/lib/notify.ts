/**
 * Mails sent once an RSVP has been accepted.
 *
 * ⚠️ DÉSACTIVÉ, décision de Massyl du 15/12/2026 : envoyer depuis
 * `lemariagedeslulu.fr` demandait de vérifier le domaine chez Resend, donc de
 * poser des enregistrements DNS à côté d'une messagerie IONOS déjà en place.
 * Le jeu n'en valait pas la chandelle pour un accusé de réception que
 * l'écran donne déjà.
 *
 * Rien n'est supprimé pour autant : sans `RESEND_API_KEY` ni `NOTIFY_EMAIL`,
 * `sendRsvpMails` se contente d'un avertissement et rend `false`. Renseigner
 * ces deux secrets dans Vercel suffit à tout rallumer — il faudra alors
 * revoir `MAIL_FROM` ci-dessous, et les deux phrases qui dépendent de
 * `result.mailed` dans `src/scripts/rsvp.ts` et `RsvpForm.astro`.
 *
 * Conséquence à connaître : la ligne du classeur écrite par `./sheets` est
 * désormais la SEULE copie durable d'une réponse.
 */

import { firstNameOf } from '../data/guests';
import { formatRsvpSummary } from './rsvp';
import type { RsvpPayload } from '../types';

/**
 * Sender shown on both mails.
 *
 * Resend only accepts a domain verified in the account; until
 * lemariagedeslulu.fr is verified there, sending fails and the answer survives
 * through the spreadsheet row alone.
 */
const MAIL_FROM = 'Lucie & Lucas <bonjour@lemariagedeslulu.fr>';

const RESEND_ENDPOINT = 'https://api.resend.com/emails';

/** Mail configuration, absent as long as the secrets are unset in Vercel. */
export interface MailConfig {
  apiKey: string;
  notifyEmail: string;
}

/**
 * Trace an answer in the function logs.
 *
 * This is NOT storage: Vercel keeps runtime logs for one hour on the Hobby
 * plan. It only helps debugging a submission that just happened. The durable
 * copies are the spreadsheet row and the notification mail, and an answer that
 * gets neither is reported as a failure to the guest.
 *
 * @param payload - An already-validated submission.
 */
export function traceRsvp(payload: RsvpPayload): void {
  console.log(`RSVP ${JSON.stringify(payload)}`);
}

/** Read the mail configuration, or `null` when it is incomplete. */
export function readMailConfig(
  apiKey: string | undefined,
  notifyEmail: string | undefined,
): MailConfig | null {
  return apiKey && notifyEmail ? { apiKey, notifyEmail } : null;
}

async function sendMail(
  config: MailConfig,
  to: string,
  subject: string,
  text: string,
): Promise<void> {
  const response = await fetch(RESEND_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: MAIL_FROM, to: [to], subject, text }),
  });

  if (!response.ok) {
    throw new Error(`Resend responded ${response.status}: ${await response.text()}`);
  }
}

function guestMailBody(payload: RsvpPayload): string {
  const firstName = firstNameOf(payload.guestName);

  if (!payload.attending) {
    return [
      `Bonjour ${firstName},`,
      '',
      'Nous avons bien reçu votre réponse : vous ne pourrez pas être des nôtres.',
      'Vous nous manquerez, et nous penserons à vous ce jour-là.',
      '',
      'Lucie & Lucas',
    ].join('\n');
  }

  return [
    `Bonjour ${firstName},`,
    '',
    'Votre présence est bien enregistrée, merci ! Voici ce que nous avons noté :',
    '',
    formatRsvpSummary(payload),
    '',
    'Rendez-vous le samedi 31 juillet 2027 au Domaine Verdé, portes ouvertes à 15h',
    'et cérémonie à 16h. Toutes les infos sont sur https://lemariagedeslulu.fr',
    '',
    'À très vite,',
    'Lucie & Lucas',
  ].join('\n');
}

/**
 * Send the guest confirmation and the notification to the couple.
 *
 * Failures are swallowed and reported, never thrown: the answer is already
 * recorded, and telling a guest their RSVP failed because of our mail provider
 * would only push them to submit again.
 *
 * @param payload - An already-validated submission.
 * @param config - Mail configuration, or `null` when mails are disabled.
 * @returns Whether both mails went out.
 */
export async function sendRsvpMails(
  payload: RsvpPayload,
  config: MailConfig | null,
): Promise<boolean> {
  if (!config) {
    console.warn('RSVP mails skipped: RESEND_API_KEY or NOTIFY_EMAIL is unset.');
    return false;
  }

  const name = payload.guestName;
  const results = await Promise.allSettled([
    sendMail(
      config,
      payload.email,
      payload.attending ? 'Votre présence est confirmée' : 'Réponse bien reçue',
      guestMailBody(payload),
    ),
    sendMail(
      config,
      config.notifyEmail,
      `RSVP — ${name} : ${payload.attending ? 'présent·e' : 'absent·e'}`,
      formatRsvpSummary(payload),
    ),
  ]);

  const failures = results.filter((result) => result.status === 'rejected');
  for (const failure of failures) {
    console.error('RSVP mail failed:', (failure as PromiseRejectedResult).reason);
  }

  return failures.length === 0;
}
