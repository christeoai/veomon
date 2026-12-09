import { medusaIntegrationTestRunner } from '@medusajs/test-utils'
import { Modules } from '@medusajs/framework/utils'
import { createHash } from 'node:crypto'
import { mkdir, rm, rmdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

jest.setTimeout(60 * 1000)

const EMAIL = 'guest.download.regression@example.com'
const FILE_CONTENT = 'archived digital product download regression\n'
const FILE_NAME = 'guest-download-regression.txt'

type DigitalDownloadsService = {
  createDigitalProducts: (data: Record<string, unknown>) => Promise<{ id: string }>
  createDigitalProductReleases: (
    data: Record<string, unknown>
  ) => Promise<{ id: string }>
  createDigitalAssets: (data: Record<string, unknown>) => Promise<{ id: string }>
  retrieveDigitalProduct: (
    id: string,
    config: Record<string, unknown>
  ) => Promise<{ status: string }>
  retrieveDigitalProductRelease: (
    id: string,
    config: Record<string, unknown>
  ) => Promise<{ status: string; is_current: boolean }>
  publishDigitalProductRelease: (
    id: string,
    input: Record<string, unknown>
  ) => Promise<unknown>
  createDigitalEntitlements: (
    data: Record<string, unknown>
  ) => Promise<{ id: string }>
  createGuestAccessSession: (input: {
    entitlement_id: string
    idempotency_key: string
  }) => Promise<{ token: string }>
}

type ApiKeyModule = {
  createApiKeys: (data: Record<string, unknown>) => Promise<{ token: string }>
}

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    const digitalDownloads = () =>
      getContainer().resolve(
        'digitalDownloads'
      ) as unknown as DigitalDownloadsService

    let filePath: string | undefined

    afterAll(async () => {
      if (filePath) {
        await rm(filePath, { force: true })
        await rmdir(path.dirname(filePath)).catch(() => undefined)
      }
    })

    it('downloads an archived product through the guest chain', async () => {
      const content = Buffer.from(FILE_CONTENT)
      const checksum = createHash('sha256').update(content).digest('hex')
      const storageKey = `integration-tests/${Date.now()}-${FILE_NAME}`
      const storageRoot = path.resolve(
        process.cwd(),
        process.env.DIGITAL_DOWNLOADS_LOCAL_ROOT ||
          'uploads/digital-downloads'
      )

      filePath = path.join(storageRoot, storageKey)
      await mkdir(path.dirname(filePath), { recursive: true })
      await writeFile(filePath, content)

      const product = await digitalDownloads().createDigitalProducts({
        title: 'Archived guest download',
        handle: `archived-guest-download-${Date.now()}`,
        status: 'archived',
      })

      const release = await digitalDownloads().createDigitalProductReleases({
        digital_product_id: product.id,
        version: '1.0.0',
        status: 'ready',
      })

      const asset = await digitalDownloads().createDigitalAssets({
        release_id: release.id,
        name: FILE_NAME,
        role: 'download',
        kind: 'file',
        status: 'ready',
        delivery_type: 'download',
        storage_provider: 'local',
        storage_key: storageKey,
        original_filename: FILE_NAME,
        mime_type: 'text/plain',
        size_bytes: content.length,
        checksum_sha256: checksum,
        version: '1',
        sort_order: 0,
        is_enabled: true,
      })

      // Publish without making the release current so the product stays
      // archived, then download the pinned release as a guest.
      await digitalDownloads().publishDigitalProductRelease(release.id, {
        make_active: false,
      })

      const publishedRelease =
        await digitalDownloads().retrieveDigitalProductRelease(release.id, {
          options: { refresh: true },
        })
      expect(publishedRelease.status).toEqual('published')
      expect(publishedRelease.is_current).toBe(false)

      const archivedProduct = await digitalDownloads().retrieveDigitalProduct(
        product.id,
        { options: { refresh: true } }
      )
      expect(archivedProduct.status).toEqual('archived')

      const entitlement = await digitalDownloads().createDigitalEntitlements({
        digital_product_id: product.id,
        release_id: release.id,
        status: 'active',
        source: 'order',
        customer_email: EMAIL,
        order_id: `order_guest_download_${Date.now()}`,
        idempotency_key: `guest-download-${product.id}`,
        quantity: 1,
        unit_index: 0,
        download_limit: 5,
        download_count: 0,
        snapshot: {},
      })

      const session = await digitalDownloads().createGuestAccessSession({
        entitlement_id: entitlement.id,
        idempotency_key: `guest-download-session-${product.id}`,
      })

      const publishableKey = await (
        getContainer().resolve(Modules.API_KEY) as unknown as ApiKeyModule
      ).createApiKeys({
        title: 'Guest download regression key',
        type: 'publishable',
        created_by: 'integration-test',
      })

      const headers = { 'x-publishable-api-key': publishableKey.token }

      const access = await api.post(
        '/store/digital-downloads/guest/access',
        { token: session.token, email: EMAIL },
        { headers }
      )

      expect(access.status).toEqual(200)
      expect(access.data.entitlement).toEqual(
        expect.objectContaining({ id: entitlement.id, status: 'active' })
      )

      const grant = await api.post(
        '/store/digital-downloads/guest/grants',
        {
          token: session.token,
          email: EMAIL,
          entitlement_id: entitlement.id,
          asset_id: asset.id,
          action: 'download',
        },
        { headers }
      )

      expect(grant.status).toEqual(201)
      expect(typeof grant.data.grant.token).toBe('string')

      const download = await api.get(
        `/store/digital-downloads/content/${asset.id}`,
        {
          headers: {
            ...headers,
            authorization: `Bearer ${grant.data.grant.token}`,
          },
          responseType: 'arraybuffer',
        }
      )

      expect(download.status).toEqual(200)
      expect(download.headers['content-type']).toEqual('text/plain')
      expect(download.headers['content-length']).toEqual(String(content.length))
      expect(download.headers['content-disposition']).toContain(FILE_NAME)

      const downloaded = Buffer.from(download.data)
      expect(downloaded.equals(content)).toBe(true)
      expect(createHash('sha256').update(downloaded).digest('hex')).toEqual(
        checksum
      )
    })
  },
})
