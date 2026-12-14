import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from "vite-plugin-pwa";
import path from 'path';
// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.ico", "icons/icon-192.png", "icons/icon-512.png"],
      manifest: {
        name: "MTJ Foundation DMS",
        short_name: "MTJ DMS",
        description:
          "A secure MTJF Solutions for managing donors, donations, appeals, campaigns, events, donation boxes, reports, and communication workflows.",
        theme_color: "#0f172a",
        background_color: "#ffffff",
        display: "standalone",
        orientation: "portrait",
        start_url: "/",
        scope: "/",
        icons: [
          {
            src: "/icons/icon-192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
          },
        ],
      },
      workbox: {
        // Aid Pakistan locations list balloons the main chunk (~5.3 MiB).
        // Raise Workbox precache limit so Vercel/PWA build does not fail.
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        // VAPID push handler (shared ChatTask/DMS subscription table)
        importScripts: ['/push-sw.js'],
      },
    }),
  ],  
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    proxy: {
      '/socket.io': {
        target: 'http://localhost:3000',
        ws: true,
        changeOrigin: true,
      },
    },
  },
})
