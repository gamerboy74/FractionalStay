'use client'

import { useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatedSection } from '@/components/ui/AnimatedSection'
import { useAdminStats } from '@/hooks/api/useAdminStats'
import { useAdminUsers } from '@/hooks/api/useAdminUsers'
import { useAdminKYC } from '@/hooks/api/useAdminKYC'
import { useAdminProperties } from '@/hooks/api/useAdminProperties'
import dynamic from 'next/dynamic'

// Lazy load heavy admin components for code splitting
const RecentActivityInfinite = dynamic(
  () => import('@/components/admin/RecentActivityInfinite').then((mod) => ({ default: mod.RecentActivityInfinite })),
  {
    loading: () => (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>
    ),
    ssr: false,
  }
)

export default function AdminDashboardPage() {
  const router = useRouter()
  
  // Use React Query hooks for data fetching
  const { data: statsData, isLoading: statsLoading, error: statsError } = useAdminStats()
  const { data: usersData, isLoading: usersLoading } = useAdminUsers()
  const { data: kycData, isLoading: kycLoading } = useAdminKYC()
  const { data: propertiesData, isLoading: propertiesLoading } = useAdminProperties()

  // Calculate stats from cached data - prefer stats API data, fallback to calculated from individual hooks
  const stats = useMemo(() => {
    const users = usersData?.users || []
    const kycDocs = kycData?.documents || []
    const properties = propertiesData?.properties || []

    // Calculate total volume from properties
    const totalVolume = properties.reduce((sum: number, prop: any) => {
      const shares = prop.total_shares || 0
      const price = parseFloat(prop.price_per_share || '0')
      return sum + (shares * price)
    }, 0)

    return {
      totalUsers: statsData?.stats?.totalUsers ?? users.length,
      pendingKYC: statsData?.stats?.pendingKYC ?? kycDocs.filter((doc: any) => doc.status === 'PENDING').length,
      activeProperties: statsData?.stats?.activeListings ?? properties.filter((prop: any) => prop.status === 'ACTIVE').length,
      totalVolume,
      loading: statsLoading || usersLoading || kycLoading || propertiesLoading
    }
  }, [statsData, usersData, kycData, propertiesData, statsLoading, usersLoading, kycLoading, propertiesLoading])

  // Show error state if stats fetch fails
  if (statsError && !statsData) {
    return (
      <div className="space-y-8">
        <div className="bg-red-50 border-2 border-red-200 rounded-2xl p-6">
          <h3 className="text-lg font-bold text-red-800 mb-2">Failed to Load Dashboard</h3>
          <p className="text-red-700">{statsError.message || 'An error occurred while loading dashboard data'}</p>
        </div>
      </div>
    )
  }

  const statCards = [
    {
      label: 'Total Users',
      value: stats.totalUsers,
      icon: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z',
      gradient: 'from-blue-500 to-blue-600',
      change: '+12%'
    },
    {
      label: 'Pending KYC',
      value: stats.pendingKYC,
      icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
      gradient: 'from-yellow-500 to-yellow-600',
      change: '-5%'
    },
    {
      label: 'Active Properties',
      value: stats.activeProperties,
      icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4',
      gradient: 'from-success-500 to-success-600',
      change: '+8%'
    },
    {
      label: 'Total Volume',
      value: `$${stats.totalVolume.toLocaleString()}`,
      icon: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
      gradient: 'from-web3-500 to-web3-600',
      change: '+23%'
    }
  ]

  return (
    <div className="space-y-8">
      {/* Stats Grid */}
      <AnimatedSection animation="slideUp">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {statCards.map((stat, idx) => (
            <div
              key={idx}
              className="group relative bg-white rounded-2xl p-6 shadow-card hover:shadow-card-hover transition-all duration-300 hover:-translate-y-1 border border-gray-100 overflow-hidden"
            >
              {/* Gradient Background */}
              <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${stat.gradient} opacity-10 rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-500`} />
              
              <div className="relative">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wide break-words">{stat.label}</h3>
                  <div className={`w-12 h-12 bg-gradient-to-br ${stat.gradient} rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform shadow-lg flex-shrink-0`}>
                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={stat.icon} />
                    </svg>
                  </div>
                </div>
                
                <div className="flex items-end justify-between">
                  <div>
                    <div className="text-3xl font-bold text-gray-900 mb-1 break-words">
                      {stats.loading ? (
                        <span className="inline-block animate-pulse">...</span>
                      ) : (
                        stat.value
                      )}
                    </div>
                    <div className="flex items-center gap-1 flex-wrap">
                      <span className="text-success-600 text-sm font-medium">{stat.change}</span>
                      <span className="text-gray-500 text-sm">from last month</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </AnimatedSection>

      {/* Quick Actions */}
      <AnimatedSection animation="slideUp" delay={0.1}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl p-6 shadow-card border border-gray-100">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-12 h-12 bg-gradient-to-br from-primary-500 to-primary-600 rounded-xl flex items-center justify-center shadow-lg">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-gray-900 break-words">Pending KYC</h3>
                <p className="text-sm text-gray-500 break-words">{stats.pendingKYC} awaiting review</p>
              </div>
            </div>
            <button 
              onClick={() => router.push('/admin/kyc')}
              className="w-full px-4 py-2 bg-primary-50 text-primary-600 rounded-lg hover:bg-primary-100 transition-colors font-medium"
            >
              Review Now
            </button>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-card border border-gray-100">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-12 h-12 bg-gradient-to-br from-web3-500 to-web3-600 rounded-xl flex items-center justify-center shadow-lg">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-gray-900 break-words">New Property</h3>
                <p className="text-sm text-gray-500 break-words">Create listing</p>
              </div>
            </div>
            <button 
              onClick={() => router.push('/seller/create-property')}
              className="w-full px-4 py-2 bg-web3-50 text-web3-600 rounded-lg hover:bg-web3-100 transition-colors font-medium"
            >
              Add Property
            </button>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-card border border-gray-100">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-12 h-12 bg-gradient-to-br from-success-500 to-success-600 rounded-xl flex items-center justify-center shadow-lg">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-gray-900 break-words">Analytics</h3>
                <p className="text-sm text-gray-500 break-words">View reports</p>
              </div>
            </div>
            <button 
              onClick={() => router.push('/admin/analytics')}
              className="w-full px-4 py-2 bg-success-50 text-success-600 rounded-lg hover:bg-success-100 transition-colors font-medium"
            >
              View Analytics
            </button>
          </div>
        </div>
      </AnimatedSection>

      {/* Recent Activity with Infinite Scroll */}
      <AnimatedSection animation="slideUp" delay={0.2}>
        <RecentActivityInfinite initialLimit={20} />
      </AnimatedSection>
    </div>
  )
}
