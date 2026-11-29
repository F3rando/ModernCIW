#!/usr/bin/env node
/**
 * Measures how many bytes of images a browser would download for a page,
 * emulating a viewport + device pixel ratio against a running server
 * (e.g. `npm run build && npm start`).
 *
 * Usage: node scripts/measure-page-weight.mjs [baseUrl] [path ...]
 *   env: VIEWPORT=390 DPR=3
 * Note: counts every <img> in the HTML (i.e. assumes the user scrolls to the
 * bottom). Lazy-loaded images are flagged separately.
 */
const base = process.argv[2] || 'http://localhost:3000'
const paths = process.argv.slice(3).length ? process.argv.slice(3) : ['/', '/gallery', '/products']
const VIEWPORT = Number(process.env.VIEWPORT || 390)
const DPR = Number(process.env.DPR || 3)

const attr = (tag, name) => (tag.match(new RegExp(`\\s${name}="([^"]*)"`, 'i')) || [])[1]?.replace(/&amp;/g, '&')

function slotWidth(sizes) {
  if (!sizes) return VIEWPORT
  for (const part of sizes.split(',').map((s) => s.trim())) {
    const m = part.match(/^(?:\(max-width:\s*(\d+)px\)\s+)?(\d+)(vw|px)$/)
    if (!m) continue
    if (m[1] && VIEWPORT > Number(m[1])) continue
    return m[3] === 'vw' ? (VIEWPORT * Number(m[2])) / 100 : Number(m[2])
  }
  return VIEWPORT
}

function pick(tag) {
  const srcset = attr(tag, 'srcset')
  if (!srcset) return attr(tag, 'src')
  const cands = srcset.split(/,\s+(?=\/)/).map((c) => {
    const [url, d] = c.trim().split(/\s+/)
    return { url, d }
  })
  if (cands[0].d?.endsWith('x')) {
    const want = DPR
    const sorted = cands.map((c) => ({ ...c, v: parseFloat(c.d) })).sort((a, b) => a.v - b.v)
    return (sorted.find((c) => c.v >= want) || sorted[sorted.length - 1]).url
  }
  const need = slotWidth(attr(tag, 'sizes')) * DPR
  const sorted = cands.map((c) => ({ ...c, v: parseInt(c.d) })).sort((a, b) => a.v - b.v)
  return (sorted.find((c) => c.v >= need) || sorted[sorted.length - 1]).url
}

let grand = 0
for (const p of paths) {
  const html = await (await fetch(base + p)).text()
  const tags = html.match(/<img\b[^>]*>/g) || []
  let total = 0, eager = 0, n = 0, failed = 0, lines = []
  const seen = new Set()
  for (const tag of tags) {
    const url = pick(tag)
    if (!url || seen.has(url)) continue
    seen.add(url)
    const r = await fetch(new URL(url, base))
    const bytes = (await r.arrayBuffer()).byteLength
    if (!r.ok) failed++
    n++
    total += bytes
    if (attr(tag, 'loading') !== 'lazy') eager += bytes
    lines.push(`${(bytes / 1024).toFixed(0).padStart(7)} KB  ${r.status}  ${attr(tag, 'loading') || 'eager'}  ${decodeURIComponent(url).slice(0, 70)}`)
  }
  console.log(`\n== ${p}  (viewport ${VIEWPORT}px, DPR ${DPR})`)
  if (process.env.VERBOSE) console.log(lines.join('\n'))
  console.log(`images: ${n}  failed: ${failed}  total: ${(total / 1048576).toFixed(2)} MB  eager (loaded at first paint): ${(eager / 1048576).toFixed(2)} MB`)
  grand += total
}
console.log(`\nGRAND TOTAL: ${(grand / 1048576).toFixed(2)} MB`)
