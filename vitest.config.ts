import { defineConfig } from 'vitest/config'

export default defineConfig({
  define: { __TEST_BUILD__: 'false', __CLIP_NOW__: '""' },
  test: { environment: 'jsdom', include: ['src/**/*.test.ts', 'scripts/**/*.test.ts', 'tests/*.test.ts'] },
})
