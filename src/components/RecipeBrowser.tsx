import { ViewTransition } from 'react';
import { getAllRecipes, type RecipeSummary } from '@/lib/notion';
import RecipeSearch from '@/components/RecipeSearch';
import { ChefHat } from 'lucide-react';

/**
 * The recipe grid + search/filter UI.
 * Shared by `/` (signed-in home) and `/recipes` (public browse).
 */
export default async function RecipeBrowser({ tag }: { tag?: string }) {
  let recipes: RecipeSummary[] = [];
  let error = false;
  try {
    recipes = await getAllRecipes();
  } catch {
    recipes = [];
    error = true;
  }

  return (
    // Fades the whole browse view out and in on navigation, so the rest of the
    // grid dissolves while an opened card grows into its recipe page.
    <ViewTransition enter="page-fade-in" exit="page-fade-out" default="none">
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6">
      {/* Page needs one h1 for document outline; the count line below is the
          visible equivalent, so this stays screen-reader only. */}
      <h1 className="sr-only">All recipes</h1>
      <div className="mb-3">
        <p className="text-ink-muted text-lg max-w-md">
          {error
            ? 'Could not connect to Notion. Check your integration.'
            : recipes.length > 0
              ? `${recipes.length} ${recipes.length === 1 ? 'recipe' : 'recipes'} and counting.`
              : 'A personal collection of recipes.'}
        </p>
      </div>

      {error ? (
        <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
          <div className="w-14 h-14 rounded-2xl bg-red-50 dark:bg-red-950/30 flex items-center justify-center">
            <ChefHat size={24} className="text-red-400" />
          </div>
          <p className="font-display text-xl font-medium text-ink">Notion unavailable</p>
          <p className="text-ink-muted text-sm max-w-xs">
            Could not fetch recipes. Make sure the Notion integration is connected to your database.
          </p>
        </div>
      ) : recipes.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
          <div className="w-14 h-14 rounded-2xl bg-accent-light flex items-center justify-center">
            <ChefHat size={24} className="text-accent" />
          </div>
          <p className="font-display text-xl font-medium text-ink">No recipes yet</p>
          <p className="text-ink-muted text-sm max-w-xs">
            Add one in Notion and it will appear here within a minute.
          </p>
        </div>
      ) : (
        <RecipeSearch recipes={recipes} initialTag={tag} />
      )}
    </div>
    </ViewTransition>
  );
}
