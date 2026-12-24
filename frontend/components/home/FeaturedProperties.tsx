'use client'

/**
 * Featured Properties Section - Client Component
 * Handles data fetching and interactivity
 */

import { useMemo } from 'react'
import Link from 'next/link'
import { PropertyCardV2, PropertyCardSkeleton } from '@/components/PropertyCard.v2'
import { AnimatedSection } from '@/components/ui/AnimatedSection'
import { getPropertyTitleImage } from '@/lib/property-images'
import { useProperties, PropertiesResponse } from '@/hooks/api/useProperties'
import { useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/queryClient'

export function FeaturedProperties() {
  const queryClient = useQueryClient()
  
  const {
    data,
    isLoading: loading,
  } = useProperties({
    status: "ACTIVE",
    pageSize: 6,
  })

  const properties = useMemo(() => {
    if (!data?.pages) return [];
    return data.pages.flatMap((page) => (page as PropertiesResponse).properties || []).slice(0, 6);
  }, [data?.pages])

  const handleRefresh = () => {
    // Invalidate properties query - will automatically trigger refetch
    queryClient.invalidateQueries({ queryKey: queryKeys.properties() })
  }

  return (
    <section className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <AnimatedSection
          animation="fadeIn"
          threshold={0.05}
          className="text-center mb-12"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary-50 rounded-full mb-4">
            <svg
              className="w-4 h-4 text-primary-600"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path d="M10.394 2.08a1 1 0 00-.788 0l-7 3a1 1 0 000 1.84L5.25 8.051a.999.999 0 01.356-.257l4-1.714a1 1 0 11.788 1.838L7.667 9.088l1.94.831a1 1 0 00.787 0l7-3a1 1 0 000-1.838l-7-3zM3.31 9.397L5 10.12v4.102a8.969 8.969 0 00-1.05-.174 1 1 0 01-.89-.89 11.115 11.115 0 01.25-3.762zM9.3 16.573A9.026 9.026 0 007 14.935v-3.957l1.818.78a3 3 0 002.364 0l5.508-2.361a11.026 11.026 0 01.25 3.762 1 1 0 01-.89.89 8.968 8.968 0 00-5.35 2.524 1 1 0 01-1.4 0zM6 18a1 1 0 001-1v-2.065a8.935 8.935 0 00-2-.712V17a1 1 0 001 1z" />
            </svg>
            <span className="text-sm font-semibold text-primary-600">
              Featured Properties
            </span>
          </div>
          <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
            Handpicked Investment Opportunities
          </h2>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Premium properties with high rental potential and verified returns
          </p>
        </AnimatedSection>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <PropertyCardSkeleton key={i} />
            ))}
          </div>
        ) : properties.length === 0 ? (
          <div className="text-center py-20 bg-gray-50 rounded-3xl">
            <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-6 shadow-soft">
              <svg
                className="w-10 h-10 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                />
              </svg>
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-2">
              No Properties Available Yet
            </h3>
            <p className="text-gray-600 mb-8 max-w-md mx-auto">
              We're curating amazing investment opportunities. Check back
              soon!
            </p>
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 px-6 py-3 bg-primary-600 text-white font-semibold rounded-xl hover:bg-primary-700 transition-colors"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                />
              </svg>
              Add Property
            </Link>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
              {properties.map((property) => {
                // Use helper to get title image (checks metadata.titleImage first, then falls back to images[0])
                const imageUrl = getPropertyTitleImage(property as any) || "";

                const sharesSold =
                  property.shares_sold || property.minted_shares || 0;
                const investorCount = property.investor_count || 0;
                const sharesAvailable = property.total_shares - sharesSold;
                const occupancyStatus =
                  sharesAvailable > 0 ? "Available" : "Fully Funded";

                return (
                  <PropertyCardV2
                    key={property.token_id}
                    property={{
                      id: property.token_id.toString(),
                      tokenId: Number(property.token_id),
                      name: property.name,
                      location: property.location,
                      imageUrl: imageUrl,
                      pricePerShare: Number(property.price_per_share),
                      totalShares: property.total_shares,
                      sharesSold: sharesSold,
                      expectedAPY: 8.5,
                      propertyType: property.property_type || "Villa",
                      investorCount: investorCount,
                      occupancyStatus: occupancyStatus,
                    }}
                    variant="grid"
                    showInvestButton={true}
                    onInvest={handleRefresh}
                  />
                );
              })}
            </div>

            {/* View All CTA */}
            <div className="text-center">
              <Link
                href="/properties"
                className="inline-flex items-center gap-2 px-8 py-4 bg-gray-900 text-white font-semibold rounded-xl hover:bg-gray-800 transition-all duration-300 group"
              >
                <span>Explore All Properties</span>
                <svg
                  className="w-5 h-5 group-hover:translate-x-1 transition-transform"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17 8l4 4m0 0l-4 4m4-4H3"
                  />
                </svg>
              </Link>
            </div>
          </>
        )}
      </div>
    </section>
  )
}


