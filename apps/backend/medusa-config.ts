import fs from 'fs'
import path from 'path'
import { loadEnv, defineConfig } from '@medusajs/framework/utils'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

// The mailer resolves MAILER_TEMPLATES_DIR against the process cwd and falls
// back to its bundled templates, which miss several event mappings. `medusa
// build` does not copy .html files, so the build script puts a copy under
// .medusa/server/email_templates for deployments that publish only that
// folder. Keep a configured folder when it exists, otherwise use the copy.
const mailerTemplateDirs = [
  'src/email_templates',
  '.medusa/server/email_templates',
  'email_templates',
]

const configuredMailerTemplatesDir = process.env.MAILER_TEMPLATES_DIR
const hasConfiguredMailerTemplatesDir =
  !!configuredMailerTemplatesDir &&
  fs.existsSync(path.resolve(process.cwd(), configuredMailerTemplatesDir))

if (!hasConfiguredMailerTemplatesDir) {
  const mailerTemplatesDir = mailerTemplateDirs.find((dir) =>
    fs.existsSync(path.resolve(process.cwd(), dir))
  )

  if (mailerTemplatesDir) {
    process.env.MAILER_TEMPLATES_DIR = mailerTemplatesDir
  }
}

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
    }
  },
  plugins: [
    // The Cloud announcements widget requires RBAC's PermissionsProvider and
    // crashes every admin page in this self-hosted project, which doesn't use
    // Medusa Cloud. defineConfig drops the plugin entirely when disabled.
    {
      resolve: '@medusajs/cloud',
      options: { disabled: true },
    },
    {
      resolve: 'medusa-plugin-blog',
      options: {},
    },
    {
      resolve: 'medusa-plugin-cms',
      options: {},
    },
    {
      resolve: '@sam-ael/medusa-plugin-mailer',
      options: {},
    },
  ],
})
