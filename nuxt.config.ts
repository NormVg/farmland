// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  // Global design tokens and page styles
  css: ['~/assets/css/main.css'],

  // Register components by file name so <PixelWorld>, <PixelPanel>,
  // <PixelButton> and <PixelBadge> resolve exactly as written.
  components: [{ path: '~/components', pathPrefix: false }],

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
            'A hand-built pixel-art continent with day and night, weather and twenty regions to explore, from frozen crags to a smoking volcano. Wander it yourself, or rest and watch it play on its own.'
        },
        { name: 'theme-color', content: '#16211a' }
      ],
      link: [{ rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' }]
    }
  }
})
