// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  // Global design tokens and page styles
  css: ['~/assets/css/main.css'],

  // Register components by file name so <PixelWorld>, <PixelPanel>,
  // <PixelButton> and <PixelBadge> resolve exactly as written.
  components: [{ path: '~/components', pathPrefix: false }],

  // The world map and the other data files ship as JSON strings: engines
  // parse JSON.parse('…') much faster than the same data as an object
  // literal, which matters for a map of a million tiles.
  vite: { json: { stringify: true } },

  nitro: {
    // Ship gzip and brotli twins of every static asset, so a node deployment
    // serves the large world chunks small without compressing per request.
    compressPublicAssets: true
  },

  routeRules: {
    // The pixel font never changes between deploys; let browsers keep it.
    '/fonts/**': { headers: { 'cache-control': 'public, max-age=2592000, stale-while-revalidate=86400' } }
  },

  // Sprite data is indexed everywhere by construction; unchecked index
  // access would demand a non-null assertion on nearly every pixel read.
  typescript: {
    tsConfig: { compilerOptions: { noUncheckedIndexedAccess: false, noUnusedLocals: true } }
  },

  app: {
    head: {
      title: 'Farmland: a pixel world that lives on its own',
      htmlAttrs: { lang: 'en' },
      // Edge to edge on notched phones; the HUD pads itself with safe-area insets.
      viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
      meta: [
        {
          name: 'description',
          content:
            'Farmland is a free, cozy pixel-art world in your browser: twenty-four regions, day and night, weather, a living village, castles and dragons. Wander it yourself, or rest and watch it play on its own.'
        },
        { name: 'theme-color', content: '#16211a' },
        { name: 'color-scheme', content: 'dark' },
        { name: 'application-name', content: 'Farmland' },
        { name: 'apple-mobile-web-app-title', content: 'Farmland' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
        { name: 'format-detection', content: 'telephone=no' },
        { name: 'author', content: 'NormVg' },
        { name: 'keywords', content: 'pixel art game, cozy game, browser game, exploration game, open world, free online game, pixel world, village, dragon, castle' }
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png' },
        { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/favicon-16x16.png' },
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico', sizes: '48x48' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
        { rel: 'manifest', href: '/site.webmanifest' },
        { rel: 'preload', as: 'font', type: 'font/woff2', href: '/fonts/pixelify-sans.woff2', crossorigin: 'anonymous' }
      ]
    }
  }
})
