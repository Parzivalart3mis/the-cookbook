/**
 * Names shared by a recipe card and its detail page so the browser can morph
 * one into the other. View transition names are CSS identifiers, so anything
 * outside [A-Za-z0-9_-] in a slug is replaced.
 */
const ident = (slug: string) => slug.replace(/[^A-Za-z0-9_-]/g, '_');

/** The card as a whole, and the recipe page's content column. */
export const recipeSheetName = (slug: string) => `recipe-sheet-${ident(slug)}`;

/** The card's cover photo, and the recipe page's hero photo. */
export const recipeCoverName = (slug: string) => `recipe-cover-${ident(slug)}`;

/**
 * The cover image a card was showing when it was opened. The recipe page
 * paints it behind its full-size photo, so the hero is never blank while the
 * larger file downloads and the card's photo appears to travel with it.
 */
let openedCover: { slug: string; src: string } | null = null;

export function rememberOpenedCover(slug: string, src: string | undefined): void {
  openedCover = src ? { slug, src } : null;
}

export function recallOpenedCover(slug: string): string | null {
  return openedCover?.slug === slug ? openedCover.src : null;
}
