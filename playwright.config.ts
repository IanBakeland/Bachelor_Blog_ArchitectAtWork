import { defineConfig, devices } from '@playwright/test';

// Needs the Auth + Firestore emulators: `npm run test:e2e` starts them, or run
// `npm run test:e2e:dev` while `npm run emulators` is already running.
export const EDITOR_STATE = 'test-results/.auth/editor.json';

export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  use: { baseURL: 'http://localhost:4321', actionTimeout: 10_000 },
  webServer: { command: 'npm run dev', url: 'http://localhost:4321', reuseExistingServer: true },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'desktop',
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'mobile',
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 } },
    },
  ],
});
