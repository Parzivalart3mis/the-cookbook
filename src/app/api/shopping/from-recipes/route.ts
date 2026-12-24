import { auth } from '@clerk/nextjs/server';
import { db } from '@/lib/db';
import { getRecipeBySlug } from '@/lib/notion';
import { extractIngredients, categorize } from '@/lib/ingredients';
import { readJsonObject, badJson } from '@/lib/request';

/** A week of meals with room to spare; each recipe costs a Notion lookup. */
const MAX_RECIPES = 30;

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await readJsonObject(req);
  if (!body) return badJson();
  const slugs = body.slugs;
  if (
    !Array.isArray(slugs) || slugs.length === 0 || slugs.length > MAX_RECIPES ||
    !slugs.every((s): s is string => typeof s === 'string' && s.length > 0 && s.length <= 200)
  ) {
    return Response.json({ error: `slugs must list between 1 and ${MAX_RECIPES} recipes.` }, { status: 400 });
  }

  const uniqueSlugs = [...new Set(slugs)];
  const allItems: { id: string; text: string; category: string; recipeName: string }[] = [];

  for (const slug of uniqueSlugs) {
    const recipe = await getRecipeBySlug(slug);
    if (!recipe) continue;
    const ingredients = extractIngredients(recipe.blocks);
    for (const text of ingredients) {
      allItems.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        text,
        category: categorize(text),
        recipeName: recipe.name,
      });
    }
  }

  // One round trip for the whole list instead of one per ingredient.
  if (allItems.length > 0) {
    await db.batch(
      allItems.map(item => ({
        sql: 'INSERT OR IGNORE INTO shopping_items (id, user_id, text, category, recipe_name) VALUES (?, ?, ?, ?, ?)',
        args: [item.id, userId, item.text, item.category, item.recipeName],
      })),
      'write',
    );
  }

  return Response.json({ ok: true, count: allItems.length });
}
