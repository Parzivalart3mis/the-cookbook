import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
process.env.COOKBOOK_TEST_MOCKS = '1';
process.env.COOKBOOK_OWNER_USER_ID = 'owner';
process.env.TURSO_DATABASE_URL = 'file::memory:';
process.env.TURSO_AUTH_TOKEN = '';
process.env.NOTION_TOKEN = 'fake-notion-key';
const { db } = await import('../src/lib/db.ts');
const mealPlan = await import('../src/app/api/meal-plan/route.ts');
const shopping = await import('../src/app/api/shopping/route.ts');
const fromRecipes = await import('../src/app/api/shopping/from-recipes/route.ts');
const futureRecipes = await import('../src/app/api/future-recipes/route.ts');
const favorites = await import('../src/app/api/favorites/route.ts');
const cooked = await import('../src/app/api/cooked/route.ts');
const queue = await import('../src/app/api/queue/route.ts');
const notes = await import('../src/app/api/notes/[slug]/route.ts');
const voice = await import('../src/app/api/ai/voice/route.ts');
const substitute = await import('../src/app/api/ai/substitute/route.ts');
const aiMealPlan = await import('../src/app/api/ai/meal-plan/route.ts');

const raw = (body, method = 'POST') => new Request('https://app.test/api', { method, body });
const json = (body, method = 'POST') => raw(JSON.stringify(body), method);
const params = slug => ({ params: Promise.resolve({ slug }) });

for (const sql of [
  'CREATE TABLE meal_plan(id TEXT PRIMARY KEY, user_id TEXT NOT NULL, recipe_slug TEXT NOT NULL, recipe_name TEXT NOT NULL, day TEXT NOT NULL, week_start TEXT NOT NULL, created_at TEXT NOT NULL)',
  "CREATE TABLE shopping_items(id TEXT PRIMARY KEY, user_id TEXT NOT NULL, text TEXT NOT NULL, category TEXT NOT NULL, checked INTEGER NOT NULL DEFAULT 0, recipe_name TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now')))",
  "CREATE TABLE future_recipes(id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')))",
]) await db.execute(sql);

beforeEach(async () => {
  globalThis.testUser = 'alice';
  for (const table of ['meal_plan', 'shopping_items', 'future_recipes']) await db.execute(`DELETE FROM ${table}`);
});

test('a body that is not a JSON object is a 400, never an unhandled 500', async () => {
  const handlers = [
    mealPlan.POST, shopping.POST, shopping.PATCH, fromRecipes.POST, futureRecipes.POST, futureRecipes.PATCH,
    favorites.POST, cooked.POST, queue.POST, req => notes.POST(req, params('some-recipe')),
    voice.POST, substitute.POST, aiMealPlan.POST,
  ];
  for (const handler of handlers) {
    for (const body of ['{', 'null', '[]', '"text"', '']) {
      const res = await handler(raw(body, 'POST'));
      assert.equal(res.status, 400, `${handler.name || 'notes.POST'} with body ${JSON.stringify(body)}`);
    }
  }
});

test('wrong field types are rejected instead of throwing', async () => {
  assert.equal((await futureRecipes.POST(json({ name: 42 }))).status, 400);
  assert.equal((await futureRecipes.PATCH(json({ done: true }, 'PATCH'))).status, 400);
  assert.equal((await shopping.POST(json({ items: 'milk' }))).status, 400);
  assert.equal((await shopping.POST(json({ items: [{ id: 1, text: 'milk', category: 'Dairy', recipeName: '' }] }))).status, 400);
  assert.equal((await shopping.PATCH(json({ checked: true }, 'PATCH'))).status, 400);
  assert.equal((await fromRecipes.POST(json({ slugs: [42] }))).status, 400);
  assert.equal((await fromRecipes.POST(json({ slugs: Array.from({ length: 31 }, (_, i) => `recipe-${i}`) }))).status, 400);
  assert.equal((await substitute.POST(json({ ingredient: 7 }))).status, 400);
  assert.equal((await voice.POST(json({ question: 'x'.repeat(501), recipeText: '' }))).status, 400);
  assert.equal((await aiMealPlan.POST(json({ preferences: 'quick dinners', recipes: [{ name: 'No slug' }] }))).status, 400);
  assert.equal((await aiMealPlan.POST(json({ preferences: 'quick dinners', recipes: Array.from({ length: 301 }, (_, i) => ({ slug: `r${i}`, name: `R${i}` })) }))).status, 400);
  assert.equal((await queue.POST(json({ slug: 'dal', name: 'Dal', prepTime: 'ten' }))).status, 400);
});

test('meal plan entries need every field and a real week', async () => {
  const entry = { id: 'e1', slug: 'dal', name: 'Dal', day: 'monday', weekStart: '2026-12-21' };
  for (const missing of Object.keys(entry)) {
    const partial = { ...entry };
    delete partial[missing];
    assert.equal((await mealPlan.POST(json(partial))).status, 400, `without ${missing}`);
  }
  assert.equal((await mealPlan.POST(json({ ...entry, weekStart: 'next week' }))).status, 400);
  assert.equal((await mealPlan.POST(json(entry))).status, 200);
});

test("one account cannot overwrite another account's meal plan entry by reusing its id", async () => {
  const week = '2026-12-21';
  assert.equal((await mealPlan.POST(json({ id: 'shared-id', slug: 'dal', name: 'Dal', day: 'monday', weekStart: week }))).status, 200);

  globalThis.testUser = 'mallory';
  assert.equal((await mealPlan.POST(json({ id: 'shared-id', slug: 'pizza', name: 'Pizza', day: 'friday', weekStart: week }))).status, 200);

  const { rows } = await db.execute("SELECT user_id, recipe_name, day FROM meal_plan WHERE id = 'shared-id'");
  assert.deepEqual(rows.map(r => ({ ...r })), [{ user_id: 'alice', recipe_name: 'Dal', day: 'monday' }]);

  // The owner can still move their own entry.
  globalThis.testUser = 'alice';
  await mealPlan.POST(json({ id: 'shared-id', slug: 'dal', name: 'Dal', day: 'tuesday', weekStart: week }));
  const after = await db.execute("SELECT user_id, day FROM meal_plan WHERE id = 'shared-id'");
  assert.deepEqual(after.rows.map(r => ({ ...r })), [{ user_id: 'alice', day: 'tuesday' }]);
});

test('shopping items are saved together and stay scoped to their account', async () => {
  const items = [
    { id: 'a', text: '2 onions', category: 'Produce', recipeName: 'Dal' },
    { id: 'b', text: '1 cup rice', category: 'Pantry', recipeName: 'Dal' },
  ];
  assert.equal((await shopping.POST(json({ items }))).status, 200);
  assert.equal((await shopping.POST(json({ items: [] }))).status, 200);
  const mine = await (await shopping.GET()).json();
  assert.deepEqual(mine.items.map(i => i.text).sort(), ['1 cup rice', '2 onions']);

  globalThis.testUser = 'mallory';
  assert.deepEqual((await (await shopping.GET()).json()).items, []);
  await shopping.PATCH(json({ id: 'a', checked: true }, 'PATCH'));
  globalThis.testUser = 'alice';
  assert.equal((await (await shopping.GET()).json()).items.find(i => i.id === 'a').checked, false);
});
