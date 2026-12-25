import type { Metadata } from 'next'
import { IBM_Plex_Mono, Instrument_Serif, Schibsted_Grotesk } from 'next/font/google'
import Script from 'next/script'
import { CartProvider } from './providers'
import { Toaster } from '../src/components/ui/sonner'
import { isDemoMode } from '../src/demo'
import 'leaflet/dist/leaflet.css'
import '../src/index.css'

const sans = Schibsted_Grotesk({
  subsets: ['latin'],
  variable: '--ms-font-sans',
  display: 'swap',
})
const mono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--ms-font-mono',
  display: 'swap',
})
const serif = Instrument_Serif({
  subsets: ['latin'],
  weight: ['400'],
  style: ['normal', 'italic'],
  variable: '--ms-font-serif',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'MedSwift - Medicine from the pharmacy around the corner',
  description:
    'Genuine medicine from licensed neighbourhood pharmacies, delivered to your door in Karachi.',
  openGraph: {
    title: 'MedSwift Pharmacy Network',
    description:
      'Genuine medicine from licensed neighbourhood pharmacies, delivered to your door in Karachi.',
    type: 'website',
    siteName: 'MedSwift',
  },
  twitter: {
    card: 'summary',
    title: 'MedSwift Pharmacy Network',
    description:
      'Genuine medicine from licensed neighbourhood pharmacies, delivered to your door in Karachi.',
  },
  icons: { icon: '/favicon.svg' },
}

const themeScript = `try{var t=localStorage.getItem('medswift-theme');document.documentElement.dataset.theme=(t==='dark'||t==='light')?t:'light'}catch(e){document.documentElement.dataset.theme='light'}`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="light"
      className={`${sans.variable} ${mono.variable} ${serif.variable}`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body>
        <Script
          id="medswift-theme"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: themeScript }}
        />
        {isDemoMode() && (
          <div className="demo-banner" role="status">
            Demo mode — no real email, payments or prescriptions. Public demo data only.
          </div>
        )}
        <CartProvider>{children}</CartProvider>
        <Toaster />
      </body>
    </html>
  )
}

