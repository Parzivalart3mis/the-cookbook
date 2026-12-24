import { auth } from '@clerk/nextjs/server';
import { AiNotConfiguredError, generateText } from '@/lib/gemini';
import { readJsonObject, badJson, boundedString } from '@/lib/request';

export const maxDuration = 30;

const MAX_QUESTION = 500;
/** Several times the longest recipe in the cookbook. */
const MAX_RECIPE_TEXT = 20_000;

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const requestId = crypto.randomUUID();

  const body = await readJsonObject(req);
  if (!body) return badJson();
  const question = boundedString(body.question, MAX_QUESTION);
  if (!question?.trim()) return Response.json({ error: `A question of up to ${MAX_QUESTION} characters is required.` }, { status: 400 });
  // Everything here is sent to the model on every call, so it is capped.
  const recipeText = typeof body.recipeText === 'string' ? body.recipeText.slice(0, MAX_RECIPE_TEXT) : '';

  try {
    const answer = await generateText({
      requestId,
      tier: 'lite',
      system: `You are a hands-free cooking assistant; your answer is read aloud. Answer questions about the recipe below concisely (1-2 sentences max, plain text, no markdown). Only answer questions about this recipe. Recipe:\n\n${recipeText}`,
      prompt: question,
      temperature: 0.3,
      deadline: Date.now() + 20_000, // inside maxDuration (30 s)
    });
    return Response.json({ answer });
  } catch (err) {
    // The voice UI speaks whatever `answer` holds, so always return one.
    if (!(err instanceof AiNotConfiguredError)) console.error('[voice]', { requestId, errorType: err instanceof Error ? err.name : 'unknown' });
    return Response.json({ answer: 'Sorry, I could not answer that right now.' });
  }
}
