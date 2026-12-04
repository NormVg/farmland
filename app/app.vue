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
const coverUrl = new URL('/og.png', requestUrl.origin).href
const pageUrl = new URL('/', requestUrl.origin).href

useSeoMeta({
  ogType: 'website',
  ogSiteName: 'Farmland',
  ogUrl: pageUrl,
  ogTitle: 'Farmland: a pixel world that lives on its own',
  ogDescription: 'A hand-built pixel-art continent with day and night, weather and twenty regions to explore. Wander it yourself, or rest and watch it play on its own.',
  ogImage: coverUrl,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageType: 'image/png',
  ogImageAlt: 'A cozy pixel-art forest scene: the keeper, the campfire, and the cat.',
  twitterCard: 'summary_large_image',
  twitterTitle: 'Farmland: a pixel world that lives on its own',
  twitterDescription: 'A hand-built pixel-art continent with day and night, weather and twenty regions to explore. Wander it yourself, or rest and watch it play on its own.',
  twitterImage: coverUrl,
  twitterImageAlt: 'A cozy pixel-art forest scene: the keeper, the campfire, and the cat.',
  robots: 'index,follow'
})
</script>

<template>
  <NuxtRouteAnnouncer />
  <NuxtPage />
  <WorldAudio />
</template>
