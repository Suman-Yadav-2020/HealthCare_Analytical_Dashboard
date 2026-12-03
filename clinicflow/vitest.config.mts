import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // tests/ holds Playwright specs; run those with `npm run test:e2e`.
    exclude: [...configDefaults.exclude, "tests/**"],
  },
});
