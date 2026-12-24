'use client'

import { Activity } from '@/hooks/api/useAdminStats'
import { useRouter } from 'next/navigation'
import { 
  UserPlus, 
  Home, 
  FileCheck, 
  FileX, 
  Clock, 
  DollarSign, 
  ShoppingCart, 
  Coins, 
  ArrowRightLeft,
  Gift,
  CheckCircle,
  XCircle,
  AlertCircle
} from 'lucide-react'

interface RecentActivityProps {
  activities: Activity[]
  isLoading?: boolean
}

const getActivityIcon = (activity: Activity) => {
  const iconClass = "w-5 h-5"
  
  switch (activity.type) {
    case 'USER_REGISTRATION':
      return <UserPlus className={iconClass} />
    case 'PROPERTY_CREATED':
      return <Home className={iconClass} />
    case 'KYC_SUBMITTED':
      return <Clock className={iconClass} />
    case 'KYC_APPROVED':
      return <FileCheck className={iconClass} />
    case 'KYC_REJECTED':
      return <FileX className={iconClass} />
    case 'TRANSACTION':
      const txType = activity.metadata?.transactionType
      if (txType === 'PURCHASE') return <DollarSign className={iconClass} />
      if (txType === 'CLAIM') return <Gift className={iconClass} />
      if (txType === 'RENT_DEPOSIT') return <Coins className={iconClass} />
      if (txType === 'MINT') return <Coins className={iconClass} />
      if (txType === 'TRANSFER') return <ArrowRightLeft className={iconClass} />
      return <DollarSign className={iconClass} />
    case 'MARKETPLACE_LISTING':
      return <ShoppingCart className={iconClass} />
    case 'RENT_DEPOSIT':
      return <Coins className={iconClass} />
    case 'PROPERTY_STATUS_CHANGE':
      const status = activity.metadata?.status
      if (status === 'ACTIVE') return <CheckCircle className={iconClass} />
      if (status === 'DELISTED') return <XCircle className={iconClass} />
      return <AlertCircle className={iconClass} />
    default:
      return <AlertCircle className={iconClass} />
  }
}

const getActivityColor = (activity: Activity) => {
  switch (activity.type) {
    case 'USER_REGISTRATION':
      return 'bg-blue-100 text-blue-600 border-blue-200'
    case 'PROPERTY_CREATED':
      return 'bg-green-100 text-green-600 border-green-200'
    case 'KYC_SUBMITTED':
      return 'bg-yellow-100 text-yellow-600 border-yellow-200'
    case 'KYC_APPROVED':
      return 'bg-green-100 text-green-600 border-green-200'
    case 'KYC_REJECTED':
      return 'bg-red-100 text-red-600 border-red-200'
    case 'TRANSACTION':
      const txType = activity.metadata?.transactionType
      if (txType === 'PURCHASE') return 'bg-purple-100 text-purple-600 border-purple-200'
      if (txType === 'CLAIM') return 'bg-pink-100 text-pink-600 border-pink-200'
      if (txType === 'RENT_DEPOSIT') return 'bg-emerald-100 text-emerald-600 border-emerald-200'
      return 'bg-gray-100 text-gray-600 border-gray-200'
    case 'MARKETPLACE_LISTING':
      return 'bg-indigo-100 text-indigo-600 border-indigo-200'
    case 'RENT_DEPOSIT':
      return 'bg-emerald-100 text-emerald-600 border-emerald-200'
    case 'PROPERTY_STATUS_CHANGE':
      const status = activity.metadata?.status
      if (status === 'ACTIVE') return 'bg-green-100 text-green-600 border-green-200'
      if (status === 'DELISTED') return 'bg-red-100 text-red-600 border-red-200'
      return 'bg-gray-100 text-gray-600 border-gray-200'
    default:
      return 'bg-gray-100 text-gray-600 border-gray-200'
  }
}

const formatTimeAgo = (timestamp: string | null | undefined): string => {
  if (!timestamp) return 'Unknown time'
  
  try {
    const now = new Date()
    const time = new Date(timestamp)
    
    if (isNaN(time.getTime())) return 'Invalid date'
    
    const diffInSeconds = Math.floor((now.getTime() - time.getTime()) / 1000)
    
    if (diffInSeconds < 0) return 'in the future' // Handle edge case
    if (diffInSeconds < 60) return 'just now'
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} minute${Math.floor(diffInSeconds / 60) !== 1 ? 's' : ''} ago`
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} hour${Math.floor(diffInSeconds / 3600) !== 1 ? 's' : ''} ago`
    if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)} day${Math.floor(diffInSeconds / 86400) !== 1 ? 's' : ''} ago`
    if (diffInSeconds < 2592000) return `${Math.floor(diffInSeconds / 604800)} week${Math.floor(diffInSeconds / 604800) !== 1 ? 's' : ''} ago`
    if (diffInSeconds < 31536000) return `${Math.floor(diffInSeconds / 2592000)} month${Math.floor(diffInSeconds / 2592000) !== 1 ? 's' : ''} ago`
    return `${Math.floor(diffInSeconds / 31536000)} year${Math.floor(diffInSeconds / 31536000) !== 1 ? 's' : ''} ago`
  } catch (error) {
    return 'Invalid date'
  }
}

export function RecentActivity({ activities, isLoading }: RecentActivityProps) {
  const router = useRouter()

  const handleActivityClick = (activity: Activity) => {
    if (activity.link) {
      router.push(activity.link)
    }
  }

  if (isLoading) {
    return (
      <div className="bg-white rounded-2xl shadow-card border border-gray-100">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-bold text-gray-900">Recent Activity</h3>
        </div>
        <div className="p-6">
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center gap-4 animate-pulse">
                <div className="w-10 h-10 bg-gray-200 rounded-lg"></div>
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-1/3"></div>
                  <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                </div>
                <div className="h-3 bg-gray-200 rounded w-20"></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (!activities || activities.length === 0) {
    return (
      <div className="bg-white rounded-2xl shadow-card border border-gray-100">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-bold text-gray-900">Recent Activity</h3>
        </div>
        <div className="p-6">
          <div className="text-center py-12 text-gray-500">
            <AlertCircle className="w-12 h-12 mx-auto mb-4 text-gray-400" />
            <p className="font-medium">No recent activity</p>
            <p className="text-sm mt-2">Activity will appear here as users interact with the platform</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-2xl shadow-card border border-gray-100">
      <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
        <h3 className="text-lg font-bold text-gray-900">Recent Activity</h3>
        <span className="text-sm text-gray-500">{activities.length} activities</span>
      </div>
      <div className="p-6">
        <div className="space-y-3 max-h-[600px] overflow-y-auto">
          {activities.map((activity, index) => {
            if (!activity || !activity.timestamp) return null;
            
            const timeAgo = formatTimeAgo(activity.timestamp)
            const isClickable = !!activity.link
            
            let formattedDate = 'Invalid date';
            try {
              const date = new Date(activity.timestamp);
              if (!isNaN(date.getTime())) {
                formattedDate = date.toLocaleString();
              }
            } catch {
              // Keep default 'Invalid date'
            }
            
            return (
              <div
                key={`${activity.type}-${activity.timestamp}-${index}`}
                onClick={() => isClickable && handleActivityClick(activity)}
                className={`
                  flex items-start gap-4 p-4 rounded-xl border-2 transition-all
                  ${isClickable ? 'cursor-pointer hover:shadow-md hover:-translate-y-0.5' : ''}
                  ${getActivityColor(activity)}
                `}
              >
                <div className={`
                  flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center border-2
                  ${getActivityColor(activity)}
                `}>
                  {getActivityIcon(activity)}
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h4 className="font-semibold text-gray-900 break-words">{activity.title || 'Unknown Activity'}</h4>
                    {isClickable && (
                      <ArrowRightLeft className="w-4 h-4 text-gray-400 flex-shrink-0 mt-0.5" />
                    )}
                  </div>
                  <p className="text-sm text-gray-700 break-words mb-2">{activity.description || 'No description'}</p>
                  
                  {/* Additional metadata for certain activity types */}
                  {activity.type === 'TRANSACTION' && activity.metadata?.fromWallet && typeof activity.metadata.fromWallet === 'string' && activity.metadata.fromWallet.length >= 10 && (
                    <p className="text-xs text-gray-600 font-mono">
                      From: {activity.metadata.fromWallet.slice(0, 6)}...{activity.metadata.fromWallet.slice(-4)}
                    </p>
                  )}
                  
                  {activity.type === 'MARKETPLACE_LISTING' && activity.metadata?.sellerWallet && typeof activity.metadata.sellerWallet === 'string' && activity.metadata.sellerWallet.length >= 10 && (
                    <p className="text-xs text-gray-600 font-mono">
                      Seller: {activity.metadata.sellerWallet.slice(0, 6)}...{activity.metadata.sellerWallet.slice(-4)}
                    </p>
                  )}
                  
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-xs text-gray-500">{timeAgo}</span>
                    <span className="text-xs text-gray-400">•</span>
                    <span className="text-xs text-gray-500">{formattedDate}</span>
                  </div>
                </div>
              </div>
            )
          }).filter(Boolean)}
        </div>
      </div>
    </div>
  )
}

