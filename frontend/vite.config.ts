import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ command }) => ({
  plugins: [react()],
  server: command === 'serve' ? {
    host: true,
    https: {
      pfx: readFileSync(process.env.SENTINEL_KEYSTORE!),
      passphrase: process.env.SENTINEL_KEYSTORE_PASSWORD,
    },
    // local proxy to our own self-signed certificate
    proxy: { '/api': { target: 'https://localhost:8443', secure: false } },
  } : undefined,
}))
