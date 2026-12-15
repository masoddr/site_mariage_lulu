/**
 * RSVP form wiring: conditional fields, submit, feedback.
 *
 * The form is plain HTML and the server revalidates everything, so a visitor
 * without JavaScript loses the niceties below, not their answer's integrity.
 */

const ENDPOINT = '/api/rsvp';

interface RsvpResponse {
  ok: boolean;
  error?: string;
  message?: string;
  field?: string;
  /** Durable copies written by the server: spreadsheet row, mail. */
  stored?: boolean;
  mailed?: boolean;
}

const form = document.querySelector<HTMLFormElement>('[data-rsvp-form]');
const submit = document.querySelector<HTMLButtonElement>('[data-rsvp-submit]');
const feedback = document.querySelector<HTMLElement>('[data-rsvp-message]');
const attendingFields = document.querySelector<HTMLElement>('[data-attending-fields]');
const hebergement = document.querySelector<HTMLSelectElement>('#rsvp-hebergement');
const hotelNote = document.querySelector<HTMLElement>('[data-hotel-note]');
const guestSelect = document.querySelector<HTMLSelectElement>('#rsvp-guest');
const sauceSelect = document.querySelector<HTMLSelectElement>('#rsvp-sauce');
const platChoices = document.querySelector<HTMLElement>('[data-plat-choices]');
const success = document.querySelector<HTMLElement>('[data-rsvp-success]');
const successDetail = document.querySelector<HTMLElement>('[data-rsvp-success-detail]');

function setFeedback(text: string): void {
  if (feedback) {
    feedback.textContent = text;
  }
}

/** Whether the visitor has ticked "Avec joie !". */
function isAttending(): boolean {
  return form?.querySelector<HTMLInputElement>('input[name="attending"]:checked')?.value === 'oui';
}

/**
 * Show or hide everything that only concerns people who are coming.
 *
 * The block is also disabled, not just hidden: a hidden but enabled `required`
 * field is a classic way to make a form impossible to submit.
 */
function syncAttendingFields(): void {
  if (!attendingFields) {
    return;
  }
  const attending = isAttending();
  attendingFields.hidden = !attending;
  for (const field of attendingFields.querySelectorAll<HTMLInputElement>('input, select')) {
    field.disabled = !attending;
  }
  if (attending) {
    syncHebergement();
  }
}

/**
 * Adapt the accommodation field to the selected guest.
 *
 * Guests Lucie already booked a bed for get a locked field stating what was
 * reserved, rather than a choice that would be ignored by the server anyway.
 */
function syncHebergement(): void {
  if (!guestSelect || !hebergement || !hotelNote) {
    return;
  }
  const option = guestSelect.selectedOptions[0];
  const status = option?.dataset.hebergement;
  // Only these two mean a bed was booked. "camping-car" is the guest's own
  // plan, so it stays a choice they can change.
  const booked = status === 'hotel' || status === 'domaine';

  // Kept visible but locked, so these guests can see what was reserved for
  // them rather than wonder why the question disappeared.
  hebergement.disabled = booked || attendingFields?.hidden === true;
  hotelNote.hidden = !booked;

  // Inserted and removed, not shown and hidden: `hidden` on an `<option>` is
  // ignored by the native picker on iOS Safari, which left the previous
  // guest's "Hôtel réservé par les mariés" selectable by everyone who picked
  // their name afterwards. Only an option that is not in the DOM is reliably
  // not offered.
  hebergement.querySelector('[data-reserved-option]')?.remove();

  if (booked) {
    const reservedOption = document.createElement('option');
    reservedOption.dataset.reservedOption = '';
    reservedOption.value = status;
    reservedOption.textContent =
      status === 'hotel' ? 'Hôtel réservé par les mariés' : 'Couchage réservé sur le domaine';
    hebergement.append(reservedOption);
    hebergement.value = status;

    const logement = option?.dataset.logement;
    hotelNote.textContent = logement
      ? `Un couchage vous est déjà réservé : ${logement}. Rien à faire de votre côté.`
      : 'Un couchage vous est déjà réservé par les mariés. Rien à faire de votre côté.';
  } else if (!booked) {
    // Switching from a booked guest to a free one must not leave the stale
    // "reserved" answer selected — nor keep the previous guest's pre-fill.
    hebergement.value = status === 'camping-car' ? 'camping-car' : '';
  }
}

/**
 * Offer, and pre-select, whatever Lucie set aside for the selected guest.
 *
 * Both the extra sauce and the extra course are inserted and removed from the
 * DOM rather than toggled, for the same reason as the reserved accommodation
 * option above — and because leaving one guest's bolognaise in the list would
 * quietly put it on the card for everybody.
 *
 * Only ever a DEFAULT: the option is a normal choice next to the others, and
 * nothing stops the guest selecting something else. The server checks the
 * name/option pairing again, so this is convenience, not a control.
 */
function syncPersonalMenu(): void {
  const option = guestSelect?.selectedOptions[0];

  if (sauceSelect) {
    // Removing the *selected* option makes the browser fall back to the first
    // enabled one — which here is Tartuffata, since the "Choisissez…"
    // placeholder is disabled. Switching away from Jean-Baptiste would
    // therefore have quietly put a sauce on the next guest's plate that they
    // never picked. Back to the placeholder instead.
    const stale = sauceSelect.querySelector<HTMLOptionElement>('[data-perso]');
    const staleWasChosen = stale !== null && stale.selected;
    stale?.remove();
    if (staleWasChosen) {
      sauceSelect.value = '';
    }

    const sauce = option?.dataset.defaultSauce;
    if (sauce) {
      const extra = document.createElement('option');
      extra.dataset.perso = '';
      // Value and wording differ on purpose: the value is the exact string
      // Lucie typed in the sheet and the row has to be written back with, the
      // label is what reads properly in a list of sauces.
      extra.value = sauce;
      extra.textContent = option?.dataset.defaultSauceLabel ?? sauce;
      sauceSelect.append(extra);
      sauceSelect.value = sauce;
    }
  }

  if (platChoices) {
    platChoices.querySelector('[data-perso]')?.remove();
    const value = option?.dataset.platPerso;
    const label = option?.dataset.platPersoLabel;
    if (value && label) {
      const field = document.createElement('label');
      field.dataset.perso = '';
      field.className =
        'flex flex-1 cursor-pointer items-center gap-3 rounded-sm border border-forest/25 px-4 py-3 text-forest';

      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'plat';
      radio.value = value;
      radio.required = true;
      radio.className = 'size-4 shrink-0 accent-forest';
      // The block as a whole is disabled while "Je ne pourrai pas" is ticked;
      // a freshly created radio has to join it in that state or it would be a
      // hidden-but-enabled `required` field, which blocks submission.
      radio.disabled = attendingFields?.hidden === true;
      radio.checked = option?.dataset.defaultPlat === value;

      const text = document.createElement('span');
      text.textContent = label;

      field.append(radio, text);
      platChoices.append(field);
    }
  }
}

/** Collect the form into the JSON shape `POST /api/rsvp` expects. */
function readPayload(): Record<string, unknown> {
  const data = new FormData(form as HTMLFormElement);
  const attending = isAttending();

  const payload: Record<string, unknown> = {
    guestName: data.get('guestName') ?? '',
    email: data.get('email') ?? '',
    attending,
    message: data.get('message') ?? '',
  };

  if (attending) {
    payload.plat = data.get('plat') ?? '';
    payload.sauce = data.get('sauce') ?? '';
    payload.dessert = data.get('dessert') ?? '';
    // Sent as a boolean, and left undefined while nothing is ticked so the
    // server can tell "not answered" from "not staying".
    const brunch = data.get('brunch');
    payload.brunch = brunch === null ? null : brunch === 'oui';
    // Absent from FormData when the field is disabled, which is exactly the
    // "hotel" case the server fills in from the guest list.
    payload.hebergement = data.get('hebergement') ?? '';
  }

  return payload;
}

/** Move focus to the field the server complained about, when we can find it. */
function focusField(field: string | undefined): void {
  if (!field || !form) {
    return;
  }
  const target = form.querySelector<HTMLElement>(`[name="${field}"]`);
  target?.focus();
}

form?.addEventListener('change', (event) => {
  const target = event.target as HTMLElement;
  if (target.getAttribute('name') === 'attending') {
    syncAttendingFields();
  }
  if (target.id === 'rsvp-guest') {
    syncHebergement();
    syncPersonalMenu();
  }
});

form?.addEventListener('submit', async (event) => {
  event.preventDefault();

  if (!form.reportValidity()) {
    return;
  }

  if (submit) {
    submit.disabled = true;
  }
  setFeedback('Envoi…');

  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(readPayload()),
    });
    const result = (await response.json()) as RsvpResponse;

    if (!result.ok) {
      setFeedback(result.message ?? result.error ?? 'Une erreur est survenue.');
      focusField(result.field);
      return;
    }

    form.hidden = true;
    if (success) {
      success.hidden = false;
    }
    if (successDetail) {
      // Les mails de confirmation sont désactivés (voir `src/lib/notify.ts`),
      // donc `result.mailed` est toujours faux. L'ancien texte s'excusait
      // alors d'un envoi « qui n'a pas pu partir » — une panne annoncée à
      // chaque invité, pour un envoi qui n'est tout simplement plus prévu.
      // La phrase de secours est conservée au cas où les mails reviendraient.
      successDetail.textContent = result.mailed
        ? 'Votre réponse est enregistrée, et un e-mail de confirmation vient de vous être envoyé.'
        : 'Votre réponse est bien enregistrée. Les mariés l’ont reçue.';
    }
    success?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch {
    setFeedback("L'envoi a échoué. Vérifiez votre connexion et réessayez.");
  } finally {
    if (submit) {
      submit.disabled = false;
    }
  }
});

// The browser may restore a previous selection on reload, so run once on load
// rather than trusting the server-rendered state.
syncAttendingFields();
syncHebergement();
syncPersonalMenu();
