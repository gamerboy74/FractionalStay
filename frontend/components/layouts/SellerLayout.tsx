'use client'

import { Navigation } from '@/components/navigation/Navigation'

export function SellerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation variant="seller" />
      <main>{children}</main>
    </div>
  )
}
