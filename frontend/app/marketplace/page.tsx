'use client'

import { ProtectedRoute } from '@/components/ProtectedRoute'
import { MainLayout } from '@/components/layouts/MainLayout'
import { MarketplaceContent } from '@/components/marketplace/MarketplaceContent'

export default function MarketplacePage() {
  return (
    <ProtectedRoute requireAuth={true} requireKYC={true}>
      <MainLayout>
        <MarketplaceContent />
      </MainLayout>
    </ProtectedRoute>
  )
}




