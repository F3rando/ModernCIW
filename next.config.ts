import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Only the default quality is allowed; every <Image> uses it (no quality={100}).
    qualities: [75],
    // Keep optimized images cached for 7 days (default is 4 hours) so Vercel
    // doesn't re-optimize them often. Rename a file when replacing it with a new photo.
    minimumCacheTTL: 60 * 60 * 24 * 7,
  },
};

export default nextConfig;
