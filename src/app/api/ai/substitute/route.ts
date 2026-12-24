import { auth } from '@clerk/nextjs/server';
import { aiErrorResponse, generateJson } from '@/lib/gemini';
import { readJsonObject, badJson, boundedString } from '@/lib/request';

export const maxDuration = 30;

const SCHEMA = {
  type: 'object',
  properties: {
    substitutes: {
      type: 'array',
      minItems: 1,
      maxItems: 2,
      items: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Substitute ingredient' },
          note: { type: 'string', description: 'Brief effect on the dish' },
        },
        required: ['name', 'note'],
      },
    },
  },
  required: ['substitutes'],
};

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const requestId = crypto.randomUUID();

  const body = await readJsonObject(req);
  if (!body) return badJson();
  const ingredient = boundedString(body.ingredient, 300);
  if (!ingredient?.trim()) return Response.json({ error: 'An ingredient of up to 300 characters is required.' }, { status: 400 });
  const recipeName = typeof body.recipeName === 'string' ? body.recipeName.slice(0, 300) : '';

  try {
    const data = await generateJson<{ substitutes: { name: string; note: string }[] }>({
      requestId,
      tier: 'lite',
      system: 'You are a cooking assistant. Suggest 1-2 practical ingredient substitutions, each with a brief note on how it changes the dish.',
      prompt: `Recipe: ${recipeName}\nIngredient to substitute: ${ingredient}`,
      temperature: 0.4,
      deadline: Date.now() + 20_000, // inside maxDuration (30 s)
      schema: SCHEMA,
    });
    return Response.json({ substitutes: data.substitutes ?? [] });
  } catch (err) {
    return aiErrorResponse(err, requestId);
  }
}
