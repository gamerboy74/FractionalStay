"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { PropertyPerformanceDataPoint } from "@/hooks/api/useAdminAnalytics";
import { formatCurrency } from "@/lib/analytics-utils";

interface PropertyPerformanceChartProps {
  data: PropertyPerformanceDataPoint[];
  isLoading?: boolean;
}

export function PropertyPerformanceChart({
  data,
  isLoading,
}: PropertyPerformanceChartProps) {
  if (isLoading) {
    return (
      <div className="h-64 bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl flex items-center justify-center">
        <div className="text-center text-gray-400">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto mb-3"></div>
          <p className="font-medium">Loading property performance data...</p>
        </div>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="h-64 bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl flex items-center justify-center">
        <div className="text-center text-gray-400">
          <svg
            className="w-16 h-16 mx-auto mb-3"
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
          <p className="font-medium">No property performance data available</p>
        </div>
      </div>
    );
  }

  // Truncate property names for display
  const chartData = data.map((item) => ({
    ...item,
    displayName:
      item.propertyName.length > 20
        ? `${item.propertyName.substring(0, 20)}...`
        : item.propertyName,
  }));

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-white p-4 rounded-lg shadow-lg border border-gray-200">
          <p className="font-semibold text-gray-900 mb-2">
            {data.propertyName}
          </p>
          <p className="text-sm text-blue-600">
            Total Invested: {formatCurrency(data.totalInvested)}
          </p>
          <p className="text-sm text-green-600">
            Shares Owned: {data.sharesOwned.toLocaleString()}
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart
        data={chartData}
        margin={{ top: 5, right: 30, left: 20, bottom: 60 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
        <XAxis
          dataKey="displayName"
          angle={-45}
          textAnchor="end"
          height={80}
          stroke="#6b7280"
          style={{ fontSize: "11px" }}
        />
        <YAxis
          tickFormatter={(value) => `$${(value / 1000).toFixed(0)}K`}
          stroke="#6b7280"
          style={{ fontSize: "12px" }}
        />
        <Tooltip content={<CustomTooltip />} />
        <Legend />
        <Bar
          dataKey="totalInvested"
          name="Total Invested"
          fill="#3b82f6"
          radius={[8, 8, 0, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
