"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import { useAccount } from "wagmi";
import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { getPropertyTitleImage } from "@/lib/property-images";
import { preloadPropertyImages } from "@/lib/image-preloader";
import { logger } from "@/lib/logger";
import { useSellerProperties } from "@/hooks/api/useSellerProperties";
import { useQueryClient } from "@tanstack/react-query";

interface Property {
  id: string;
  token_id: number;
  seller_wallet: string;
  name: string;
  location: string;
  address: string;
  city: string;
  state: string;
  zipcode: string;
  description: string;
  images: string[];
  property_type: string;
  total_shares: number;
  price_per_share: string;
  metadata_uri: string;
  status: "DRAFT" | "ACTIVE" | "SOLD" | "DELISTED";
  listing_date: string;
  created_at: string;
  updated_at: string;
  amenities?: string[];
}

export function SellerPropertiesContent() {
  const { address } = useAccount();
  const queryClient = useQueryClient();
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Use React Query hook for seller properties with infinite scrolling
  const {
    data,
    isLoading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useSellerProperties(address);

  // Flatten all pages into a single array of properties
  const properties = useMemo(() => {
    if (!data?.pages) return [];
    return data.pages.flatMap((page) => page.properties || []);
  }, [data?.pages]);

  // Preload images for visible properties and next page
  useEffect(() => {
    if (properties.length > 0) {
      // Preload images for current page + next page (if available)
      const propertiesToPreload = hasNextPage
        ? properties.slice(0, properties.length + 18) // Current + next page
        : properties;

      preloadPropertyImages(propertiesToPreload, {
        timeout: 5000,
        onProgress: (loaded, total) => {
          if (loaded === total) {
            logger.debug('All property images preloaded', { loaded, total });
          }
        },
      }).catch((error) => {
        logger.debug('Image preload error', { error });
      });
    }
  }, [properties, hasNextPage]);

  // Prefetch next page when user scrolls to 80% of current content
  useEffect(() => {
    if (!hasNextPage || isFetchingNextPage || !address) return;

    const handleScroll = () => {
      const scrollHeight = document.documentElement.scrollHeight;
      const scrollTop = document.documentElement.scrollTop;
      const clientHeight = document.documentElement.clientHeight;
      const scrollPercentage = (scrollTop + clientHeight) / scrollHeight;

      // Prefetch when user scrolls to 80% of the page
      if (scrollPercentage >= 0.8) {
        const currentPage = data?.pages.length || 0;
        const limit = 18;
        const offset = currentPage * limit;

        queryClient.prefetchQuery({
          queryKey: ['seller', 'properties', address],
          queryFn: async () => {
            const response = await fetch(
              `/api/properties/list?owner=${address}&limit=${limit}&offset=${offset}`,
              {
                cache: 'no-store',
                headers: {
                  'Cache-Control': 'no-cache',
                },
              }
            );

            if (!response.ok) {
              throw new Error('Failed to prefetch properties');
            }

            return response.json();
          },
        });
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [hasNextPage, isFetchingNextPage, address, data?.pages.length, queryClient]);

  // Prefetch next page when user scrolls to 80% of current content
  useEffect(() => {
    if (!hasNextPage || isFetchingNextPage) return;

    const handleScroll = () => {
      const scrollHeight = document.documentElement.scrollHeight;
      const scrollTop = document.documentElement.scrollTop;
      const clientHeight = document.documentElement.clientHeight;
      const scrollPercentage = (scrollTop + clientHeight) / scrollHeight;

      // Prefetch when user scrolls to 80% of the page
      if (scrollPercentage >= 0.8) {
        queryClient.prefetchQuery({
          queryKey: ['seller', 'properties', address || ''],
          queryFn: async () => {
            const currentPage = data?.pages.length || 0;
            const limit = 18;
            const offset = currentPage * limit;

            const response = await fetch(
              `/api/properties/list?owner=${address}&limit=${limit}&offset=${offset}`,
              {
                cache: 'no-store',
                headers: {
                  'Cache-Control': 'no-cache',
                },
              }
            );

            if (!response.ok) {
              throw new Error('Failed to prefetch properties');
            }

            return response.json();
          },
        });
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [hasNextPage, isFetchingNextPage, address, data?.pages.length, queryClient]);

  // Apply filters with useMemo
  const filteredProperties = useMemo(() => {
    let filtered = [...properties];

    if (filterStatus === "ACTIVE") {
      filtered = filtered.filter((p) => p.status === "ACTIVE");
    } else if (filterStatus === "INACTIVE") {
      filtered = filtered.filter(
        (p) => p.status === "DRAFT" || p.status === "DELISTED"
      );
    }

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(query) ||
          p.location.toLowerCase().includes(query) ||
          p.city.toLowerCase().includes(query) ||
          p.description.toLowerCase().includes(query)
      );
    }

    return filtered;
  }, [filterStatus, searchQuery, properties]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-200 border-t-primary-500 mx-auto mb-4"></div>
          <p className="text-lg font-semibold text-gray-700">
            Loading your properties...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-primary-50/30 py-8 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Enhanced Header */}
        <div className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <div className="flex items-center gap-4 mb-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-500 to-web3-500 flex items-center justify-center shadow-xl">
                <span className="text-3xl">🏢</span>
              </div>
              <div>
                <h1 className="text-5xl font-extrabold mb-2 bg-gradient-to-r from-primary-600 via-primary-500 to-web3-500 bg-clip-text text-transparent">
                  My Properties
                </h1>
                <p className="text-lg text-gray-600">
                  Manage your real estate listings
                </p>
              </div>
            </div>
          </div>
          <Link
            href="/seller/create-property"
            className="group inline-flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-primary-500 to-web3-500 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300"
          >
            <span className="text-2xl group-hover:rotate-90 transition-transform duration-300">
              +
            </span>
            <span>Create Property</span>
          </Link>
        </div>

        {/* Enhanced Stats Summary */}
        {properties.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <div className="group relative bg-white rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 p-6 border border-gray-100 overflow-hidden hover:-translate-y-1">
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-blue-100 to-indigo-100 rounded-full blur-2xl opacity-50 group-hover:opacity-100 transition-opacity"></div>
              <div className="relative">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg">
                    <span className="text-2xl">📊</span>
                  </div>
                </div>
                <div className="text-sm font-semibold text-gray-600 uppercase tracking-wider mb-1">
                  Total Properties
                </div>
                <div className="text-4xl font-extrabold text-gray-900">
                  {properties.length}
                </div>
              </div>
            </div>

            <div className="group relative bg-white rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 p-6 border border-gray-100 overflow-hidden hover:-translate-y-1">
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-green-100 to-emerald-100 rounded-full blur-2xl opacity-50 group-hover:opacity-100 transition-opacity"></div>
              <div className="relative">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center shadow-lg">
                    <span className="text-2xl">✅</span>
                  </div>
                </div>
                <div className="text-sm font-semibold text-gray-600 uppercase tracking-wider mb-1">
                  Active
                </div>
                <div className="text-4xl font-extrabold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
                  {properties.filter((p) => p.status === "ACTIVE").length}
                </div>
              </div>
            </div>

            <div className="group relative bg-white rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 p-6 border border-gray-100 overflow-hidden hover:-translate-y-1">
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-gray-100 to-slate-100 rounded-full blur-2xl opacity-50 group-hover:opacity-100 transition-opacity"></div>
              <div className="relative">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-gray-400 to-slate-500 flex items-center justify-center shadow-lg">
                    <span className="text-2xl">📝</span>
                  </div>
                </div>
                <div className="text-sm font-semibold text-gray-600 uppercase tracking-wider mb-1">
                  Draft/Inactive
                </div>
                <div className="text-4xl font-extrabold text-gray-700">
                  {
                    properties.filter(
                      (p) => p.status === "DRAFT" || p.status === "DELISTED"
                    ).length
                  }
                </div>
              </div>
            </div>

            <div className="group relative bg-white rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 p-6 border border-gray-100 overflow-hidden hover:-translate-y-1">
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-purple-100 to-pink-100 rounded-full blur-2xl opacity-50 group-hover:opacity-100 transition-opacity"></div>
              <div className="relative">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center shadow-lg">
                    <span className="text-2xl">🔢</span>
                  </div>
                </div>
                <div className="text-sm font-semibold text-gray-600 uppercase tracking-wider mb-1">
                  Total Shares
                </div>
                <div className="text-4xl font-extrabold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                  {properties
                    .reduce((sum, p) => sum + p.total_shares, 0)
                    .toLocaleString()}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Enhanced Filters */}
        {properties.length > 0 && (
          <div className="bg-white rounded-2xl shadow-xl p-6 mb-8 border border-gray-100">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <span className="text-lg">🔍</span>
                  Search Properties
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by name, location, or description..."
                    className="w-full px-4 py-3 pl-12 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all duration-300"
                  />
                  <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400">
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
                        d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                      />
                    </svg>
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <span className="text-lg">🎯</span>
                  Filter by Status
                </label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all duration-300 bg-white font-medium"
                >
                  <option value="ALL">All Properties</option>
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Enhanced Properties Grid */}
        {filteredProperties.length === 0 ? (
          properties.length === 0 ? (
            <div className="bg-white rounded-3xl shadow-xl p-16 text-center border border-gray-100">
              <div className="inline-flex items-center justify-center w-24 h-24 rounded-3xl bg-gradient-to-br from-primary-100 to-web3-100 mb-6">
                <span className="text-5xl">🏢</span>
              </div>
              <h3 className="text-3xl font-bold text-gray-900 mb-3">
                No Properties Yet
              </h3>
              <p className="text-gray-600 mb-8 max-w-md mx-auto">
                You haven't created any properties yet. Get started by creating
                your first property listing.
              </p>
              <Link
                href="/seller/create-property"
                className="inline-flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-primary-500 to-web3-500 text-white rounded-xl font-bold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300"
              >
                <span className="text-xl">+</span>
                <span>Create Your First Property</span>
              </Link>
            </div>
          ) : (
            <div className="bg-white rounded-2xl shadow-lg p-12 text-center border border-gray-100">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gray-100 mb-4">
                <span className="text-3xl">🔍</span>
              </div>
              <p className="text-lg font-semibold text-gray-700">
                No properties match your search criteria
              </p>
              <p className="text-sm text-gray-500 mt-2">
                Try adjusting your filters
              </p>
            </div>
          )
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredProperties.map((property, index) => (
                <div
                  key={property.id || property.token_id || `property-${index}`}
                  className="group bg-white rounded-2xl shadow-lg overflow-hidden hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-2 border border-gray-100"
                >
                  {/* Enhanced Image Section */}
                  <div className="h-56 bg-gradient-to-br from-gray-100 to-gray-200 relative overflow-hidden">
                    {(() => {
                      // Use helper to get title image (checks metadata.titleImage first, then falls back to images[0])
                      const titleImage = getPropertyTitleImage(property as any);
                      
                      return titleImage ? (
                        <img
                          src={titleImage}
                          alt={property.name}
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-400 bg-gradient-to-br from-gray-50 to-gray-100">
                          <svg
                            className="w-20 h-20"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={1.5}
                              d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
                            />
                          </svg>
                        </div>
                      );
                    })()}
                    {/* Gradient Overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>

                    {/* Status Badge */}
                    <div className="absolute top-3 right-3 z-10">
                      <span
                        className={`px-3 py-1.5 text-xs font-bold rounded-xl shadow-lg backdrop-blur-sm ${
                          property.status === "ACTIVE"
                            ? "bg-green-500/90 text-white"
                            : property.status === "SOLD"
                            ? "bg-blue-500/90 text-white"
                            : "bg-gray-500/90 text-white"
                        }`}
                      >
                        {property.status}
                      </span>
                    </div>

                    {/* Property Type Badge */}
                    {property.property_type && (
                      <div className="absolute top-3 left-3 z-10">
                        <span className="px-3 py-1.5 text-xs font-bold rounded-xl bg-white/95 backdrop-blur-sm text-gray-900 shadow-lg">
                          {property.property_type}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Enhanced Content */}
                  <div className="p-6">
                    <h3 className="text-xl font-bold mb-2 text-gray-900 line-clamp-1 group-hover:text-primary-600 transition-colors">
                      {property.name}
                    </h3>
                    <p className="text-sm text-gray-600 mb-3 flex items-center gap-1.5">
                      <span>📍</span>
                      <span className="line-clamp-1">{property.location}</span>
                    </p>
                    <p className="text-sm text-gray-500 mb-5 line-clamp-2 leading-relaxed">
                      {property.description}
                    </p>

                    {/* Enhanced Stats Grid */}
                    <div className="grid grid-cols-2 gap-3 mb-5">
                      <div className="p-3 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl border border-blue-100">
                        <div className="text-xs font-semibold text-blue-600 uppercase tracking-wider mb-1">
                          Price/Share
                        </div>
                        <div className="text-lg font-bold text-blue-700">
                          ₹
                          {parseFloat(
                            property.price_per_share
                          ).toLocaleString()}
                        </div>
                      </div>
                      <div className="p-3 bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl border border-purple-100">
                        <div className="text-xs font-semibold text-purple-600 uppercase tracking-wider mb-1">
                          Total Shares
                        </div>
                        <div className="text-lg font-bold text-purple-700">
                          {property.total_shares.toLocaleString()}
                        </div>
                      </div>
                      <div className="p-3 bg-gradient-to-br from-emerald-50 to-teal-50 rounded-xl border border-emerald-100">
                        <div className="text-xs font-semibold text-emerald-600 uppercase tracking-wider mb-1">
                          Location
                        </div>
                        <div className="text-sm font-bold text-emerald-700 line-clamp-1">
                          {property.city}, {property.state}
                        </div>
                      </div>
                      <div className="p-3 bg-gradient-to-br from-amber-50 to-orange-50 rounded-xl border border-amber-100">
                        <div className="text-xs font-semibold text-amber-600 uppercase tracking-wider mb-1">
                          Token ID
                        </div>
                        <div className="text-lg font-bold text-amber-700">
                          #{property.token_id}
                        </div>
                      </div>
                    </div>

                    {/* Enhanced Actions */}
                    <div className="flex gap-3">
                      <Link
                        href={`/property/${property.token_id}`}
                        className="flex-1 px-4 py-3 text-center border-2 border-primary-500 text-primary-600 rounded-xl font-semibold hover:bg-primary-50 hover:border-primary-600 transition-all duration-300 transform hover:scale-105"
                      >
                        View Details
                      </Link>
                      {property.status === "DRAFT" && (
                        <Link
                          href={`/seller/edit-property/${property.id}`}
                          className="px-4 py-3 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 transition-all duration-300 transform hover:scale-105 font-semibold"
                          title="Edit Property"
                        >
                          ✏️
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-8 text-center space-y-4">
              <div className="inline-flex items-center gap-2 px-6 py-3 bg-white rounded-xl shadow-md border border-gray-200">
                <span className="text-sm font-semibold text-gray-700">
                  Showing{" "}
                  <span className="text-primary-600 font-bold">
                    {filteredProperties.length}
                  </span>{" "}
                  of{" "}
                  <span className="text-primary-600 font-bold">
                    {data?.pages[0]?.total || properties.length}
                  </span>{" "}
                  properties
                </span>
              </div>

              {/* Load More Button */}
              {hasNextPage && (
                <div>
                  <button
                    onClick={() => fetchNextPage()}
                    disabled={isFetchingNextPage}
                    className="px-8 py-3 bg-gradient-to-r from-primary-500 to-web3-500 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none flex items-center gap-2 mx-auto"
                  >
                    {isFetchingNextPage ? (
                      <>
                        <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                        <span>Loading more...</span>
                      </>
                    ) : (
                      <>
                        <span>Load More Properties</span>
                        <span className="text-xl">↓</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
