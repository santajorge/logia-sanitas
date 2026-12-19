export default function robots() {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/panel/', '/login', '/reset-password', '/api/'],
      },
    ],
    sitemap: 'https://logiasanitas763.com.ar/sitemap.xml',
  }
}
