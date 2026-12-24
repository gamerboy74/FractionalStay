'use client'

import { useAccount, useDisconnect } from 'wagmi'
import { ConnectButton } from '@rainbow-me/rainbowkit'
import Link from 'next/link'
import { Badge } from '@/components/ui/Badge'
import { MintUSDCButton } from '@/components/MintUSDCButton'
import { formatAddress } from '@/lib/utils'
import { useUserRole } from '@/hooks/useUserRole'
import { 
  LayoutDashboard, 
  Shield, 
  UserPlus, 
  FileCheck, 
  LogOut,
  ChevronDown,
  Copy,
  Check
} from 'lucide-react'
import { useState } from 'react'

export function WalletButton() {
  const { address, isConnected } = useAccount()
  const { disconnect } = useDisconnect()
  const { role, kycStatus, isLoading } = useUserRole()
  const [isOpen, setIsOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  
  if (!isConnected) {
    return <ConnectButton />
  }

  const handleCopyAddress = async () => {
    if (address) {
      await navigator.clipboard.writeText(address)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }
  
  return (
    <div className="flex items-center gap-3">
      {/* Wallet Dropdown */}
      <div className="relative">
        <button 
          onClick={() => setIsOpen(!isOpen)}
          className="btn-secondary flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium transition-all duration-300 hover:shadow-lg hover:scale-105 active:scale-95 bg-gradient-to-r from-orange-50 to-amber-50 border-2 border-orange-200 hover:border-orange-300"
        >
          <div className="relative">
            <div className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse" />
            <div className="absolute inset-0 w-2.5 h-2.5 rounded-full bg-green-400 animate-ping opacity-75" />
          </div>
          <span className="font-mono text-sm font-semibold text-gray-800">{formatAddress(address!)}</span>
          <ChevronDown 
            className={`w-4 h-4 text-gray-600 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} 
          />
        </button>
        
        {/* Dropdown Menu */}
        {isOpen && (
          <>
            {/* Backdrop */}
            <div 
              className="fixed inset-0 z-40" 
              onClick={() => setIsOpen(false)}
            />
            {/* Menu */}
            <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-2xl border border-gray-200/80 backdrop-blur-xl py-2 z-50 animate-fade-in">
              {/* Role Header */}
              <div className="px-4 py-3 border-b border-gray-100">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center">
                      <span className="text-white text-xs font-bold">
                        {role !== 'NONE' ? role.charAt(0) : '?'}
                      </span>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                          {role !== 'NONE' ? role : 'Not Registered'}
                        </div>
                        {/* KYC Status Badge - Inside dropdown */}
      {role !== 'NONE' && role !== 'ADMIN' && (
        <Badge 
          variant={
            kycStatus === 'APPROVED' ? 'success' :
            kycStatus === 'PENDING' ? 'warning' :
            kycStatus === 'REJECTED' ? 'error' : 'default'
          }
          size="sm"
          dot
                            className="transition-all duration-300"
        >
          {kycStatus === 'APPROVED' && 'Verified'}
          {kycStatus === 'PENDING' && 'KYC Pending'}
          {kycStatus === 'REJECTED' && 'KYC Rejected'}
          {kycStatus === 'NONE' && 'Complete KYC'}
        </Badge>
      )}
                        {/* Admin Badge - Inside dropdown */}
      {role === 'ADMIN' && (
                          <Badge 
                            variant="success" 
                            size="sm" 
                            dot
                            className="transition-all duration-300"
                          >
          Admin
        </Badge>
      )}
                      </div>
                      <button
                        onClick={handleCopyAddress}
                        className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-600 transition-colors group"
                      >
                        {copied ? (
                          <>
                            <Check className="w-3 h-3 text-green-500" />
                            <span className="text-green-500">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3 group-hover:scale-110 transition-transform" />
          <span className="font-mono">{formatAddress(address!)}</span>
                          </>
                        )}
        </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Menu Items */}
              <div className="py-1">
                {/* Dashboard Link */}
          {kycStatus === 'APPROVED' && (
            <Link 
              href="/dashboard" 
                    onClick={() => setIsOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gradient-to-r hover:from-blue-50 hover:to-indigo-50 hover:text-blue-700 transition-all duration-200 group"
            >
                    <LayoutDashboard className="w-4 h-4 text-gray-400 group-hover:text-blue-600 transition-colors" />
                    <span>Dashboard</span>
            </Link>
          )}
                
                {/* Admin Panel Link */}
          {role === 'ADMIN' && (
            <Link 
              href="/admin" 
                    onClick={() => setIsOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gradient-to-r hover:from-purple-50 hover:to-pink-50 hover:text-purple-700 transition-all duration-200 group"
            >
                    <Shield className="w-4 h-4 text-gray-400 group-hover:text-purple-600 transition-colors" />
                    <span>Admin Panel</span>
            </Link>
          )}
                
                {/* Register Link */}
          {role === 'NONE' && (
            <Link 
              href="/register" 
                    onClick={() => setIsOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gradient-to-r hover:from-green-50 hover:to-emerald-50 hover:text-green-700 transition-all duration-200 group"
            >
                    <UserPlus className="w-4 h-4 text-gray-400 group-hover:text-green-600 transition-colors" />
                    <span>Register Account</span>
            </Link>
          )}
                
                {/* KYC Link */}
          {kycStatus === 'NONE' && role !== 'NONE' && role !== 'ADMIN' && (
            <Link 
              href="/kyc" 
                    onClick={() => setIsOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gradient-to-r hover:from-amber-50 hover:to-orange-50 hover:text-amber-700 transition-all duration-200 group"
            >
                    <FileCheck className="w-4 h-4 text-gray-400 group-hover:text-amber-600 transition-colors" />
                    <span>Complete KYC</span>
            </Link>
          )}
              </div>

              {/* Mint Test USDC Section */}
              <div className="px-4 py-3 border-t border-gray-100">
            <MintUSDCButton variant="compact" className="w-full" />
          </div>

              {/* Disconnect Button */}
              <div className="px-4 py-2 border-t border-gray-100">
          <button 
                  onClick={() => {
                    disconnect()
                    setIsOpen(false)
                  }}
                  className="flex items-center gap-3 w-full px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-gradient-to-r hover:from-red-50 hover:to-rose-50 rounded-lg transition-all duration-200 group"
          >
                  <LogOut className="w-4 h-4 group-hover:rotate-12 transition-transform" />
                  <span>Disconnect</span>
          </button>
        </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}





