import { execFileSync } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"

import { afterEach, beforeEach, expect, it } from "vitest"

const script = path.resolve(
  import.meta.dirname,
  "../../../scripts/prepare-cloudflare-assets.mjs"
)
const hashedFiles = [
  "_next/static/chunks/00llew2y0cbh5.js",
  "_next/static/chunks/08470iu_oxrq8.css",
  "_next/static/media/icon.0j22-lcvajusp.svg",
]
const otherFiles = [
  "index.html",
  "index.txt",
  "sample.jpg",
  "icon.svg",
  "api/search",
  "_next/static/build-id/_buildManifest.js",
]
let cwd: string

beforeEach(() => {
  cwd = mkdtempSync(path.join(tmpdir(), "cloudflare-assets-"))
  for (const file of [...hashedFiles, ...otherFiles]) {
    const target = path.join(cwd, "out", file)
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, file)
  }
})

afterEach(() => rmSync(cwd, { recursive: true, force: true }))

it("makes exactly the content-hashed files immutable", () => {
  execFileSync(process.execPath, [script, "image-everything"], { cwd })

  const assets = path.join(cwd, ".cloudflare/assets")
  const lines = readFileSync(path.join(assets, "_headers"), "utf8")
    .trimEnd()
    .split("\n")
  const rules = Array.from({ length: lines.length / 3 }, (_, index) =>
    lines.slice(index * 3, index * 3 + 3)
  )

  // No wildcard: it would also match missing chunks and make their 404s immutable.
  expect(rules.map(([url]) => url).sort()).toEqual(
    hashedFiles.map((file) => `/image-everything/${file}`).sort()
  )
  for (const [url, ...headers] of rules) {
    expect(existsSync(path.join(assets, url!))).toBe(true)
    expect(headers).toEqual([
      "  ! Cache-Control",
      "  Cache-Control: public, max-age=31536000, immutable",
    ])
  }
})
