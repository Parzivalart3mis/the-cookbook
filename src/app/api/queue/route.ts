import { canonicalRecipeKey, recipeReferenceKeys, keyPlaceholders } from '@/lib/recipe-identity';
import { auth } from '@clerk/nextjs/server';
import { db } from '@/lib/db';
import { readJsonObject, badJson, boundedString } from '@/lib/request';

export async function GET() {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const result = await db.execute({
    sql: 'SELECT slug, name, prep_time, cook_time FROM meal_queue WHERE user_id = ? ORDER BY added_at ASC',
    args: [userId],
  });

  const queue = result.rows.map(r => ({
    slug: canonicalRecipeKey(r.slug as string),
    name: r.name as string,
    prepTime: r.prep_time as number | null,
    cookTime: r.cook_time as number | null,
  }));

  return Response.json({ queue: [...new Map(queue.map(item => [item.slug, item])).values()] });
}

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await readJsonObject(req);
  if (!body) return badJson();
  const slug = boundedString(body.slug, 200);
  const name = boundedString(body.name, 300);
  const minutes = (v: unknown): number | null | undefined =>
    v == null ? null : typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined;
  const prepTime = minutes(body.prepTime);
  const cookTime = minutes(body.cookTime);
  if (!slug) return Response.json({ error: 'A recipe reference is required.' }, { status: 400 });
  if (!name?.trim() || prepTime === undefined || cookTime === undefined) return Response.json({ error: 'Invalid recipe details.' }, { status: 400 });
  await db.execute({
    sql: `INSERT INTO meal_queue (user_id, slug, name, prep_time, cook_time) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id, slug) DO UPDATE SET name = excluded.name, prep_time = excluded.prep_time, cook_time = excluded.cook_time`,
    args: [userId, canonicalRecipeKey(slug), name, prepTime, cookTime],
  });

  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const slug = searchParams.get('slug');

  if (slug) {
    await db.execute({ sql: `DELETE FROM meal_queue WHERE user_id = ? AND slug IN (${keyPlaceholders(recipeReferenceKeys(slug))})`, args: [userId, ...recipeReferenceKeys(slug)] });
  } else {
    await db.execute({ sql: 'DELETE FROM meal_queue WHERE user_id = ?', args: [userId] });
  }

  return Response.json({ ok: true });
}
