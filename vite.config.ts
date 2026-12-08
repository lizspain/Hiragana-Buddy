/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// Relative base so the same build works at lizspain.github.io/Hiragana-Buddy/,
// on Cloudflare Pages, or from any sub-folder.
export default defineConfig({
  base: "./",
  build: { target: "es2020", assetsInlineLimit: 0 },
  // The dev-only voice/art toolkit (.voicegen, ~15k files) and generated folders
  // live in the project; keep the dev server from scanning and watching them.
  optimizeDeps: { entries: ["index.html"] },
  server: {
    watch: { ignored: ["**/.voicegen/**", "**/design-export/**", "**/voice-samples/**", "**/test-results/**", "**/art-source/**"] },
  },
  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: false,
      includeAssets: ["icon.svg", "apple-touch-icon.png"],
      manifest: {
        name: "Hiragana Buddy",
        short_name: "Hiragana",
        description: "Learn to write your name in hiragana, one stroke at a time.",
        lang: "en",
        start_url: ".",
        scope: ".",
        display: "standalone",
        orientation: "any",
        background_color: "#fff8e8",
        theme_color: "#fff8e8", // the sand page colour, so the status bar blends in
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // Voice clips are not precached: each one downloads the first time it
        // is needed (a few KB) and is then kept for offline use.
        // The 71 kana clips (≈300 KB) and Make a Word's 33 word clips (≈130 KB) are precached so Listen & Match works
        // offline from the first visit; they install after the page loads, so
        // they don't count against the first-load budget.
        globPatterns: ["**/*.{js,css,html,svg,png,webp,woff2,json,webmanifest}", "audio/kana/*.mp3", "audio/words/*.mp3", "audio/sentences/*.mp3"],
        globIgnores: ["_routes.json"], // Cloudflare's routing file for the visit counter, not part of the app
        navigateFallback: "index.html",
        runtimeCaching: [
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && /\/audio\/.+\.mp3$/.test(url.pathname),
            handler: "CacheFirst",
            options: { cacheName: "voice-clips", expiration: { maxEntries: 600 } },
          },
        ],
      },
    }),
  ],
  test: { include: ["src/**/*.test.ts", "tests/**/*.test.ts"] },
});
