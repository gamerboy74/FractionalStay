/**
 * Analytics Utilities
 * Helper functions for analytics data processing and date range calculations
 */

export type TimeRange = '7d' | '30d' | '90d' | '1y' | 'all'

export interface DateRange {
  startDate: Date
  endDate: Date
}

/**
 * Calculate date range based on time range string
 */
export function calculateDateRange(timeRange: TimeRange | string): DateRange {
  const endDate = new Date()
  endDate.setHours(23, 59, 59, 999) // End of today
  
  let startDate = new Date()
  
  switch (timeRange) {
    case '7d':
      startDate.setDate(endDate.getDate() - 7)
      break
    case '30d':
      startDate.setDate(endDate.getDate() - 30)
      break
    case '90d':
      startDate.setDate(endDate.getDate() - 90)
      break
    case '1y':
      startDate.setFullYear(endDate.getFullYear() - 1)
      break
    case 'all':
      // Set to a very early date (e.g., 2020-01-01)
      startDate = new Date('2020-01-01T00:00:00.000Z')
      break
    default:
      // If it's a custom date range, parse it
      if (timeRange.includes('|')) {
        const [start, end] = timeRange.split('|')
        return {
          startDate: new Date(start),
          endDate: new Date(end)
        }
      }
      // Default to 30 days
      startDate.setDate(endDate.getDate() - 30)
  }
  
  startDate.setHours(0, 0, 0, 0) // Start of day
  
  return { startDate, endDate }
}

/**
 * Format number for display (currency)
 */
export function formatCurrency(value: number | string): string {
  const num = typeof value === 'string' ? parseFloat(value) : value
  if (isNaN(num)) return '$0.00'
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num)
}

/**
 * Format number for display (compact)
 */
export function formatCompactNumber(value: number | string): string {
  const num = typeof value === 'string' ? parseFloat(value) : value
  if (isNaN(num)) return '0'
  
  if (num >= 1000000) {
    return `${(num / 1000000).toFixed(1)}M`
  }
  if (num >= 1000) {
    return `${(num / 1000).toFixed(1)}K`
  }
  return num.toFixed(0)
}

/**
 * Group data by date for chart rendering
 */
export function groupByDate<T extends { date: string | Date }>(
  data: T[],
  dateField: keyof T = 'date' as keyof T
): Record<string, T[]> {
  const grouped: Record<string, T[]> = {}
  
  data.forEach((item) => {
    const dateValue = item[dateField]
    const date = typeof dateValue === 'string' ? new Date(dateValue) : (dateValue instanceof Date ? dateValue : new Date(dateValue as any))
    const dateKey = date instanceof Date ? date.toISOString().split('T')[0] : new Date(date).toISOString().split('T')[0] // YYYY-MM-DD
    
    if (!grouped[dateKey]) {
      grouped[dateKey] = []
    }
    grouped[dateKey].push(item)
  })
  
  return grouped
}

/**
 * Fill missing dates in a date range
 */
export function fillMissingDates(
  data: Record<string, any>,
  startDate: Date,
  endDate: Date
): Array<{ date: string; value: number }> {
  const result: Array<{ date: string; value: number }> = []
  const current = new Date(startDate)
  
  while (current <= endDate) {
    const dateKey = current.toISOString().split('T')[0]
    result.push({
      date: dateKey,
      value: data[dateKey]?.value || 0,
    })
    current.setDate(current.getDate() + 1)
  }
  
  return result
}

/**
 * Calculate percentage change
 */
export function calculatePercentageChange(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0
  return ((current - previous) / previous) * 100
}

