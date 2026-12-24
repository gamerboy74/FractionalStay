'use client'

import { AnalyticsSummary as SummaryType } from '@/hooks/api/useAdminAnalytics'
import { formatCurrency } from '@/lib/analytics-utils'

interface AnalyticsSummaryProps {
  summary: SummaryType
  isLoading?: boolean
}

export function AnalyticsSummary({ summary, isLoading }: AnalyticsSummaryProps) {
  const cards = [
    {
      label: 'Total Revenue',
      value: formatCurrency(summary.totalRevenue),
      icon: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
      gradient: 'from-green-500 to-green-600',
    },
    {
      label: 'Revenue This Period',
      value: formatCurrency(summary.revenueThisPeriod),
      icon: 'M13 7h8m0 0v8m0-8l-8 8-4-4-6 6',
      gradient: 'from-blue-500 to-blue-600',
    },
    {
      label: 'Platform Fees',
      value: formatCurrency(summary.platformFees),
      icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
      gradient: 'from-purple-500 to-purple-600',
    },
    {
      label: 'Marketplace Fees',
      value: formatCurrency(summary.marketplaceFees || '0'),
      icon: 'M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z',
      gradient: 'from-amber-500 to-amber-600',
    },
    {
      label: 'New Users',
      value: summary.newUsersThisPeriod.toLocaleString(),
      icon: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z',
      gradient: 'from-orange-500 to-orange-600',
    },
    {
      label: 'Active Properties',
      value: summary.activeProperties.toLocaleString(),
      icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4',
      gradient: 'from-indigo-500 to-indigo-600',
    },
    {
      label: 'Total Transactions',
      value: summary.totalTransactions.toLocaleString(),
      icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2',
      gradient: 'from-pink-500 to-pink-600',
    },
  ]

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {cards.map((card, idx) => (
        <div
          key={idx}
          className="group relative bg-white rounded-2xl p-6 shadow-card hover:shadow-card-hover transition-all duration-300 hover:-translate-y-1 border border-gray-100 overflow-hidden"
        >
          <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${card.gradient} opacity-10 rounded-full -mr-16 -mt-16 group-hover:scale-150 transition-transform duration-500`} />
          
          <div className="relative">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-gray-600 uppercase tracking-wide break-words">
                {card.label}
              </h3>
              <div className={`w-12 h-12 bg-gradient-to-br ${card.gradient} rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform shadow-lg flex-shrink-0`}>
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={card.icon} />
                </svg>
              </div>
            </div>
            
            <div className="text-3xl font-bold text-gray-900 break-words">
              {isLoading ? (
                <span className="inline-block animate-pulse">...</span>
              ) : (
                card.value
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

