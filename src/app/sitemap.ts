import type { MetadataRoute } from 'next';
import { getAllRecipes } from '@/lib/notion';

export const revalidate = 3600;

/** NEXT_PUBLIC_SITE_URL if set, else the domain Vercel serves production from. */
function siteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/$/, '');
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return vercel ? `https://${vercel}` : 'http://localhost:3000';
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteOrigin();
  // No catch: if Notion is down, failing keeps the last good sitemap in the
  // cache. Swallowing the error stored a sitemap with no recipes for an hour.
  const recipes = await getAllRecipes();

  return [
    { url: base, lastModified: new Date() },
    { url: `${base}/recipes`, lastModified: new Date() },
    ...recipes.map((r) => ({
      url: `${base}/recipes/${r.slug}`,
      lastModified: new Date(),
    })),
  ];
}
