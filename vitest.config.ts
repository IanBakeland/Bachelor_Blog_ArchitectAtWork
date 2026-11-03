import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    passWithNoTests: true,
    coverage: {
      provider: 'v8',
      include: ['src/lib/time/**'],
      thresholds: { lines: 95, functions: 95, branches: 95, statements: 95 },
    },
  },
});
