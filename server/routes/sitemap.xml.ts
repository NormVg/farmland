/** A one-page sitemap, resolved against the serving host. */
export default defineEventHandler((event) => {
  const origin = getRequestURL(event).origin
  setHeader(event, 'content-type', 'application/xml; charset=utf-8')
  setHeader(event, 'cache-control', 'public, max-age=86400')
  const urls = ['/', '/llms.txt']
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.map((path) => `  <url>
    <loc>${origin}${path}</loc>
    <changefreq>weekly</changefreq>
    <priority>${path === '/' ? '1.0' : '0.5'}</priority>${path === '/' ? `
    <image:image><image:loc>${origin}/og-card.jpg</image:loc><image:title>Farmland: Hearthwick village at dusk</image:title></image:image>` : ''}
  </url>`).join('\n')}
</urlset>
`
})
