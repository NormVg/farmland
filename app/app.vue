<script setup lang="ts">
/**
 * The app shell around every page. WorldAudio mounts the app-wide sound
 * layer here - outside NuxtPage - so the ambient forest bed, the mute
 * state and the tiny pixel mute key survive page navigation and the
 * world's cues all speak through one shared engine.
 *
 * The share layer lives here too: every scraper reads this head - the
 * Open Graph card Twitter, WhatsApp, and Instagram render, plus the
 * plain meta tags - with the cover art resolved against whatever host
 * serves the game, so the card works on every deployment.
 */
const requestUrl = useRequestURL()
const coverUrl = new URL('/og-card.jpg?v=3', requestUrl.origin).href
const pageUrl = new URL('/', requestUrl.origin).href

const title = 'Farmland: a pixel world that lives on its own'
const description = 'A free, cozy pixel-art world in your browser: twenty-four regions, day and night, weather, a living village, castles and dragons. Wander it yourself, or rest and watch it play on its own.'

useSeoMeta({
  title,
  description,
  ogType: 'website',
  ogSiteName: 'Farmland',
  ogLocale: 'en_US',
  ogUrl: pageUrl,
  ogTitle: title,
  ogDescription: description,
  ogImage: coverUrl,
  ogImageSecureUrl: coverUrl,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageType: 'image/jpeg',
  ogImageAlt: 'Farmland: the pixel village of Hearthwick at dusk, with its bakery, chapel and a villager by the lamp.',
  twitterCard: 'summary_large_image',
  twitterTitle: title,
  twitterDescription: description,
  twitterImage: coverUrl,
  twitterImageAlt: 'Farmland: the pixel village of Hearthwick at dusk.',
  robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
})

/*
 * Structured data for search and answer engines: the site, and the game
 * itself as a free browser VideoGame.
 */
const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${pageUrl}#website`,
      url: pageUrl,
      name: 'Farmland',
      description,
      inLanguage: 'en'
    },
    {
      '@type': ['VideoGame', 'WebApplication'],
      '@id': `${pageUrl}#game`,
      name: 'Farmland',
      alternateName: 'Farmland pixel world',
      url: pageUrl,
      description,
      image: coverUrl,
      screenshot: coverUrl,
      applicationCategory: 'GameApplication',
      applicationSubCategory: 'Cozy exploration',
      genre: ['Exploration', 'Cozy', 'Sandbox', 'Pixel art'],
      gamePlatform: ['Web browser', 'Desktop', 'Mobile'],
      operatingSystem: 'Any (modern web browser)',
      playMode: 'SinglePlayer',
      numberOfPlayers: { '@type': 'QuantitativeValue', value: 1 },
      inLanguage: 'en',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD', availability: 'https://schema.org/InStock' },
      author: { '@type': 'Person', name: 'NormVg', url: 'https://github.com/NormVg' },
      codeRepository: 'https://github.com/NormVg/farmland',
      keywords: 'pixel art, cozy game, browser game, open world, village, dragon, castle, day and night',
      isPartOf: { '@id': `${pageUrl}#website` }
    }
  ]
}

useHead({
  link: [{ rel: 'canonical', href: pageUrl }],
  script: [{ type: 'application/ld+json', innerHTML: JSON.stringify(structuredData) }]
})
</script>

<template>
  <NuxtRouteAnnouncer />
  <NuxtPage />
  <WorldAudio />
</template>
