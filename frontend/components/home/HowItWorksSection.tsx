/**
 * How It Works Section - Server Component
 * Static timeline/process display
 */

import { AnimatedSection } from '@/components/ui/AnimatedSection'

export function HowItWorksSection() {
  return (
    <section className="py-20 bg-white relative overflow-hidden">
      <div
        className="absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            "url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAxMCAwIEwgMCAwIDAgMTAiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2YzZjRmNiIgc3Ryb2tlLXdpZHRoPSIxIi8+PC9wYXR0ZXJuPjwvZGVmcz48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSJ1cmwoI2dyaWQpIi8+PC9zdmc+')",
        }}
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <AnimatedSection
          animation="fadeIn"
          threshold={0.1}
          className="text-center mb-16"
        >
          <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
            How It Works
          </h2>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Simple steps to start your real estate investment journey
          </p>
        </AnimatedSection>

        <div className="relative">
          {/* Connection Line */}
          <div className="hidden lg:block absolute top-1/2 left-0 right-0 h-1 bg-gradient-to-r from-primary-200 via-web3-200 to-primary-200 -translate-y-1/2"></div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-8">
            {[
              {
                num: 1,
                title: "Browse Properties",
                desc: "Explore curated premium properties",
                icon: "🏠",
                color: "primary",
              },
              {
                num: 2,
                title: "Choose Shares",
                desc: "Select investment amount",
                icon: "📊",
                color: "blue",
              },
              {
                num: 3,
                title: "Complete KYC",
                desc: "Quick identity verification",
                icon: "✅",
                color: "web3",
              },
              {
                num: 4,
                title: "Make Payment",
                desc: "Secure USDC transaction",
                icon: "💳",
                color: "success",
              },
              {
                num: 5,
                title: "Earn Income",
                desc: "Receive monthly rewards",
                icon: "💰",
                color: "primary",
              },
            ].map((step) => (
              <div key={step.num} className="relative text-center group">
                <div className="relative inline-flex items-center justify-center w-20 h-20 bg-white rounded-2xl shadow-lg mb-4 text-4xl group-hover:scale-110 group-hover:shadow-xl transition-all duration-300">
                  <div className="absolute inset-0 bg-gradient-to-br from-primary-100 to-web3-100 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity"></div>
                  <span className="relative">{step.icon}</span>
                  <div className="absolute -top-2 -right-2 w-8 h-8 bg-gradient-to-br from-primary-600 to-primary-500 rounded-full flex items-center justify-center text-white text-sm font-bold shadow-lg">
                    {step.num}
                  </div>
                </div>
                <h3 className="font-bold text-lg text-gray-900 mb-2">
                  {step.title}
                </h3>
                <p className="text-sm text-gray-600">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}


