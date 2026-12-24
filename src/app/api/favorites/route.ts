import { canonicalRecipeKey, recipeReferenceKeys, keyPlaceholders } from '@/lib/recipe-identity';
import { auth } from '@clerk/nextjs/server';
import { db } from '@/lib/db';
import { readJsonObject, badJson, boundedString } from '@/lib/request';

export async function GET() {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const result = await db.execute({
    sql: 'SELECT recipe_slug FROM favorites WHERE user_id = ? ORDER BY added_at ASC',
    args: [userId],
  });

  return Response.json({ favorites: [...new Set(result.rows.map(r => canonicalRecipeKey(r.recipe_slug as string)))] });
}

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await readJsonObject(req);
  if (!body) return badJson();
  const slug = boundedString(body.slug, 200);
  if (!slug) return Response.json({ error: 'slug required' }, { status: 400 });

  await db.execute({
    sql: 'INSERT OR IGNORE INTO favorites (user_id, recipe_slug) VALUES (?, ?)',
    args: [userId, canonicalRecipeKey(slug)],
  });

  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const slug = searchParams.get('slug');
  if (!slug) return Response.json({ error: 'slug required' }, { status: 400 });

  await db.execute({
    sql: `DELETE FROM favorites WHERE user_id = ? AND recipe_slug IN (${keyPlaceholders(recipeReferenceKeys(slug))})`,
    args: [userId, ...recipeReferenceKeys(slug)],
  });

  return Response.json({ ok: true });
}
