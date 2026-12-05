// `medusa build` compiles TypeScript only, so the mailer's .html templates stay
// in src/. Copy them next to the compiled server, otherwise a deployment that
// publishes only .medusa/server cannot resolve MAILER_TEMPLATES_DIR and the
// plugin silently falls back to its bundled templates.
import fs from "node:fs"
import path from "node:path"

const projectDir = process.cwd()
const sourceDir = path.join(projectDir, "src", "email_templates")
const targetDir = path.join(projectDir, ".medusa", "server", "email_templates")

if (!fs.existsSync(sourceDir)) {
  console.warn("[email-templates] src/email_templates not found, skipping copy.")
  process.exit(0)
}

fs.mkdirSync(targetDir, { recursive: true })
fs.cpSync(sourceDir, targetDir, { recursive: true, force: true })

const count = fs.readdirSync(targetDir).filter((file) => file.endsWith(".html"))
  .length

console.log(
  `[email-templates] Copied ${count} template(s) to ${path.relative(
    projectDir,
    targetDir
  )}`
)
