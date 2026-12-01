import type { Metadata } from 'next'
import Link from 'next/link'
import { Header } from '@/components/Header'
import './globals.css'
import { Providers } from './providers'

export const metadata: Metadata = {
  title: 'Gap analyser',
  description: 'See which requirements of a job posting your CV covers, with the CV bullets that prove it.',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <Header />
          {children}
          <footer className="site-footer">
            <Link href="/privacy">Privacy</Link>
          </footer>
        </Providers>
      </body>
    </html>
  )
}
