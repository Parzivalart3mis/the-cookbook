/**
 * Reads a JSON object from a request body.
 *
 * Returns null when the body is missing, is not valid JSON, or is JSON that is
 * not a plain object (`null`, an array, a string…). Route handlers answer that
 * with a 400; an unguarded `await req.json()` turned every such request into
 * an unhandled exception and a 500.
 */
export async function readJsonObject(req: Request): Promise<Record<string, unknown> | null> {
  const body: unknown = await req.json().catch(() => null);
  return body !== null && typeof body === 'object' && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : null;
}

/** The standard answer to a body `readJsonObject` could not read. */
export function badJson(): Response {
  return Response.json({ error: 'The request body must be a JSON object.' }, { status: 400 });
}

/** A string of at most `max` characters, or null. */
export function boundedString(value: unknown, max: number): string | null {
  return typeof value === 'string' && value.length <= max ? value : null;
}
