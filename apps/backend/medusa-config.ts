import fs from 'fs'
import path from 'path'
import { loadEnv, defineConfig } from '@medusajs/framework/utils'

import {
  buildMailerFromAddress,
  buildSmtpUrl,
} from './src/lib/smtp-config'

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

// Digital Downloads keeps protected assets on disk, outside the static web
// root (`static/`) and outside build output (`.medusa/`), so the folder
// survives `medusa build`. Override with DIGITAL_DOWNLOADS_LOCAL_ROOT.
const digitalDownloadsLocalRoot = path.resolve(
  process.cwd(),
  process.env.DIGITAL_DOWNLOADS_LOCAL_ROOT || 'uploads/digital-downloads'
)

// Protected digital files stay on local disk by default. Set
// DIGITAL_DOWNLOADS_STORAGE_PROVIDER=s3 to use a private S3-compatible bucket
// (AWS S3, Cloudflare R2, MinIO, ...). Keep the local root configured: the
// plugin rejects a partial S3 configuration and the local driver must remain
// available for a later migration.
const digitalDownloadsStorageProvider =
  process.env.DIGITAL_DOWNLOADS_STORAGE_PROVIDER === 's3'
    ? ('s3' as const)
    : ('local' as const)

// An empty .env entry must behave like an unset value. The plugin falls back to
// these environment variables itself, so remove the empty value instead of
// passing undefined: a blank endpoint would otherwise fail URL validation and a
// blank session token would be sent as a credential.
function optionalDigitalDownloadsEnv(name: string) {
  const value = process.env[name]?.trim()
  if (!value) {
    delete process.env[name]
    return undefined
  }
  process.env[name] = value
  return value
}

const digitalDownloadsS3Bucket = process.env.DIGITAL_DOWNLOADS_S3_BUCKET
const digitalDownloadsS3 =
  digitalDownloadsStorageProvider === 's3' && digitalDownloadsS3Bucket
    ? {
        bucket: digitalDownloadsS3Bucket,
        region: process.env.DIGITAL_DOWNLOADS_S3_REGION || 'us-east-1',
        endpoint: optionalDigitalDownloadsEnv(
          'DIGITAL_DOWNLOADS_S3_ENDPOINT'
        ),
        accessKeyId: process.env.DIGITAL_DOWNLOADS_S3_ACCESS_KEY_ID,
        secretAccessKey: process.env.DIGITAL_DOWNLOADS_S3_SECRET_ACCESS_KEY,
        sessionToken: optionalDigitalDownloadsEnv(
          'DIGITAL_DOWNLOADS_S3_SESSION_TOKEN'
        ),
        prefix: process.env.DIGITAL_DOWNLOADS_S3_PREFIX || 'digital-downloads',
        forcePathStyle:
          process.env.DIGITAL_DOWNLOADS_S3_FORCE_PATH_STYLE === 'true',
      }
    : undefined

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

// Jest cannot require the ESM-only MakePay plugin, and the HTTP integration
// tests boot this config. Leave the plugin and its payment provider out under
// Jest; every other plugin and module still loads as in development.
const isIntegrationTest = process.env.NODE_ENV === 'test'

// Digital download emails (delivery, revocation, reissue, expiry) are delivered
// through the Notification Module by the SMTP provider in
// src/modules/digital-download-email. It reuses the mailer plugin's SMTP
// settings so no second set of credentials exists; the URL is assembled here
// and never logged. The mailer plugin sends its own event emails directly and
// does not register an email notification provider, so this provider is the
// only one on the email channel.
const smtpUrl = buildSmtpUrl()
const digitalDownloadEmailFrom = buildMailerFromAddress()

// Production runs two processes from the same build: the API server
// (MEDUSA_WORKER_MODE=server) and a worker (MEDUSA_WORKER_MODE=worker).
// Scheduled jobs, subscribers and long workflows run in the worker, so a
// restart or deploy of the API no longer interrupts them. "shared" (the
// default) runs both in one process, which is fine for development.
const workerModes = ['shared', 'worker', 'server'] as const
type WorkerMode = (typeof workerModes)[number]

const configuredWorkerMode = process.env.MEDUSA_WORKER_MODE as
  | WorkerMode
  | undefined
const workerMode: WorkerMode =
  configuredWorkerMode && workerModes.includes(configuredWorkerMode)
    ? configuredWorkerMode
    : 'shared'

// Redis is what lets the API and the worker see the same events, workflow
// runs and cache entries. Without REDIS_URL each process keeps its own
// in-memory copies, so an event published by the API never reaches the
// worker and its subscribers. Set REDIS_URL in production; leave it empty in
// development to keep the in-memory modules.
const redisUrl = process.env.REDIS_URL

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    redisUrl,
    workerMode,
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
    ...(isIntegrationTest
      ? []
      : [
          {
            resolve: '@makecrypto/medusa-plugin-makepay',
            options: makepayOptions,
          },
        ]),
    // Digital Downloads: digital releases, protected files, purchase
    // entitlements and software licenses. The plugin registers its own module
    // and Admin pages, so do not add it under `modules` as well. Local secrets
    // live in .env (DIGITAL_DOWNLOADS_*); keep the encryption key stable or
    // stored license keys can no longer be revealed.
    {
      resolve: '@makecrypto/medusa-plugin-digital-downloads',
      options: {
        encryptionKey: process.env.DIGITAL_DOWNLOADS_ENCRYPTION_KEY,
        tokenSecret: process.env.DIGITAL_DOWNLOADS_TOKEN_SECRET,
        storage: {
          defaultProvider: digitalDownloadsStorageProvider,
          local: {
            rootPath: digitalDownloadsLocalRoot,
            signingSecret: process.env.DIGITAL_DOWNLOADS_LOCAL_SIGNING_SECRET,
          },
          ...(digitalDownloadsS3 ? { s3: digitalDownloadsS3 } : {}),
        },
      },
    },
    // Wishlist: multiple wishlists per customer, guest wishlists and a
    // customer-level transfer on login. The plugin registers its own module,
    // store routes (/store/wishlists) and Admin page (/app/wishlists); do not
    // add it under `modules` as well.
    {
      resolve: '@alphabite/medusa-wishlist',
      options: {
        includeWishlistItems: true,
        includeWishlistItemsTake: 5,
        allowGuestWishlist: true,
      },
    },
    // Agilo Analytics: sales, product, customer and return dashboards plus
    // widgets in the Medusa Admin. The plugin ships Admin routes and widgets
    // only; it needs no modules, migrations or environment variables.
    {
      resolve: '@agilo/medusa-analytics-plugin',
      options: {},
    },
  ],
  modules: [
    // Swap the in-memory defaults for the Redis versions only when Redis is
    // configured, so development keeps working without a Redis server. The
    // event bus carries events between the API and the worker, the workflow
    // engine keeps workflow runs in one place, and the cache is shared.
    ...(redisUrl
      ? [
          {
            resolve: '@medusajs/medusa/event-bus-redis',
            options: { redisUrl },
          },
          {
            resolve: '@medusajs/medusa/cache-redis',
            options: { redisUrl },
          },
          {
            resolve: '@medusajs/medusa/workflow-engine-redis',
            // This module nests its connection under `redis`.
            options: { redis: { redisUrl } },
          },
        ]
      : []),
    {
      resolve: '@medusajs/medusa/notification',
      options: {
        providers: smtpUrl
          ? [
              {
                resolve: './src/modules/digital-download-email',
                id: 'digital-download-email',
                options: {
                  channels: ['email'],
                  smtpUrl,
                  from: digitalDownloadEmailFrom,
                  storefrontBaseUrl:
                    process.env.STOREFRONT_URL || 'http://localhost:8000',
                  accountLibraryPath: '/account/downloads',
                  orderDetailsPathTemplate: '/account/orders/details/{order_id}',
                  guestAccessPath: '/digital-access',
                },
              },
            ]
          : [],
      },
    },
    // Customer self-service return and exchange requests. The record is for
    // the merchant to review; the actual return or exchange is still created
    // in the order page so refunds and inventory follow the standard flow.
    {
      resolve: './src/modules/return-request',
    },
    // Customer self-service account deletion. The module stores only the hash
    // of a one-time confirmation token, never the token or personal data.
    {
      resolve: './src/modules/customer-erasure',
    },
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
          ...(isIntegrationTest
            ? []
            : [
                {
                  resolve: '@makecrypto/medusa-plugin-makepay/providers/makepay',
                  id: 'makepay',
                  options: makepayOptions,
                },
              ]),
        ],
      },
    },
  ],
})
