import type { Dessert, Sauce } from './data/menu';

/**
 * Accommodation status of a guest, read from column C of the sheet.
 *
 * - `hotel`: a hotel room was booked and paid for them (`HOTEL OFFERT`).
 * - `domaine`: a bed was reserved for them on site (`DOMAINE VERDE`).
 * - `camping-car`: they come with their own camping car, so nothing was
 *   reserved — the form only pre-selects the matching answer.
 * - `libre`: nothing arranged, the guest says what they plan to do.
 */
export type Hebergement = 'hotel' | 'domaine' | 'camping-car' | 'libre';

/**
 * The two statuses that mean "the couple booked this, there is nothing to
 * choose". The form locks the field, and the server ignores whatever the
 * browser sent for them.
 */
export type HebergementReserved = Extract<Hebergement, 'hotel' | 'domaine'>;

/**
 * A single guest, generated from Lucie's sheet by `scripts/import_guests.py`.
 *
 * `name` is the sheet's own spelling, deliberately: the site looks the guest's
 * row up by that string when it writes an answer back.
 */
export interface Guest {
  name: string;
  /** Always `null` for now: the sheet has no email column, the form asks. */
  email: string | null;
  hebergement: Hebergement;
  /** Lucie's wording for the bed arranged ("DOMAINE VERDE"), or `null`. */
  logement: string | null;
  /** `true` for a row that is a note rather than an identified guest. */
  needs_review: boolean;
}

/** Accommodation choices offered to a guest who has one. */
export type HebergementChoice = 'tente' | 'exterieur' | 'camping-car';

/**
 * Main course served by the food truck.
 *
 * The sauces and desserts that go with it live in `src/data/menu.ts`, copied
 * from the sheet's own dropdowns.
 *
 * `pates-sans-gluten` is not on the card: it is offered to the one guest
 * `PERSONAL_PLATS` names and refused to everybody else, so it travels in this
 * union but is gated by `personalPlatFor()` on both sides of the wire.
 */
export type Plat = 'pates' | 'gnocchis' | 'pates-sans-gluten';

/** Payload accepted by `POST /api/rsvp`. */
export interface RsvpPayload {
  guestName: string;
  email: string;
  attending: boolean;
  /** All of the below are absent when `attending` is false. */
  hebergement?: HebergementReserved | HebergementChoice;
  plat?: Plat;
  /** One of `SAUCES`, stored with the sheet's own spelling. */
  sauce?: Sauce;
  /** One of `DESSERTS`, stored with the sheet's own spelling. */
  dessert?: Dessert;
  /** Whether they stay for Sunday's brunch. */
  brunch?: boolean;
  message?: string;
}
