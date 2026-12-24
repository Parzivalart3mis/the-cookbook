import { isOwnerUser } from '@/lib/access';
import { auth } from '@clerk/nextjs/server';

type UnsplashPhoto = {
  id: string;
  urls: { regular: string; small: string };
  user: { name: string; links: { html: string } };
  links: { download_location: string };
};

export async function GET(req: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isOwnerUser(userId)) return Response.json({ error: 'Only the cookbook owner can search recipe images.' }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const query = searchParams.get('q');
  if (!query) return Response.json({ photos: [] });

  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key) return Response.json({ error: 'Unsplash search is not set up (UNSPLASH_ACCESS_KEY is missing).' }, { status: 503 });

  let results: unknown;
  try {
    const res = await fetch(
      `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&orientation=landscape&per_page=6&content_filter=high`,
      { headers: { Authorization: `Client-ID ${key}` }, signal: AbortSignal.timeout(10_000) }
    );
    if (!res.ok) {
      // 403 with no quota left is Unsplash's hourly limit (50 searches on a demo key).
      const limited = res.status === 429 || (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0');
      return Response.json(
        { error: limited ? 'Unsplash search limit reached. Try again in an hour or paste an image URL.' : `Unsplash search failed (${res.status}).` },
        { status: 502 }
      );
    }
    results = (await res.json())?.results;
  } catch {
    return Response.json({ error: 'Could not reach Unsplash. Try again or paste an image URL.' }, { status: 502 });
  }

  const photos = (Array.isArray(results) ? (results as UnsplashPhoto[]) : [])
    .filter(p => p?.urls?.regular && p?.urls?.small && p?.links?.download_location)
    .map((p) => ({
      id: p.id,
      url: p.urls.regular,
      thumb: p.urls.small,
      photographer: p.user?.name ?? 'Unsplash',
      photographerUrl: p.user?.links?.html ?? 'https://unsplash.com',
      downloadLocation: p.links.download_location,
    }));

  return Response.json({ photos });
}
