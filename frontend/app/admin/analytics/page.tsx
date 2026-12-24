'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import { AnimatedSection } from '@/components/ui/AnimatedSection'
import { useAdminAnalytics } from '@/hooks/api/useAdminAnalytics'
import { TimeRangeSelector } from '@/components/admin/analytics/TimeRangeSelector'
import { AnalyticsSummary } from '@/components/admin/analytics/AnalyticsSummary'
import { TimeRange } from '@/lib/analytics-utils'

// Lazy load heavy chart components for code splitting
const RevenueChart = dynamic(
  () => import('@/components/admin/analytics/RevenueChart').then((mod) => ({ default: mod.RevenueChart })),
  { ssr: false }
)

const UserGrowthChart = dynamic(
  () => import('@/components/admin/analytics/UserGrowthChart').then((mod) => ({ default: mod.UserGrowthChart })),
  { ssr: false }
)

const PropertyPerformanceChart = dynamic(
  () => import('@/components/admin/analytics/PropertyPerformanceChart').then((mod) => ({ default: mod.PropertyPerformanceChart })),
  { ssr: false }
)

const TransactionVolumeChart = dynamic(
  () => import('@/components/admin/analytics/TransactionVolumeChart').then((mod) => ({ default: mod.TransactionVolumeChart })),
  { ssr: false }
)

const ContractInfoComponent = dynamic(
  () => import('@/components/admin/analytics/ContractInfo').then((mod) => ({ default: mod.ContractInfoComponent })),
  { ssr: false }
)

export default function AdminAnalyticsPage() {
  const [timeRange, setTimeRange] = useState<TimeRange | string>('30d')

  // Parse custom date range if present (format: "startDate|endDate")
  const isCustomRange = typeof timeRange === 'string' && timeRange.includes('|')
  const [startDate, endDate] = isCustomRange 
    ? timeRange.split('|') 
    : [undefined, undefined]

  const { data, isLoading, error } = useAdminAnalytics(timeRange, startDate, endDate)

  return (
    <div className="space-y-6">
      {/* Header with gradient */}
      <AnimatedSection animation="slideUp">
        <div className="relative overflow-hidden bg-gradient-to-r from-web3-500 to-primary-500 rounded-2xl p-8 shadow-card">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-32 -mt-32" />
          <div className="relative">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <div>
                <h1 className="text-3xl font-bold text-white break-words">Analytics Dashboard</h1>
                <p className="text-white/90 break-words">Platform performance metrics and insights</p>
              </div>
            </div>

            {/* Time Range Selector */}
            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4">
              <TimeRangeSelector value={timeRange} onChange={setTimeRange} />
            </div>
          </div>
        </div>
      </AnimatedSection>

      {/* Error State */}
      {error && !data && (
        <AnimatedSection animation="slideUp" delay={0.1}>
          <div className="bg-red-50 border-2 border-red-200 rounded-2xl p-6">
            <h3 className="text-lg font-bold text-red-800 mb-2">Failed to Load Analytics</h3>
            <p className="text-red-700">{error.message || 'An error occurred while loading analytics data'}</p>
          </div>
        </AnimatedSection>
      )}

      {/* Analytics Summary Cards */}
      {data && (
        <AnimatedSection animation="slideUp" delay={0.1}>
          <AnalyticsSummary summary={data.summary} isLoading={isLoading} />
        </AnimatedSection>
      )}

      {/* Charts Grid */}
      <AnimatedSection animation="slideUp" delay={0.2}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Revenue Chart */}
          <div className="bg-white rounded-2xl shadow-card p-8 border border-gray-100">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-primary-600 rounded-xl flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-gray-900">Revenue Over Time</h3>
            </div>
            <RevenueChart data={data?.revenue || []} isLoading={isLoading} />
          </div>

          {/* User Growth Chart */}
          <div className="bg-white rounded-2xl shadow-card p-8 border border-gray-100">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-gradient-to-br from-success-500 to-success-600 rounded-xl flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-gray-900">User Growth</h3>
            </div>
            <UserGrowthChart data={data?.userGrowth || []} isLoading={isLoading} />
          </div>
        </div>
      </AnimatedSection>

      {/* Property Performance Chart */}
      <AnimatedSection animation="slideUp" delay={0.3}>
        <div className="bg-white rounded-2xl shadow-card p-8 border border-gray-100">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            </div>
            <h3 className="text-lg font-bold text-gray-900">Property Performance</h3>
          </div>
          <PropertyPerformanceChart data={data?.propertyPerformance || []} isLoading={isLoading} />
        </div>
      </AnimatedSection>

      {/* Transaction Volume Chart */}
      <AnimatedSection animation="slideUp" delay={0.4}>
        <div className="bg-white rounded-2xl shadow-card p-8 border border-gray-100">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            </div>
            <h3 className="text-lg font-bold text-gray-900">Transaction Volume by Type</h3>
          </div>
          <TransactionVolumeChart data={data?.transactionVolume || []} isLoading={isLoading} />
        </div>
      </AnimatedSection>

      {/* Contract Information */}
      <AnimatedSection animation="slideUp" delay={0.5}>
        <ContractInfoComponent contractInfo={data?.contractInfo} isLoading={isLoading} />
      </AnimatedSection>
    </div>
  )
}
