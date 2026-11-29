// next/jest reads next.config.js, which exits when the publishable key is
// missing, and that happens before Jest loads .env.local. The code under test
// never calls the Medusa API, so a placeholder is enough here.
process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY ||= "test-publishable-key"

const nextJest = require("next/jest")

// next/jest wires the SWC transform and the tsconfig `paths` aliases, so the
// route under test imports `@lib/...` exactly as it does at runtime.
const createJestConfig = nextJest({ dir: "./" })

module.exports = createJestConfig({
  testEnvironment: "node",
  modulePathIgnorePatterns: ["<rootDir>/.next/"],
})
