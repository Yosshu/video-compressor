import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: '/video-compressor/',
  optimizeDeps: {
    exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/core', '@ffmpeg/core-mt'],
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
})
