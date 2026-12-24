'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { WalletButton } from '@/components/WalletButton'
import { useAuth } from '@/contexts/AuthContext'
import { 
  Home, 
  Building2, 
  LayoutDashboard, 
  Store, 
  Menu,
  X,
  Sparkles,
  PlusCircle
} from 'lucide-react'
import { useMemo } from 'react'

interface NavigationItem {
  href: string
  label: string
  icon: any
  show?: boolean
}

interface NavigationProps {
  variant?: 'main' | 'dashboard' | 'seller'
}

export function Navigation({ variant = 'main' }: NavigationProps) {
  const { role, isAdmin, isSeller, kycStatus } = useAuth()
  const pathname = usePathname()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const isActive = (path: string) => pathname === path

  const NavLink = ({ 
    href, 
    children, 
    icon: Icon 
  }: { 
    href: string
    children: React.ReactNode
    icon?: any
  }) => (
    <Link
      href={href}
      onClick={() => setMobileMenuOpen(false)}
      className={`
        flex items-center gap-2 px-3 lg:px-4 py-2 rounded-lg font-medium transition-all duration-200 whitespace-nowrap flex-shrink-0
        ${isActive(href)
          ? 'bg-gradient-to-r from-primary-500 to-purple-600 text-white shadow-lg shadow-primary-500/30 scale-105'
          : 'text-gray-600 hover:text-primary-600 hover:bg-gray-50'
        }
      `}
    >
      {Icon && <Icon className="w-4 h-4 flex-shrink-0" />}
      <span className="whitespace-nowrap text-sm lg:text-base">{children}</span>
    </Link>
  )

  // Define navigation items based on variant
  const getNavigationItems = (): NavigationItem[] => {
    if (variant === 'dashboard') {
      return [
        { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, show: true },
        { href: '/marketplace', label: 'Marketplace', icon: Store, show: true },
        { href: '/properties', label: 'My Properties', icon: Building2, show: true },
      ]
    }

    if (variant === 'seller') {
      return [
        { href: '/seller/dashboard', label: 'Dashboard', icon: LayoutDashboard, show: true },
        { href: '/seller/create-property', label: 'Create Property', icon: PlusCircle, show: true },
        { href: '/seller/properties', label: 'My Listings', icon: Building2, show: true },
      ]
    }

    // Main navigation
    const items: NavigationItem[] = [
      { href: '/properties', label: 'Properties', icon: Building2, show: true },
    ]

    // Add authenticated user links
    if (kycStatus === 'APPROVED' && role !== 'NONE') {
      items.push(
        { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, show: true },
        { href: '/marketplace', label: 'Marketplace', icon: Store, show: true },
      )
    }

    // Add seller-specific links
    if (isSeller && kycStatus === 'APPROVED') {
      items.push(
        { href: '/seller/properties', label: 'My Properties', icon: Building2, show: true },
        { href: '/seller/create-property', label: 'List Property', icon: Sparkles, show: true },
      )
    }

    return items
  }

  const navigationItems = useMemo(() => 
    getNavigationItems().filter(item => item.show !== false),
    [variant, role, isSeller, kycStatus]
  )

  return (
    <nav className="bg-white/95 backdrop-blur-xl border-b border-gray-200/80 sticky top-0 z-50 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center gap-3 lg:gap-4 flex-1 min-w-0 overflow-hidden">
            {/* Logo */}
            <Link 
              href="/" 
              className="flex items-center gap-2 text-lg lg:text-xl xl:text-2xl font-bold group transition-transform hover:scale-105 flex-shrink-0"
            >
              <div className="w-6 h-6 lg:w-7 lg:h-7 xl:w-8 xl:h-8 bg-gradient-to-br from-primary-500 to-purple-600 rounded-lg flex items-center justify-center shadow-lg group-hover:shadow-xl transition-shadow">
                <Sparkles className="w-3.5 h-3.5 lg:w-4 lg:h-4 xl:w-5 xl:h-5 text-white" />
              </div>
              <span className="bg-gradient-to-r from-primary-600 to-purple-600 bg-clip-text text-transparent whitespace-nowrap hidden sm:inline">
                FractionalStay
              </span>
            </Link>
            
            {/* Desktop Navigation Links */}
            <div className="hidden md:flex items-center gap-1 lg:gap-1.5 xl:gap-2 flex-nowrap">
              {navigationItems.map((item) => (
                <NavLink key={item.href} href={item.href} icon={item.icon}>
                  {item.label}
                </NavLink>
              ))}
            </div>
          </div>

          {/* Wallet Button & Mobile Menu */}
          <div className="flex items-center gap-4 flex-shrink-0">
            <WalletButton />
            
            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? (
                <X className="w-6 h-6" />
              ) : (
                <Menu className="w-6 h-6" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-gray-200 bg-white animate-fade-in">
          <div className="px-4 py-4 space-y-2">
            {navigationItems.map((item) => (
              <NavLink key={item.href} href={item.href} icon={item.icon}>
                {item.label}
              </NavLink>
            ))}
          </div>
        </div>
      )}
    </nav>
  )
}

