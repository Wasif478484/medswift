import type { Metadata } from 'next'
import { Fraunces, IBM_Plex_Mono, Schibsted_Grotesk } from 'next/font/google'
import Script from 'next/script'
import { CartProvider } from './providers'
import { isDemoMode } from '../src/demo'
import '../src/index.css'
import '../src/App.css'

const display = Fraunces({
  subsets: ['latin'],
  axes: ['SOFT', 'WONK'],
  variable: '--ms-font-display',
  display: 'swap',
})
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

export const metadata: Metadata = {
  title: 'MedSwift — Medicine from the pharmacy around the corner',
  description:
    'Genuine medicine from licensed neighbourhood pharmacies, delivered to your door in Karachi.',
  icons: { icon: '/favicon.svg' },
}

const themeScript = `try{var t=localStorage.getItem('medswift-theme');document.documentElement.dataset.theme=(t==='dark'||t==='light')?t:(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch(e){document.documentElement.dataset.theme='light'}`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${sans.variable} ${mono.variable}`}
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
      </body>
    </html>
  )
}
