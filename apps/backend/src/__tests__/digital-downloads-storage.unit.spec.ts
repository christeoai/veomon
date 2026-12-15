import os from "node:os"
import path from "node:path"

// The config loads .env files on import. This suite sets its own environment
// per case, so keep the real files from changing the result.
jest.mock("@medusajs/framework/utils", () => ({
  ...jest.requireActual("@medusajs/framework/utils"),
  loadEnv: jest.fn(),
}))

type S3StorageOptions = {
  bucket: string
  region: string
  endpoint?: string
  accessKeyId?: string
  secretAccessKey?: string
  sessionToken?: string
  prefix?: string
  forcePathStyle?: boolean
}

type DigitalDownloadsOptions = {
  storage: {
    defaultProvider: "local" | "s3"
    s3?: S3StorageOptions
  }
}

type BackendConfig = {
  plugins: Array<{
    resolve: string
    options?: DigitalDownloadsOptions
  }>
}

type ResolvedOptions = {
  storage: {
    defaultProvider: "local" | "s3"
    s3?: S3StorageOptions & { endpoint: string; region: string }
  }
}

type StorageManager = {
  driver: () => unknown
  destroy: () => void
}

const pluginRoot = path.dirname(
  require.resolve("@makecrypto/medusa-plugin-digital-downloads/package.json")
)
const digitalDownloadsRoot = path.join(
  pluginRoot,
  ".medusa/server/src/modules/digital-downloads"
)

const { resolveDigitalDownloadsOptions } = require(
  path.join(digitalDownloadsRoot, "utils/options.js")
) as {
  resolveDigitalDownloadsOptions: (
    options: DigitalDownloadsOptions,
    env: NodeJS.ProcessEnv
  ) => ResolvedOptions
}

const { DigitalDownloadsStorageManager } = require(
  path.join(digitalDownloadsRoot, "storage/manager.js")
) as {
  DigitalDownloadsStorageManager: new (
    options: ResolvedOptions
  ) => StorageManager
}

const pluginName = "@makecrypto/medusa-plugin-digital-downloads"

const ENV_KEYS = [
  "DIGITAL_DOWNLOADS_STORAGE_PROVIDER",
  "DIGITAL_DOWNLOADS_LOCAL_ROOT",
  "DIGITAL_DOWNLOADS_S3_BUCKET",
  "DIGITAL_DOWNLOADS_S3_REGION",
  "DIGITAL_DOWNLOADS_S3_ENDPOINT",
  "DIGITAL_DOWNLOADS_S3_ACCESS_KEY_ID",
  "DIGITAL_DOWNLOADS_S3_SECRET_ACCESS_KEY",
  "DIGITAL_DOWNLOADS_S3_SESSION_TOKEN",
  "DIGITAL_DOWNLOADS_S3_PREFIX",
  "DIGITAL_DOWNLOADS_S3_FORCE_PATH_STYLE",
  "DIGITAL_DOWNLOADS_ENCRYPTION_KEY",
  "DIGITAL_DOWNLOADS_TOKEN_SECRET",
  "DIGITAL_DOWNLOADS_LOCAL_SIGNING_SECRET",
] as const

const BASE_ENV = {
  DIGITAL_DOWNLOADS_ENCRYPTION_KEY: "a".repeat(64),
  DIGITAL_DOWNLOADS_TOKEN_SECRET: "b".repeat(32),
  DIGITAL_DOWNLOADS_LOCAL_SIGNING_SECRET: "c".repeat(32),
  DIGITAL_DOWNLOADS_LOCAL_ROOT: path.join(
    os.tmpdir(),
    "veomon-digital-downloads-config-test"
  ),
}

const originalEnv = new Map<string, string | undefined>()

beforeEach(() => {
  for (const key of ENV_KEYS) {
    originalEnv.set(key, process.env[key])
    delete process.env[key]
  }
  Object.assign(process.env, BASE_ENV)
})

afterEach(() => {
  for (const [key, value] of originalEnv) {
    if (value === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = value
    }
  }
  originalEnv.clear()
  jest.resetModules()
})

const loadStorage = (
  env: Partial<Record<(typeof ENV_KEYS)[number], string>>
): DigitalDownloadsOptions["storage"] => {
  Object.assign(process.env, env)
  jest.resetModules()

  const config = require("../../medusa-config") as unknown as BackendConfig
  const plugin = config.plugins.find((entry) => entry.resolve === pluginName)

  if (!plugin?.options) {
    throw new Error("Digital Downloads plugin options are missing")
  }

  return plugin.options.storage
}

// Loading the config and resolving its options is not enough: an invalid
// endpoint throws while the S3 client is constructed at startup.
const start = (options: DigitalDownloadsOptions): ResolvedOptions => {
  const resolved = resolveDigitalDownloadsOptions(options, process.env)
  const manager = new DigitalDownloadsStorageManager(resolved)
  manager.driver()
  manager.destroy()
  return resolved
}

describe("digital downloads storage configuration", () => {
  it("keeps local storage as the default", () => {
    const storage = loadStorage({})

    expect(storage.defaultProvider).toBe("local")
    expect(storage.s3).toBeUndefined()

    const resolved = start({ storage })
    expect(resolved.storage.defaultProvider).toBe("local")
    expect(resolved.storage.s3).toBeUndefined()
  })

  it("resolves Cloudflare R2 with a custom endpoint", () => {
    const endpoint = "https://0123456789abcdef.r2.cloudflarestorage.com"
    const storage = loadStorage({
      DIGITAL_DOWNLOADS_STORAGE_PROVIDER: "s3",
      DIGITAL_DOWNLOADS_S3_BUCKET: "veomon-files",
      DIGITAL_DOWNLOADS_S3_REGION: "auto",
      DIGITAL_DOWNLOADS_S3_ENDPOINT: endpoint,
      DIGITAL_DOWNLOADS_S3_ACCESS_KEY_ID: "r2-access",
      DIGITAL_DOWNLOADS_S3_SECRET_ACCESS_KEY: "r2-secret",
      DIGITAL_DOWNLOADS_S3_SESSION_TOKEN: "",
    })

    expect(storage.defaultProvider).toBe("s3")
    expect(storage.s3?.endpoint).toBe(endpoint)
    expect(storage.s3?.sessionToken).toBeUndefined()

    const resolved = start({ storage })
    expect(resolved.storage.defaultProvider).toBe("s3")
    expect(resolved.storage.s3?.endpoint).toBe(endpoint)
    expect(resolved.storage.s3?.region).toBe("auto")
    expect(resolved.storage.s3?.sessionToken).toBeUndefined()
  })

  it.each(["", "   "])(
    "treats a blank AWS S3 endpoint and session token as unset (%j)",
    (blank) => {
      const storage = loadStorage({
        DIGITAL_DOWNLOADS_STORAGE_PROVIDER: "s3",
        DIGITAL_DOWNLOADS_S3_BUCKET: "veomon-files",
        DIGITAL_DOWNLOADS_S3_REGION: "ap-southeast-1",
        DIGITAL_DOWNLOADS_S3_ENDPOINT: blank,
        DIGITAL_DOWNLOADS_S3_SESSION_TOKEN: blank,
        DIGITAL_DOWNLOADS_S3_ACCESS_KEY_ID: "aws-access",
        DIGITAL_DOWNLOADS_S3_SECRET_ACCESS_KEY: "aws-secret",
      })

      expect(storage.s3?.endpoint).toBeUndefined()
      expect(storage.s3?.sessionToken).toBeUndefined()
      expect(process.env.DIGITAL_DOWNLOADS_S3_ENDPOINT).toBeUndefined()
      expect(process.env.DIGITAL_DOWNLOADS_S3_SESSION_TOKEN).toBeUndefined()

      const resolved = start({ storage })
      expect(resolved.storage.s3?.endpoint).toBe(
        "https://s3.ap-southeast-1.amazonaws.com"
      )
      expect(resolved.storage.s3?.sessionToken).toBeUndefined()
    }
  )
})
