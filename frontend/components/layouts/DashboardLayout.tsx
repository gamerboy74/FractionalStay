'use client'

import { Navigation } from '@/components/navigation/Navigation'

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation variant="dashboard" />
      <main>{children}</main>
    </div>
  )
}
