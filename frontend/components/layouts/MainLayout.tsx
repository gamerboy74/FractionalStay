'use client'

import { Navigation } from '@/components/navigation/Navigation'

export function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation variant="main" />
      <main>{children}</main>
    </div>
  )
}
