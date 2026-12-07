import { medusaIntegrationTestRunner } from '@medusajs/test-utils'
import {
  ContainerRegistrationKeys,
  Modules,
  generateJwtToken,
} from '@medusajs/framework/utils'

jest.setTimeout(60 * 1000)

type DigitalDownloadsService = {
  createDigitalProducts: (data: Record<string, unknown>) => Promise<{ id: string }>
  createDigitalProductReleases: (
    data: Record<string, unknown>
  ) => Promise<{ id: string }>
  createDigitalEntitlements: (
    data: Record<string, unknown>
  ) => Promise<{ id: string }>
  createLicensePolicies: (data: Record<string, unknown>) => Promise<{ id: string }>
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
    let productCounter = 0

    const createProduct = async (overrides: Record<string, unknown> = {}) => {
      productCounter += 1
      return digitalDownloads().createDigitalProducts({
        title: `Delete guard product ${productCounter}`,
        handle: `delete-guard-product-${productCounter}`,
        status: 'draft',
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

    describe('DELETE /admin/digital-downloads/product-configs/:id', () => {
      it('rejects deletion when the product has purchased entitlements', async () => {
        const product = await createProduct()
        const release = await digitalDownloads().createDigitalProductReleases({
          digital_product_id: product.id,
          version: '1.0.0',
          status: 'draft',
        })

        await digitalDownloads().createDigitalEntitlements({
          digital_product_id: product.id,
          release_id: release.id,
          status: 'active',
          idempotency_key: `entitlement-${product.id}`,
        })

        const response = await api.delete(
          `/admin/digital-downloads/product-configs/${product.id}`,
          { headers, validateStatus: () => true }
        )

        expect(response.status).toEqual(409)
        expect(response.data).toEqual({
          type: 'conflict',
          code: 'digital_product_has_purchases',
          message:
            "This digital product has purchased entitlements and cannot be deleted, because deleting it would break customers' downloads. Set its status to archived to stop selling it while keeping existing downloads available.",
        })

        const stillThere = await api.get(
          `/admin/digital-downloads/product-configs/${product.id}`,
          { headers }
        )
        expect(stillThere.status).toEqual(200)
      })

      it('rejects deletion when the product has release records', async () => {
        const product = await createProduct()

        await digitalDownloads().createDigitalProductReleases({
          digital_product_id: product.id,
          version: '1.0.0',
          status: 'draft',
        })

        const response = await api.delete(
          `/admin/digital-downloads/product-configs/${product.id}`,
          { headers, validateStatus: () => true }
        )

        expect(response.status).toEqual(409)
        expect(response.data).toEqual({
          type: 'conflict',
          code: 'digital_product_has_release_history',
          message:
            'This digital product already has release or license records, which the digital downloads plugin does not delete together with the product. Set its status to archived instead.',
        })
      })

      it('rejects deletion when the product only has a license policy', async () => {
        const product = await createProduct()

        await digitalDownloads().createLicensePolicies({
          digital_product_id: product.id,
        })

        const response = await api.delete(
          `/admin/digital-downloads/product-configs/${product.id}`,
          { headers, validateStatus: () => true }
        )

        expect(response.status).toEqual(409)
        expect(response.data).toEqual({
          type: 'conflict',
          code: 'digital_product_has_release_history',
          message:
            'This digital product already has release or license records, which the digital downloads plugin does not delete together with the product. Set its status to archived instead.',
        })
      })

      it('deletes a product without release, entitlement or license records', async () => {
        const product = await createProduct()

        const response = await api.delete(
          `/admin/digital-downloads/product-configs/${product.id}`,
          { headers }
        )

        expect(response.status).toEqual(200)
        expect(response.data).toEqual(
          expect.objectContaining({ id: product.id, deleted: true })
        )
      })
    })
  },
})
