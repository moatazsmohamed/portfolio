// Checks that project links in the site work for an anonymous visitor.
// Reads every https link from index.html and script.js, requests each one
// with no login, and exits 1 if any link returns 404 or 410.
// Usage: node scripts/check-links.mjs
import { readFileSync } from 'node:fs'

const FILES = ['index.html', 'script.js']
// Only hosts where a 404 means "broken for a visitor". Social sites block bots.
const CHECK_HOSTS = [/^github\.com$/, /\.vercel\.app$/, /\.is-a\.dev$/]
const URL_RE = /https?:\/\/[^\s"'<>)\\]+/g

const found = new Map() // url -> Set of files
for (const file of FILES) {
  const text = readFileSync(file, 'utf8')
  for (const raw of text.match(URL_RE) ?? []) {
    const url = raw.replace(/&amp;/g, '&').replace(/[.,;]+$/, '').split('#')[0]
    let host
    try { host = new URL(url).hostname } catch { continue }
    if (!CHECK_HOSTS.some((re) => re.test(host))) continue
    if (!found.has(url)) found.set(url, new Set())
    found.get(url).add(file)
  }
}

async function status(url) {
  try {
    const res = await fetch(url, { redirect: 'follow', headers: { 'user-agent': 'portfolio-link-check' } })
    return res.status
  } catch (err) {
    return `error: ${err.cause?.code ?? err.message}`
  }
}

let broken = 0
for (const [url, files] of [...found].sort()) {
  const code = await status(url)
  const bad = code === 404 || code === 410
  if (bad) broken++
  console.log(`${bad ? 'FAIL' : 'ok  '} ${code}  ${url}  (${[...files].join(', ')})`)
}
console.log(`\n${found.size} links checked, ${broken} broken`)
process.exit(broken ? 1 : 0)
