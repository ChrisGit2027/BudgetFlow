import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import path from 'node:path'
import fs from 'node:fs'
import crypto from 'node:crypto'

// The site lives at https://<username>.github.io/BudgetFlow/ so every path starts with /BudgetFlow/.
const BASE = '/BudgetFlow/'

// After the build: list every built file in the service worker so the app works fully offline,
// and give each build its own cache name so updates replace the old files.
function offlineFiles() {
  return {
    name: 'offline-files',
    apply: 'build',
    closeBundle() {
      const dist = path.resolve('dist')
      const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walk(path.join(d, e.name)) : [path.relative(dist, path.join(d, e.name))])
      const files = walk(dist).filter((f) => f !== 'sw.js' && f !== '404.html').map((f) => BASE + f.replace(/\\/g, '/'))
      files.push(BASE)
      const hash = crypto.createHash('sha1').update(files.join('|') + Date.now()).digest('hex').slice(0, 10)
      const swPath = path.join(dist, 'sw.js')
      fs.writeFileSync(swPath, fs.readFileSync(swPath, 'utf8')
        .replace('__CACHE__', 'budgetflow-' + hash)
        .replace('"__FILES__"', JSON.stringify(files)))
      // GitHub Pages serves 404.html for unknown paths; the app handles them itself.
      fs.copyFileSync(path.join(dist, 'index.html'), path.join(dist, '404.html'))
    },
  }
}

export default defineConfig({
  base: BASE,
  plugins: [react(), offlineFiles()],
  resolve: { alias: { '@': path.resolve('./src') } },
})
