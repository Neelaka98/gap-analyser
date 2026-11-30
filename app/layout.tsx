import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Gap analyser',
  description: 'See which requirements of a job posting your CV covers, with the CV bullets that prove it.',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
