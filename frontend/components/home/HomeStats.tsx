/**
 * Home Stats Section - Server Component
 * Static stats display
 */

import { AnimatedSection } from '@/components/ui/AnimatedSection'

export function HomeStats() {
  return (
    <AnimatedSection
      animation="slideUp"
      threshold={0.2}
      className="mt-20"
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            label: "Total Assets",
            value: "₹2.5Cr+",
            icon: "🏢",
            gradient: "from-blue-500 to-blue-600",
          },
          {
            label: "Avg. Monthly Yield",
            value: "8.5%",
            icon: "📈",
            gradient: "from-success-500 to-success-600",
          },
          {
            label: "Active Investors",
            value: "500+",
            icon: "👥",
            gradient: "from-web3-500 to-web3-600",
          },
        ].map((stat, idx) => (
          <div
            key={idx}
            className="group relative bg-white rounded-2xl p-6 shadow-card hover:shadow-card-hover transition-all duration-300"
          >
            <div
              className={`absolute top-0 left-0 w-1 h-full bg-gradient-to-b ${stat.gradient} rounded-l-2xl`}
            ></div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-3xl">{stat.icon}</span>
              <div
                className={`px-3 py-1 bg-gradient-to-r ${stat.gradient} rounded-full text-white text-xs font-semibold opacity-0 group-hover:opacity-100 transition-opacity`}
              >
                Live
              </div>
            </div>
            <div className="text-3xl font-bold text-gray-900 mb-1">
              {stat.value}
            </div>
            <div className="text-sm text-gray-600">{stat.label}</div>
          </div>
        ))}
      </div>
    </AnimatedSection>
  )
}


