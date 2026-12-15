const { loadEnv } = require("@medusajs/utils");
loadEnv("test", process.cwd());

// @medusajs/test-utils uses process.env.PORT as the listen port and only picks
// a free port when it is unset. PORT=0 ("pick any port") makes the app listen
// on a random port while clients target http://localhost:0 and fail with
// EADDRNOTAVAIL, so drop it for the integration suites.
if (process.env.PORT === "0") {
  delete process.env.PORT;
}

// @medusajs/test-utils creates and drops the temporary database with
// DB_USERNAME, DB_PASSWORD, DB_HOST and DB_PORT only, and falls back to an
// empty user name when they are unset. This project configures a single
// DATABASE_URL, so derive those values here. Turbo runs tasks in strict env
// mode and passes none of these variables through, but loadEnv above reads
// .env in this process before the test workers start. A DB_* value that is set
// already (shell or .env) is kept, so it still wins over the URL.
if (process.env.DATABASE_URL) {
  const databaseUrl = new URL(process.env.DATABASE_URL);
  process.env.DB_HOST ??= databaseUrl.hostname;
  process.env.DB_PORT ??= databaseUrl.port || "5432";
  process.env.DB_USERNAME ??=
    decodeURIComponent(databaseUrl.username) || "postgres";
  process.env.DB_PASSWORD ??= decodeURIComponent(databaseUrl.password);
}

module.exports = {
  transform: {
    "^.+\\.[jt]s$": [
      "@swc/jest",
      {
        jsc: {
          parser: { syntax: "typescript", decorators: true },
        },
      },
    ],
  },
  testEnvironment: "node",
  moduleFileExtensions: ["js", "ts", "json"],
  modulePathIgnorePatterns: ["dist/", "<rootDir>/.medusa/"],
  setupFiles: ["./integration-tests/setup.js"],
};

if (process.env.TEST_TYPE === "integration:http") {
  module.exports.testMatch = ["**/integration-tests/http/*.spec.[jt]s"];
} else if (process.env.TEST_TYPE === "integration:modules") {
  module.exports.testMatch = ["**/src/modules/*/__tests__/**/*.[jt]s"];
} else if (process.env.TEST_TYPE === "unit") {
  module.exports.testMatch = ["**/src/**/__tests__/**/*.unit.spec.[jt]s"];
}
