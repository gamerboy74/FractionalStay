'use client'

import { useState, useEffect } from 'react'
import { TimeRange } from '@/lib/analytics-utils'

interface TimeRangeSelectorProps {
  value: TimeRange | string
  onChange: (range: TimeRange | string) => void
}

export function TimeRangeSelector({ value, onChange }: TimeRangeSelectorProps) {
  const [showCustom, setShowCustom] = useState(false)
  const [customStart, setCustomStart] = useState('')
  const [customEnd, setCustomEnd] = useState('')

  // Check if current value is a custom range and initialize dates
  useEffect(() => {
    const isCustomRange = typeof value === 'string' && value.includes('|')
    if (isCustomRange) {
      const [start, end] = value.split('|')
      setCustomStart(start)
      setCustomEnd(end)
      setShowCustom(true)
    }
  }, [value])

  const ranges: Array<{ label: string; value: TimeRange }> = [
    { label: 'Last 7 Days', value: '7d' },
    { label: 'Last 30 Days', value: '30d' },
    { label: 'Last 90 Days', value: '90d' },
    { label: 'Last Year', value: '1y' },
    { label: 'All Time', value: 'all' },
  ]

  const handleCustomSubmit = () => {
    if (customStart && customEnd) {
      const start = new Date(customStart)
      const end = new Date(customEnd)
      if (start > end) {
        alert('Start date must be before end date')
        return
      }
      onChange(`${customStart}|${customEnd}`)
      setShowCustom(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {ranges.map((range) => (
        <button
          key={range.value}
          onClick={() => {
            onChange(range.value)
            setShowCustom(false)
          }}
          className={`px-4 py-2 rounded-lg font-medium transition-all ${
            value === range.value
              ? 'bg-primary-500 text-white shadow-lg'
              : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'
          }`}
        >
          {range.label}
        </button>
      ))}
      
      <button
        onClick={() => setShowCustom(!showCustom)}
        className={`px-4 py-2 rounded-lg font-medium transition-all ${
          showCustom || (value.includes('|'))
            ? 'bg-web3-500 text-white shadow-lg'
            : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'
        }`}
      >
        Custom Range
      </button>

      {showCustom && (
        <div className="flex items-center gap-2 bg-white p-3 rounded-lg border border-gray-200 shadow-md">
          <input
            type="date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            placeholder="Start Date"
          />
          <span className="text-gray-500">to</span>
          <input
            type="date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            placeholder="End Date"
          />
          <button
            onClick={handleCustomSubmit}
            disabled={!customStart || !customEnd}
            className="px-4 py-2 bg-primary-500 text-white rounded-lg hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Apply
          </button>
          <button
            onClick={() => {
              setShowCustom(false)
              setCustomStart('')
              setCustomEnd('')
            }}
            className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  )
}

