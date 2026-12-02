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

export type Sauce = (typeof SAUCES)[number];
export type Dessert = (typeof DESSERTS)[number];

export function isSauce(value: string): value is Sauce {
  return (SAUCES as readonly string[]).includes(value);
}

export function isDessert(value: string): value is Dessert {
  return (DESSERTS as readonly string[]).includes(value);
}
