'use client'

import dynamic from 'next/dynamic'
import { CardSkeleton } from '@/components/ui/LoadingSkeleton'

// Lazy load heavy admin component
const UsersManagementContent = dynamic(
  () => import('@/components/admin/UsersManagement').then(mod => ({ default: mod.UsersManagementContent })),
  {
    loading: () => (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-primary-500 to-web3-500 rounded-2xl p-8 h-32 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      </div>
    ),
    ssr: false,
  }
)

export default function UsersManagementPage() {
  return <UsersManagementContent />
}
