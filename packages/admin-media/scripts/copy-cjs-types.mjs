// Declarations are format-agnostic, but TypeScript picks the module format of a
// package from its package.json `type` field. A CommonJS consumer (both plugins
// are CommonJS) then sees this ESM package as an incompatible import. Publishing
// the same declarations under the .d.cts name gives the `require` condition a
// CommonJS entry point, which is what the exports map points at.
import { copyFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "dist")

copyFileSync(join(dist, "index.d.ts"), join(dist, "index.d.cts"))
