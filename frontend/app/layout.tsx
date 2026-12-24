import type { Metadata } from 'next'
import './globals.css'
import { Providers } from './providers'
import { ErrorBoundaryWrapper } from '@/components/ErrorBoundaryWrapper'

export const metadata: Metadata = {
  title: 'FractionalStay - Fractional Real Estate Ownership',
  description: 'Buy and trade fractional shares of real estate properties on Arbitrum',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>
        <ErrorBoundaryWrapper>
          <Providers>{children}</Providers>
        </ErrorBoundaryWrapper>
      </body>
    </html>
  )
}







