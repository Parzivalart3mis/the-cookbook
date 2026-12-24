import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Lets React's <ViewTransition> animate route changes (a recipe card
    // growing into its page). Browsers without the API just navigate as before.
    viewTransition: true,
  },
  images: {
    remotePatterns: [
      // Notion internal file uploads (S3)
      { protocol: 'https', hostname: 'prod-files-secure.s3.us-west-2.amazonaws.com' },
      // Notion external image blocks (any https source)
      { protocol: 'https', hostname: '**' },
    ],
  },
};

export default nextConfig;
