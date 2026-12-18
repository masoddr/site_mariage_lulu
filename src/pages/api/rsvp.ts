import type { APIRoute } from 'astro';
import {
  GOOGLE_CLIENT_EMAIL,
  GOOGLE_PRIVATE_KEY,
  NOTIFY_EMAIL,
  RESEND_API_KEY,
  RSVP_SPREADSHEET_ID,
} from 'astro:env/server';

import { readMailConfig, sendRsvpMails, traceRsvp } from '../../lib/notify';
import { validateRsvp } from '../../lib/rsvp';
import { readSheetConfig, writeRsvpRow } from '../../lib/sheets';

// Rendered on demand by the Vercel adapter; the rest of the site stays static.
export const prerender = false;

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

/**
 * Handle an RSVP submission: validate, then store it durably.
 *
 * Le code prévoit deux copies durables — une ligne de tableur et un mail de
 * notification — tentées ensemble puisque aucune ne dépend de l'autre. L'une
 * des deux qui aboutit suffit à répondre à l'invité ; si les deux échouent la
 * réponse est vraiment perdue, et dire « merci, c'est noté » serait un
 * mensonge, donc la route échoue franchement.
 *
 * ⚠️ Les mails étant désactivés (voir `../../lib/notify`), `mailed` vaut
 * toujours `false` : dans les faits il ne reste qu'une copie, le tableur. Si
 * l'API Google tombe, la réponse est perdue et l'invité en est averti.
 */
export const POST: APIRoute = async ({ request }) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'Requête invalide.' }, 400);
  }

  const validation = validateRsvp(body);
  if (!validation.ok) {
    return json({ ok: false, ...validation.error }, 422);
  }

  const { payload } = validation;
  traceRsvp(payload);

  const [stored, mailed] = await Promise.all([
    writeRsvpRow(
      payload,
      readSheetConfig(GOOGLE_CLIENT_EMAIL, GOOGLE_PRIVATE_KEY, RSVP_SPREADSHEET_ID),
    ),
    sendRsvpMails(payload, readMailConfig(RESEND_API_KEY, NOTIFY_EMAIL)),
  ]);

  if (!stored && !mailed) {
    console.error('RSVP lost: neither the spreadsheet nor the mail accepted it.', payload.guestName);
    return json(
      {
        ok: false,
        error:
          "Votre réponse n'a pas pu être enregistrée. Merci de réessayer dans un instant, ou de nous écrire directement.",
      },
      502,
    );
  }

  return json({ ok: true, stored, mailed }, 200);
};
