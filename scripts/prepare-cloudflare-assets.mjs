import { cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const basePath = process.argv[2];

if (!basePath || !/^[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(basePath)) {
  throw new Error(
    `Expected a URL-safe base path (e.g. "image-everything"), got: ${basePath ?? '<none>'}`,
  );
}

const source = path.resolve('out');
const destinationRoot = path.resolve('.cloudflare/assets');
const destination = path.join(destinationRoot, basePath);

await rm(destinationRoot, { recursive: true, force: true });
await mkdir(destination, { recursive: true });
await cp(source, destination, { recursive: true });

// Next puts a content hash in every file name in these two directories, so a
// changed file always gets a new URL. Rules name each file instead of using
// `/_next/static/*` because Cloudflare also applies matching rules to 404s: a
// wildcard would let browsers keep a "missing chunk" response for a year.
// Cloudflare allows 100 rules; files past that just keep the default header.
const maxRules = 100;
const rules = [];
for (const directory of ['_next/static/chunks', '_next/static/media']) {
  const files = await readdir(path.join(source, directory), {
    withFileTypes: true,
  });
  for (const file of files.filter((entry) => entry.isFile())) {
    rules.push(
      `/${basePath}/${directory}/${file.name}\n  ! Cache-Control\n  Cache-Control: public, max-age=31536000, immutable\n`,
    );
  }
}
await writeFile(
  path.join(destinationRoot, '_headers'),
  rules.slice(0, maxRules).join(''),
);

console.log(`[cloudflare] staged out/ -> .cloudflare/assets/${basePath}/`);
console.log(
  `[cloudflare] _headers: ${Math.min(rules.length, maxRules)} of ${rules.length} hashed files immutable`,
);
