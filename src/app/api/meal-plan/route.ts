import { canonicalRecipeKey } from '@/lib/recipe-identity';
import { auth } from '@clerk/nextjs/server';
import { db } from '@/lib/db';
import { readJsonObject, badJson, boundedString } from '@/lib/request';

export async function GET(req: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const weekStart = searchParams.get('weekStart');
  if (!weekStart) return Response.json({ error: 'weekStart required' }, { status: 400 });

  const result = await db.execute({
    sql: 'SELECT id, recipe_slug, recipe_name, day FROM meal_plan WHERE user_id = ? AND week_start = ?',
    args: [userId, weekStart],
  });

  const plan: Record<string, { id: string; slug: string; name: string }[]> = {};
  for (const row of result.rows) {
    const day = row.day as string;
    if (!plan[day]) plan[day] = [];
    plan[day].push({ id: row.id as string, slug: canonicalRecipeKey(row.recipe_slug as string), name: row.recipe_name as string });
  }

  return Response.json({ plan });
}

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await readJsonObject(req);
  if (!body) return badJson();
  const id = boundedString(body.id, 100);
  const slug = boundedString(body.slug, 200);
  const name = boundedString(body.name, 300);
  const day = boundedString(body.day, 20);
  const weekStart = boundedString(body.weekStart, 10);
  if (!id || !slug || !name || !day || !weekStart || !/^\d{4}-\d{2}-\d{2}$/.test(weekStart)) {
    return Response.json({ error: 'id, slug, name, day and weekStart (YYYY-MM-DD) are required.' }, { status: 400 });
  }

  // `id` comes from the client and is the table's only key. INSERT OR REPLACE
  // let one account overwrite (and take over) another account's entry by
  // sending its id; the WHERE makes a clash with someone else's row a no-op.
  await db.execute({
    sql: `INSERT INTO meal_plan (id, user_id, recipe_slug, recipe_name, day, week_start, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            recipe_slug = excluded.recipe_slug,
            recipe_name = excluded.recipe_name,
            day = excluded.day,
            week_start = excluded.week_start,
            created_at = excluded.created_at
          WHERE meal_plan.user_id = excluded.user_id`,
    args: [id, userId, canonicalRecipeKey(slug), name, day, weekStart, new Date().toISOString()],
  });

  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  const weekStart = searchParams.get('weekStart');

  if (id) {
    await db.execute({ sql: 'DELETE FROM meal_plan WHERE id = ? AND user_id = ?', args: [id, userId] });
  } else if (weekStart) {
    await db.execute({ sql: 'DELETE FROM meal_plan WHERE user_id = ? AND week_start = ?', args: [userId, weekStart] });
  }

  return Response.json({ ok: true });
}
