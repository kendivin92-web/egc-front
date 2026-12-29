import { createReadStream, existsSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
// https://vite.dev/config/

const apkOutputDir = resolve(process.cwd(), 'egc_flutter/build/app/outputs/flutter-apk')
const localApkFiles = new Map([
  ['EGC-Android-arm64-v8a.apk', resolve(apkOutputDir, 'app-arm64-v8a-release.apk')],
  ['EGC-Android-armeabi-v7a.apk', resolve(apkOutputDir, 'app-armeabi-v7a-release.apk')],
  ['EGC-Android-x86_64.apk', resolve(apkOutputDir, 'app-x86_64-release.apk')],
])

function localApkDownloads() {
  return {
    name: 'local-apk-downloads',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/downloads', (req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') return next()
        const requestPath = new URL(req.url ?? '/', 'http://localhost').pathname
        const fileName = decodeURIComponent(requestPath.split('/').pop() ?? '')
        const filePath = localApkFiles.get(fileName)
        if (!filePath) return next()
        if (!existsSync(filePath)) {
          res.statusCode = 404
          res.end('APK local introuvable. Générer les APK avec flutter build apk --release --split-per-abi.')
          return
        }

        res.statusCode = 200
        res.setHeader('Content-Type', 'application/vnd.android.package-archive')
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)
        res.setHeader('Content-Length', statSync(filePath).size)
        res.setHeader('Cache-Control', 'no-store')
        if (req.method === 'HEAD') {
          res.end()
          return
        }

        const apkStream = createReadStream(filePath)
        apkStream.on('error', (error) => {
          if (!res.headersSent) next(error)
          else res.destroy(error)
        })
        apkStream.pipe(res)
      })
    },
  }
}

export default defineConfig({
  server : {
    host : '0.0.0.0',
    port : 3000,
    watch: {
      ignored: ['**/egc_flutter/**'],
    },
  },
  preview: {
    allowedHosts: [
      'egliseglorieuseduchrist2.up.railway.app',
      'l-glise-glorieuse-du-christ-production.up.railway.app',
      'l-glise-glorieuse-du-christ-production-42085872.up.railway.app',
    ],
  },
  plugins: [react(), tailwindcss(), localApkDownloads()],
})
