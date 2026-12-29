import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalSetup: ['./tests/global-setup.ts'],
    include: process.env.DATABASE_URL ? ['tests/**/*.test.ts'] : ['tests/unit/**/*.test.ts'],
  },
});
