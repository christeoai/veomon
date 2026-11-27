import { loadEnv, defineConfig } from '@medusajs/framework/utils'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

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
  ],
})
