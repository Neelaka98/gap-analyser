import { existsSync } from 'node:fs'
import { defineConfig } from 'vitest/config'

// Vitest does not read .env.local on its own; locally the dev project's keys live there, in CI they come from secrets.
if (existsSync('.env.local')) process.loadEnvFile('.env.local')

export default defineConfig({
  test: { include: ['db/**/*.test.ts'], testTimeout: 30_000, fileParallelism: false },
})
