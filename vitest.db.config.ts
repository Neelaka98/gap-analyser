import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { defineConfig } from 'vitest/config'

// Vitest does not read .env.local on its own; locally the dev project's keys live there, in CI they come from secrets.
const local = existsSync('.env.local') ? parseEnv(readFileSync('.env.local', 'utf8')) : {}

export default defineConfig({
  test: {
    include: ['db/**/*.test.ts'],
    testTimeout: 30_000,
    fileParallelism: false,
    env: Object.fromEntries(Object.entries(local).filter((e): e is [string, string] => e[1] !== undefined)),
  },
})
