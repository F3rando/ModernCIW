# Corona Custom Iron Works website

## Adding project photos (keep the site fast)

Phone photos are 3-6 MB each. Never put them in `public/` as-is. The workflow:

1. Drop the new photo(s) into `public/` (use lowercase names with hyphens, e.g. `gate-17.jpg`, no spaces).
2. Optimize them:
   ```bash
   npm run optimize-images -- public/gate-17.jpg   # just the new file(s)
   npm run optimize-images                         # or: every jpg/png in public/
   ```
   The script fixes phone rotation, strips metadata, resizes to max 1600px on the long edge,
   recompresses (JPEG quality 80), and **skips files that are already small enough**.
   Your untouched original is copied to `image-originals/` (git-ignored, never committed).
   Options: `--max=2000` (bigger long edge, e.g. for a hero image), `--quality=82`, `--dry-run`.
3. Add one line to the `items` list in `src/app/gallery/page.tsx`:
   ```ts
   { src: '/gate-17.jpg', alt: 'Describe the gate', category: 'gate' },
   ```
4. Before committing, run `npm run check-images`. It lists any image over 1600px or 400 KB and exits
   with an error if something still needs optimizing.

Notes
- The gallery uses `next/image` with `sizes` and lazy loading, so visitors only download the sizes they need.
  Do not add `quality={100}` to images (only quality 75 is allowed in `next.config.ts`).
- If you replace a photo with a different one, give it a new file name; optimized images are cached for 7 days.
- The script uses `sharp`, which is installed with Next.js.
- `node scripts/measure-page-weight.mjs http://localhost:3000 / /products` reports image bytes per page
  against a running `npm run build && npm start`.


## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
