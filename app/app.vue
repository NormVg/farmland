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
  ogTitle: 'Farmland: a cozy pixel forest',
  ogDescription: 'A small, cozy pixel-art forest to wander at your own pace: lantern paths, a quiet pond, and a campfire worth sitting by.',
  ogImage: coverUrl,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageType: 'image/png',
  ogImageAlt: 'A cozy pixel-art forest scene: the keeper, the campfire, and the cat.',
  twitterCard: 'summary_large_image',
  twitterTitle: 'Farmland: a cozy pixel forest',
  twitterDescription: 'A small, cozy pixel-art forest to wander at your own pace: lantern paths, a quiet pond, and a campfire worth sitting by.',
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
