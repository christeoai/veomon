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

// MakePay (crypto checkout) runs in OAuth mode: the merchant connects from
// Admin > Settings > MakePay and the tokens are stored encrypted in the
// database. The plugin and the payment provider must receive the same options.
// OAuth requires a distributed locking provider so token rotation and payment
// processing stay serialized across workers, hence `makepay-postgres`.
const makepayOptions = {
  authMode: 'oauth' as const,
  backendUrl: process.env.MAKEPAY_BACKEND_URL,
  storefrontReturnUrl: process.env.MAKEPAY_STOREFRONT_RETURN_URL,
  encryptionKey: process.env.MAKEPAY_ENCRYPTION_KEY,
  lockingProvider: 'makepay-postgres',
  adminPath: process.env.MEDUSA_ADMIN_PATH || '/app',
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
    // PayPal (PayPal Buttons + hosted card fields). Credentials and settings
    // are configured in Admin > Settings > PayPal and stored in the database,
    // so no PayPal keys belong in .env; PAYPAL_ENCRYPTION_KEY encrypts them.
    {
      resolve: '@easypayment/medusa-payment-paypal',
      options: {},
    },
    // MakePay (hosted crypto checkout). Its modules, API routes, migrations and
    // Admin pages ship in the same package; the provider is registered below.
    {
      resolve: '@makecrypto/medusa-plugin-makepay',
      options: makepayOptions,
    },
  ],
  modules: [
    {
      resolve: '@medusajs/medusa/locking',
      options: {
        providers: [
          {
            resolve: '@medusajs/medusa/locking-postgres',
            id: 'makepay-postgres',
            is_default: true,
          },
        ],
      },
    },
    {
      resolve: '@medusajs/medusa/payment',
      options: {
        providers: [
          {
            resolve: '@easypayment/medusa-payment-paypal/providers/paypal',
            id: 'paypal',
            options: {},
            dependencies: ['paypal_onboarding'],
          },
          {
            resolve: '@easypayment/medusa-payment-paypal/providers/paypal_card',
            id: 'paypal_card',
            options: {},
            dependencies: ['paypal_onboarding'],
          },
          {
            resolve: '@makecrypto/medusa-plugin-makepay/providers/makepay',
            id: 'makepay',
            options: makepayOptions,
          },
        ],
      },
    },
  ],
})
