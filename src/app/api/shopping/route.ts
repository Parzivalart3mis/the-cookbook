import { auth } from '@clerk/nextjs/server';
import { db } from '@/lib/db';
import { readJsonObject, badJson, boundedString } from '@/lib/request';

type NewItem = { id: string; text: string; category: string; recipeName: string };

const MAX_ITEMS = 500;

/** Every field a string of sensible length, or the whole list is rejected. */
function parseItems(value: unknown): NewItem[] | null {
  if (!Array.isArray(value) || value.length > MAX_ITEMS) return null;
  const items: NewItem[] = [];
  for (const raw of value) {
    if (raw === null || typeof raw !== 'object') return null;
    const { id, text, category, recipeName } = raw as Record<string, unknown>;
    const item = {
      id: boundedString(id, 100),
      text: boundedString(text, 500),
      category: boundedString(category, 100),
      recipeName: boundedString(recipeName, 300),
    };
    if (!item.id || item.text === null || item.category === null || item.recipeName === null) return null;
    items.push(item as NewItem);
  }
  return items;
}

export async function GET() {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const result = await db.execute({
    sql: 'SELECT id, text, category, checked, recipe_name FROM shopping_items WHERE user_id = ? ORDER BY created_at ASC',
    args: [userId],
  });

  const items = result.rows.map(r => ({
    id: r.id as string,
    text: r.text as string,
    category: r.category as string,
    checked: (r.checked as number) === 1,
    recipeName: r.recipe_name as string,
  }));

  return Response.json({ items });
}

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await readJsonObject(req);
  if (!body) return badJson();
  const items = parseItems(body.items);
  if (!items) return Response.json({ error: `items must be a list of up to ${MAX_ITEMS} shopping items.` }, { status: 400 });

  // One round trip for the whole list instead of one per item.
  if (items.length > 0) {
    await db.batch(
      items.map(item => ({
        sql: 'INSERT OR IGNORE INTO shopping_items (id, user_id, text, category, recipe_name) VALUES (?, ?, ?, ?, ?)',
        args: [item.id, userId, item.text, item.category, item.recipeName],
      })),
      'write',
    );
  }

  return Response.json({ ok: true });
}

export async function PATCH(req: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await readJsonObject(req);
  if (!body) return badJson();
  const { id, checked } = body;
  if (typeof id !== 'string' || !id) return Response.json({ error: 'id required' }, { status: 400 });
  await db.execute({
    sql: 'UPDATE shopping_items SET checked = ? WHERE id = ? AND user_id = ?',
    args: [checked ? 1 : 0, id, userId],
  });

  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  const clearChecked = searchParams.get('clearChecked');
  const clearAll = searchParams.get('clearAll');

  if (id) {
    await db.execute({ sql: 'DELETE FROM shopping_items WHERE id = ? AND user_id = ?', args: [id, userId] });
  } else if (clearChecked) {
    await db.execute({ sql: 'DELETE FROM shopping_items WHERE user_id = ? AND checked = 1', args: [userId] });
  } else if (clearAll) {
    await db.execute({ sql: 'DELETE FROM shopping_items WHERE user_id = ?', args: [userId] });
  }

  return Response.json({ ok: true });
}
