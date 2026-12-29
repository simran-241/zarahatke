import { defineConfig, devices } from "@playwright/test";

// The suite brings its own database and ports, so it never touches a running dev setup.
const DATABASE_URL = process.env.E2E_DATABASE_URL ?? "postgresql://zara:zara@localhost:5432/zara_hatke_e2e";
const API_URL = "http://127.0.0.1:8010";
const python = process.env.PYTHON ?? ".venv/bin/python";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 180_000,
  workers: 1,
  reporter: [["list"]],
  use: {
    ...devices["Pixel 7"], baseURL: "http://localhost:3100", trace: "retain-on-failure",
    launchOptions: { executablePath: process.env.CHROME_PATH, args: ["--enable-unsafe-swiftshader"] },
  },
  webServer: [
    {
      cwd: "../api", url: `${API_URL}/api/health`, timeout: 60_000, env: { DATABASE_URL },
      command: `${python} -m tests.fresh_database && ${python} -m app.migrate && ${python} -m app.importer && ${python} -m uvicorn app.main:app --port 8010`,
    },
    { url: "http://localhost:3100", timeout: 240_000, env: { API_URL }, command: "pnpm exec next build && pnpm exec next start -p 3100" },
  ],
});
