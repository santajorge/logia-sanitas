import { Montserrat, Lora } from 'next/font/google'
import './globals.css'

const montserrat = Montserrat({
  variable: '--font-montserrat',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
})

const lora = Lora({
  variable: '--font-lora',
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  display: 'swap',
})

export const metadata = {
  metadataBase: new URL('https://logiasanitas763.com.ar'),
  title: 'Logia Sanitas Sanitatum N° 763 — Masonería en Rosario',
  description:
    'Logia masónica en Rosario, Santa Fe. Masonería y salud. Bajo los auspicios de la Gran Logia de la Argentina de Libres y Aceptados Masones.',
}

export default function RootLayout({ children }) {
  return (
    <html
      lang="es"
      className={`${montserrat.variable} ${lora.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  )
}
