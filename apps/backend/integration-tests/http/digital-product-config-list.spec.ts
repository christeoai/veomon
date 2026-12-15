import { medusaIntegrationTestRunner } from '@medusajs/test-utils'
import {
  ContainerRegistrationKeys,
  Modules,
  generateJwtToken,
} from '@medusajs/framework/utils'

jest.setTimeout(60 * 1000)

type DigitalDownloadsService = {
  createDigitalProducts: (data: Record<string, unknown>) => Promise<{ id: string }>
}

type ConfigModule = {
  projectConfig: {
    http: {
      jwtSecret: string
      jwtOptions?: Record<string, unknown>
    }
  }
}

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    const digitalDownloads = () =>
      getContainer().resolve(
        'digitalDownloads'
      ) as unknown as DigitalDownloadsService

    let headers: Record<string, string>
    let counter = 0

    const createProduct = async (overrides: Record<string, unknown> = {}) => {
      counter += 1
      return digitalDownloads().createDigitalProducts({
        title: `List product ${counter}`,
        handle: `list-product-${counter}`,
        status: 'active',
        ...overrides,
      })
    }

    beforeEach(async () => {
      const container = getContainer()
      const userModule = container.resolve(Modules.USER)
      const authModule = container.resolve(Modules.AUTH)

      const user = await userModule.createUsers({
        email: 'admin@test.com',
        first_name: 'Admin',
        last_name: 'User',
      })

      const authIdentity = await authModule.createAuthIdentities({
        provider_identities: [
          {
            provider: 'emailpass',
            entity_id: 'admin@test.com',
            provider_metadata: { password: 'supersecret' },
          },
        ],
        app_metadata: { user_id: user.id },
      })

      const config = container.resolve(
        ContainerRegistrationKeys.CONFIG_MODULE
      ) as unknown as ConfigModule

      const token = generateJwtToken(
        {
          actor_id: user.id,
          actor_type: 'user',
          auth_identity_id: authIdentity.id,
          auth_provider: 'emailpass',
          app_metadata: { user: user.id },
        },
        {
          secret: config.projectConfig.http.jwtSecret,
          expiresIn: '1d',
          jwtOptions: config.projectConfig.http.jwtOptions,
        }
      )

      headers = { authorization: `Bearer ${token}` }
    })

    describe('GET /admin/digital-downloads/product-configs', () => {
      it('excludes orphaned configs from pages and the count', async () => {
        const visibleA = await createProduct({
          metadata: {
            medusa_product_id: 'prod_list_a',
            variant_ids: ['variant_list_a'],
          },
        })
        const orphaned = await createProduct({
          metadata: { orphaned_at: new Date().toISOString() },
        })
        const visibleB = await createProduct()

        const first = await api.get(
          '/admin/digital-downloads/product-configs?limit=1&offset=0&order=title',
          { headers }
        )
        expect(first.status).toEqual(200)
        expect(first.data.count).toEqual(2)
        expect(first.data.product_configs.map((c: { id: string }) => c.id)).toEqual([
          visibleA.id,
        ])

        const second = await api.get(
          '/admin/digital-downloads/product-configs?limit=1&offset=1&order=title',
          { headers }
        )
        expect(second.status).toEqual(200)
        expect(second.data.count).toEqual(2)
        expect(
          second.data.product_configs.map((c: { id: string }) => c.id)
        ).toEqual([visibleB.id])

        const third = await api.get(
          '/admin/digital-downloads/product-configs?limit=1&offset=2&order=title',
          { headers }
        )
        expect(third.status).toEqual(200)
        expect(third.data.count).toEqual(2)
        expect(third.data.product_configs).toEqual([])

        expect([visibleA.id, visibleB.id]).not.toContain(orphaned.id)

        // Only the fields the admin list reads come back.
        const listFields = [
          'id',
          'title',
          'status',
          'delivery_type',
          'variant_ids',
          'product_title',
          'product_id',
          'license_policy',
          'active_release_id',
          'active_release',
          'releases',
          'updated_at',
        ]
        const item = first.data.product_configs[0]
        expect(Object.keys(item).filter((key) => !listFields.includes(key))).toEqual(
          []
        )
        expect(item).toMatchObject({
          id: visibleA.id,
          title: 'List product 1',
          status: 'active',
          product_title: 'List product 1',
          product_id: 'prod_list_a',
          variant_ids: ['variant_list_a'],
        })
        expect(Array.isArray(item.releases)).toBe(true)
        expect(first.data.limit).toEqual(1)
        expect(first.data.offset).toEqual(0)
      })
    })
  },
})
