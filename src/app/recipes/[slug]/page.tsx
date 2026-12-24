import { ViewTransition } from 'react';
import { notFound, permanentRedirect } from 'next/navigation';
import Link from 'next/link';
import { getAllRecipes, getRecipeBySlug } from '@/lib/notion';
import RecipeMeta from '@/components/RecipeMeta';
import { MotionPage, MotionItem, BackLink } from '@/components/DetailMotion';
import NutritionModal from '@/components/NutritionModal';
import ReadingProgress from '@/components/ReadingProgress';
import RecipeBody from '@/components/RecipeBody';
import RecipeActions from '@/components/RecipeActions';
import RecipeNotes from '@/components/RecipeNotes';
import RecipeImageSection from '@/components/RecipeImageSection';
import VoiceAssistant from '@/components/VoiceAssistant';
import { recipeReferenceKeys } from '@/lib/recipe-identity';
import { recipeSheetName } from '@/lib/view-transitions';

export const revalidate = 60;

export async function generateStaticParams() {
  const recipes = await getAllRecipes();
  return recipes.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const recipe = await getRecipeBySlug(slug);
  if (!recipe) return {};
  return {
    title: `${recipe.name} — The Cookbook`,
    ...(recipe.coverImage ? { openGraph: { images: [recipe.coverImage] } } : {}),
  };
}

export default async function RecipePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const recipe = await getRecipeBySlug(slug);

  if (!recipe) notFound();
  if (slug !== recipe.slug) permanentRedirect(`/recipes/${recipe.slug}`);

  return (
    <>
      {/* Fixed-position pieces stay outside the morphing column. */}
      <ReadingProgress />
      {/* Same name as the recipe's card on the browse grid: the card grows into this column. */}
      <ViewTransition name={recipeSheetName(recipe.slug)} share="recipe-sheet" default="none">
    <MotionPage className="mx-auto max-w-2xl px-4 sm:px-6 py-10 sm:py-14">
      <BackLink />

      {/* Hero image + image manager (client component for instant updates) */}
      <MotionItem>
        <RecipeImageSection
          key={recipe.id}
          pageId={recipe.id}
          slug={recipe.slug}
          recipeName={recipe.name}
          initialImage={recipe.coverImage}
        />
      </MotionItem>

      <MotionItem>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink leading-tight mb-4">
          {recipe.name}
        </h1>
      </MotionItem>

      <MotionItem>
        <RecipeMeta
          servings={recipe.servings}
          prepTime={recipe.prepTime}
          cookTime={recipe.cookTime}
          source={recipe.source}
        >
          <NutritionModal nutrition={recipe.nutrition} servings={recipe.servings} />
        </RecipeMeta>
      </MotionItem>

      {(recipe.mealTypes.length > 0 || recipe.tags.length > 0) && (
        <MotionItem>
          <div className="flex flex-wrap gap-2 mt-3">
            {recipe.mealTypes.map((mt) => (
              <span
                key={mt}
                className="inline-block rounded-full bg-blue-50 dark:bg-blue-950/40 px-3 py-1 text-xs font-medium text-blue-600 dark:text-blue-400"
              >
                {mt}
              </span>
            ))}
            {recipe.tags.map((tag) => (
              <Link
                key={tag}
                href={`/recipes?tag=${encodeURIComponent(tag)}`}
                className="inline-block rounded-full bg-tag-bg px-3 py-1 text-xs font-medium text-tag-text hover:bg-accent hover:text-white transition-colors duration-150"
              >
                {tag}
              </Link>
            ))}
          </div>
        </MotionItem>
      )}

      <MotionItem>
        <RecipeActions
          blocks={recipe.blocks}
          slug={recipe.slug}
          name={recipe.name}
          prepTime={recipe.prepTime}
          cookTime={recipe.cookTime}
        />
      </MotionItem>

      <MotionItem>
        <div className="my-8 border-t border-border" />
      </MotionItem>

      <MotionItem>
        <RecipeBody key={recipe.id} blocks={recipe.blocks} slug={recipe.slug} legacySlugs={recipeReferenceKeys(recipe.slug).filter(key => key !== recipe.slug)} />
      </MotionItem>

      <MotionItem>
        <RecipeNotes key={recipe.id} slug={recipe.slug} />
      </MotionItem>

    </MotionPage>
      </ViewTransition>
      <VoiceAssistant blocks={recipe.blocks} recipeName={recipe.name} />
    </>
  );
}
