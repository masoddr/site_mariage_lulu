/**
 * The food truck's card, as Lucie set it up in the sheet.
 *
 * These strings are copied **verbatim** from the data-validation dropdowns on
 * the `Sauce` and `Dessert` columns of the `fichier inscription` tab — accents,
 * parentheses and capitalisation included. The site writes them back into those
 * very cells, so any divergence here makes Sheets flag the cell as invalid and
 * breaks Lucie's filters.
 *
 * Changing the card therefore means changing it in both places, in this order:
 * the dropdown in the sheet first, this file second.
 */

/** Sauces offered with the pasta or the gnocchi. */
export const SAUCES = [
  'Tartuffata',
  'Pesto sicilien (végé)',
  'Carbonara guanciale',
] as const;

/** Desserts offered. */
export const DESSERTS = [
  'Tiramisu',
  'Panna cotta vanille sauce chocolat',
  'Panna cotta vanille sauce caramel',
  'Panna cotta vanille coulis fruits rouges',
] as const;

/**
 * Sauces that exist but are offered to one named guest only.
 *
 * Lucie's retours du 13/12/2026: Jean-Baptiste gets a bolognaise, and nobody
 * else is to be tempted by it. Kept out of `SAUCES` so the public card is
 * unchanged — the form and `validateRsvp` both consult `saucesFor()` instead.
 *
 * `value` is "BOLOGNAISE SANS FROMAGE" because that is, to the character,
 * what Lucie typed into his `Sauce` cell (E49) — and she cleared the
 * dropdown's validation on that one cell to do it, so the common card stayed
 * untouched and nothing here needs adding to it. Writing anything else back
 * would overwrite her own note; "sans fromage" in particular is a catering
 * constraint, not decoration. `label` is the form's wording, so the guest is not shouted at
 * next to "Tartuffata".
 */
const PERSONAL_SAUCES = {
  'Jean-Baptiste Trinque': {
    value: 'BOLOGNAISE SANS FROMAGE',
    label: 'Bolognaise sans fromage',
  },
} as const satisfies Record<string, { value: string; label: string }>;

/**
 * Main courses offered to one named guest only, same idea.
 *
 * "PATES SANS GLUTEN" is the wording Lucie already has in that cell (see
 * `writeRsvpRow`), and the cell carries no validation, so this one needs
 * nothing changed in the sheet. Stored verbatim so her note is not
 * overwritten — this is a catering constraint, and the reason for it is
 * nobody's business here.
 */
const PERSONAL_PLATS = {
  'Emma Godefroy': { value: 'pates-sans-gluten', label: 'Pâtes sans gluten' },
} as const satisfies Record<string, { value: string; label: string }>;

export type Sauce =
  | (typeof SAUCES)[number]
  | (typeof PERSONAL_SAUCES)[keyof typeof PERSONAL_SAUCES]['value'];
export type Dessert = (typeof DESSERTS)[number];

/** The extra sauce reserved for this guest, if they have one. */
export function personalSauceFor(
  guestName: string,
): { value: string; label: string } | undefined {
  return (PERSONAL_SAUCES as Record<string, { value: string; label: string } | undefined>)[
    guestName
  ];
}

/** The sauce card this guest sees: the common one, plus their own if any. */
export function saucesFor(guestName: string): readonly Sauce[] {
  const personal = personalSauceFor(guestName);
  return personal ? [...SAUCES, personal.value as Sauce] : SAUCES;
}

/** The extra main course reserved for this guest, if they have one. */
export function personalPlatFor(
  guestName: string,
): { value: string; label: string } | undefined {
  return (PERSONAL_PLATS as Record<string, { value: string; label: string } | undefined>)[
    guestName
  ];
}

/**
 * What the form should land on before the guest touches anything.
 *
 * A default, not a lock: both still appear as normal choices they can change.
 */
export function defaultMenuFor(guestName: string): { sauce?: string; plat?: string } {
  const sauce = personalSauceFor(guestName);
  const plat = personalPlatFor(guestName);
  return {
    ...(sauce ? { sauce: sauce.value } : {}),
    ...(plat ? { plat: plat.value } : {}),
  };
}

export function isSauce(value: string, guestName = ''): value is Sauce {
  return (saucesFor(guestName) as readonly string[]).includes(value);
}

export function isDessert(value: string): value is Dessert {
  return (DESSERTS as readonly string[]).includes(value);
}
