import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { resolve } from 'node:path'
import { injectSwVersion } from './src/pwa/swBuildVersion.js'

function gradexSwVersionPlugin() {
  return {
    name: 'gradex-sw-version',
    apply: 'build' as const,
    closeBundle() {
      injectSwVersion(resolve(process.cwd(), 'dist'))
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), gradexSwVersionPlugin()],
})
