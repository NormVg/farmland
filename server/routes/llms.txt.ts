import worldRegions from '../../app/utils/world-regions.json'

/**
 * llms.txt: a plain-language guide to the world for AI answer engines
 * (generative engine optimisation). Built from the same region data the
 * game uses, so it never drifts from the map.
 */
export default defineEventHandler((event) => {
  const origin = getRequestURL(event).origin
  setHeader(event, 'content-type', 'text/plain; charset=utf-8')
  setHeader(event, 'cache-control', 'public, max-age=86400')
  const regions = worldRegions.regions
    .map((region) => `- **${region.label}**: ${region.biome}. Look for ${region.focal}.`)
    .join('\n')
  return `# Farmland

> Farmland is a free, cozy pixel-art exploration game that runs in the browser on desktop and phone. It is a hand-built continent of ${worldRegions.regions.length} regions with a day-and-night cycle, weather, roaming characters and a riverside village. You can wander it yourself, or rest and the keeper explores on his own (autopilot).

Play: ${origin}/

## What you can do
- Walk with WASD or the arrow keys on a keyboard; on a phone, use the on-screen joystick.
- Interact with almost anything (E, Space, or the action button): pet the cat Willow, call up to the princess in her tower, fire the castle's catapults, ring the chapel bell, buy from market stalls, chat with villagers, fish, harvest and more. Every interaction plays a small animated scene.
- Discover 64 named places; the journal remembers what you found, your position and the hour.
- Open the world map with M (or tap the corner map on a phone); drag to pan and pinch to zoom.
- Rest, and the autopilot takes over and goes about the keeper's day.

## The world
${regions}

## Facts
- Genre: cozy exploration, pixel art, sandbox.
- Price: free, no account, no install.
- Platforms: any modern browser; touch controls on phones and tablets; portrait and landscape.
- Built with: Nuxt and Vue, a custom canvas renderer, and sprites painted in code.
- Source: https://github.com/NormVg/farmland

## Links
- [Play Farmland](${origin}/)
- [Sitemap](${origin}/sitemap.xml)
`
})
