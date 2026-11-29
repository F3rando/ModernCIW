#!/usr/bin/env node
/**
 * Reusable image optimizer for /public.
 *
 * - Backs up each original to /image-originals (git-ignored) BEFORE touching it.
 *   An existing backup is never overwritten, so re-running is always safe.
 * - Fixes phone-photo rotation (EXIF), strips metadata, converts to sRGB.
 * - Downsizes to a max long edge and re-compresses. Aspect ratio is preserved.
 * - Skips files that are already small enough (so optimized images are left alone).
 * - Keeps the same file name and format, so no code changes are needed.
 *
 * Usage:
 *   npm run optimize-images                      # every jpg/jpeg/png in public/
 *   npm run optimize-images -- public/gate17.jpg # specific file(s)
 *   npm run optimize-images -- --check           # report only, change nothing (exit 1 if any file is too big)
 *   npm run optimize-images -- --max=2000 public/hero.jpg   # custom max long edge
 *   npm run optimize-images -- --quality=82      # custom JPEG quality
 *   npm run optimize-images -- --dry-run         # show what would change
 *
 * Defaults: max long edge 1600px, JPEG quality 80 (mozjpeg), skip if already
 * <= 1600px and <= 400 KB.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const publicDir = path.join(root, 'public')
const backupDir = path.join(root, 'image-originals')

const args = process.argv.slice(2)
const flag = (name, fallback) => {
  const a = args.find((x) => x.startsWith(`--${name}=`))
  return a ? Number(a.split('=')[1]) : fallback
}
const CHECK = args.includes('--check')
const DRY = args.includes('--dry-run')
const MAX_EDGE = flag('max', 1600)
const QUALITY = flag('quality', 80)
const MAX_BYTES = flag('max-kb', 400) * 1024
const targets = args.filter((a) => !a.startsWith('--'))

// Files that intentionally get a bigger budget (e.g. full-width hero image).
// Key = file name inside public/. Add an entry here if you deliberately keep a larger file.
const OVERRIDES = {
  'irondoor1.jpg': { maxEdge: 2000, maxKb: 500 }, // home page hero
  'traditional.png': { maxEdge: 1200, maxKb: 600 }, // products page illustration
}

const EXT = /\.(jpe?g|png)$/i

async function walk(dir) {
  const out = []
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) out.push(...(await walk(p)))
    else if (EXT.test(e.name)) out.push(p)
  }
  return out
}

const kb = (n) => `${(n / 1024).toFixed(0)} KB`

async function main() {
  const files = targets.length ? targets.map((t) => path.resolve(t)) : await walk(publicDir)
  let before = 0
  let after = 0
  let tooBig = 0

  for (const file of files.sort()) {
    const rel = path.relative(root, file)
    if (!EXT.test(file)) {
      console.log(`skip (not jpg/png)  ${rel}`)
      continue
    }
    const input = await fs.readFile(file)
    const img = sharp(input, { failOn: 'none' })
    const meta = await img.metadata()
    // EXIF orientations 5-8 swap width/height.
    const swapped = meta.orientation && meta.orientation >= 5
    const w = swapped ? meta.height : meta.width
    const h = swapped ? meta.width : meta.height
    const longEdge = Math.max(w, h)
    const isPng = /\.png$/i.test(file)
    const o = OVERRIDES[path.basename(file)] || {}
    const maxEdge = o.maxEdge ?? MAX_EDGE
    const maxBytes = o.maxKb ? o.maxKb * 1024 : MAX_BYTES
    const ok = longEdge <= maxEdge && input.length <= maxBytes

    before += input.length
    if (ok) {
      after += input.length
      console.log(`ok    ${rel}  ${w}x${h}  ${kb(input.length)}`)
      continue
    }
    tooBig++
    if (CHECK) {
      after += input.length
      console.log(`TOO BIG ${rel}  ${w}x${h}  ${kb(input.length)}  (limit ${maxEdge}px / ${kb(maxBytes)})`)
      continue
    }

    let pipeline = sharp(input, { failOn: 'none' }).rotate() // bake in EXIF orientation
    if (longEdge > maxEdge) {
      pipeline = pipeline.resize({ width: maxEdge, height: maxEdge, fit: 'inside', withoutEnlargement: true })
    }
    pipeline = pipeline.toColorspace('srgb')
    pipeline = isPng
      ? pipeline.png({ compressionLevel: 9, effort: 10 })
      : pipeline.jpeg({ quality: QUALITY, mozjpeg: true, progressive: true })

    const output = await pipeline.toBuffer()
    // Never make a file bigger.
    const finalBuf = output.length < input.length ? output : input
    const outMeta = await sharp(finalBuf).metadata()
    after += finalBuf.length

    if (DRY) {
      console.log(`would optimize ${rel}  ${w}x${h} ${kb(input.length)} -> ${outMeta.width}x${outMeta.height} ${kb(finalBuf.length)}`)
      continue
    }
    if (finalBuf === input) {
      console.log(`kept  ${rel}  (re-encoding would not be smaller)`)
      continue
    }
    const backup = path.join(backupDir, path.relative(publicDir, file))
    await fs.mkdir(path.dirname(backup), { recursive: true })
    await fs.copyFile(file, backup, fs.constants.COPYFILE_EXCL).catch((e) => {
      if (e.code !== 'EEXIST') throw e // backup already exists: keep the first (true original)
    })
    await fs.writeFile(file, finalBuf)
    console.log(`done  ${rel}  ${w}x${h} ${kb(input.length)} -> ${outMeta.width}x${outMeta.height} ${kb(finalBuf.length)}`)
  }

  console.log(`\n${files.length} files, ${kb(before)} -> ${kb(after)}${CHECK ? ' (check only)' : ''}`)
  if (CHECK && tooBig) {
    console.log(`${tooBig} file(s) need optimizing. Run: npm run optimize-images`)
    process.exit(1)
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
