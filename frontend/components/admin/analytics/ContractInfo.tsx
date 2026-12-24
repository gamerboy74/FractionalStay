'use client'

import { ContractInfo } from '@/hooks/api/useAdminAnalytics'
import { Copy, ExternalLink } from 'lucide-react'
import { useState } from 'react'

interface ContractInfoProps {
  contractInfo?: ContractInfo
  isLoading?: boolean
}

export function ContractInfoComponent({ contractInfo, isLoading }: ContractInfoProps) {
  const [copiedAddress, setCopiedAddress] = useState<string | null>(null)

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
    setCopiedAddress(label)
    setTimeout(() => setCopiedAddress(null), 2000)
  }

  const formatAddress = (address: string) => {
    if (!address || address === 'Unknown') return address
    return `${address.slice(0, 6)}...${address.slice(-4)}`
  }

  const getExplorerUrl = (address: string) => {
    return `https://sepolia.arbiscan.io/address/${address}`
  }

  if (isLoading || !contractInfo?.contracts) {
    return (
      <div className="bg-white rounded-2xl shadow-card p-8 border border-gray-100">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-gray-200 rounded w-1/3"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          <div className="h-4 bg-gray-200 rounded w-2/3"></div>
        </div>
      </div>
    )
  }

  const { contracts } = contractInfo

  return (
    <div className="bg-white rounded-2xl shadow-card p-8 border border-gray-100">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 bg-gradient-to-br from-web3-500 to-web3-600 rounded-xl flex items-center justify-center">
          <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </div>
        <div>
          <h3 className="text-lg font-bold text-gray-900">Contract Information</h3>
          <p className="text-sm text-gray-600">On-chain contract details and configuration</p>
        </div>
      </div>

      <div className="space-y-6">
        {/* PropertyShare1155 */}
        {contracts.PropertyShare1155 && (
          <div className="border-2 border-gray-200 rounded-xl p-5">
            <h4 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-primary-500"></span>
              PropertyShare1155 (ERC-1155 Token)
            </h4>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Contract Address:</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm text-gray-900">{formatAddress(contracts.PropertyShare1155.address)}</span>
                  <button
                    onClick={() => copyToClipboard(contracts.PropertyShare1155!.address, 'PropertyShare1155')}
                    className="p-1.5 hover:bg-gray-100 rounded transition-colors"
                    title="Copy address"
                  >
                    <Copy className={`w-4 h-4 ${copiedAddress === 'PropertyShare1155' ? 'text-green-600' : 'text-gray-400'}`} />
                  </button>
                  <a
                    href={getExplorerUrl(contracts.PropertyShare1155.address)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 hover:bg-gray-100 rounded transition-colors"
                    title="View on Arbiscan"
                  >
                    <ExternalLink className="w-4 h-4 text-gray-400" />
                  </a>
                </div>
              </div>
              {contracts.PropertyShare1155.owner && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Owner:</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm text-gray-900">{formatAddress(contracts.PropertyShare1155.owner)}</span>
                    <button
                      onClick={() => copyToClipboard(contracts.PropertyShare1155!.owner!, 'PropertyShare1155-owner')}
                      className="p-1.5 hover:bg-gray-100 rounded transition-colors"
                      title="Copy owner address"
                    >
                      <Copy className={`w-4 h-4 ${copiedAddress === 'PropertyShare1155-owner' ? 'text-green-600' : 'text-gray-400'}`} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* RevenueSplitter */}
        {contracts.RevenueSplitter && (
          <div className="border-2 border-gray-200 rounded-xl p-5">
            <h4 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-success-500"></span>
              RevenueSplitter
            </h4>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Contract Address:</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm text-gray-900">{formatAddress(contracts.RevenueSplitter.address)}</span>
                  <button
                    onClick={() => copyToClipboard(contracts.RevenueSplitter!.address, 'RevenueSplitter')}
                    className="p-1.5 hover:bg-gray-100 rounded transition-colors"
                    title="Copy address"
                  >
                    <Copy className={`w-4 h-4 ${copiedAddress === 'RevenueSplitter' ? 'text-green-600' : 'text-gray-400'}`} />
                  </button>
                  <a
                    href={getExplorerUrl(contracts.RevenueSplitter.address)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 hover:bg-gray-100 rounded transition-colors"
                    title="View on Arbiscan"
                  >
                    <ExternalLink className="w-4 h-4 text-gray-400" />
                  </a>
                </div>
              </div>
              {contracts.RevenueSplitter.owner && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Owner:</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm text-gray-900">{formatAddress(contracts.RevenueSplitter.owner)}</span>
                    <button
                      onClick={() => copyToClipboard(contracts.RevenueSplitter!.owner!, 'RevenueSplitter-owner')}
                      className="p-1.5 hover:bg-gray-100 rounded transition-colors"
                      title="Copy owner address"
                    >
                      <Copy className={`w-4 h-4 ${copiedAddress === 'RevenueSplitter-owner' ? 'text-green-600' : 'text-gray-400'}`} />
                    </button>
                  </div>
                </div>
              )}
              {contracts.RevenueSplitter.platformFeeBps !== null && contracts.RevenueSplitter.platformFeeBps !== undefined && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Platform Fee:</span>
                  <span className="font-semibold text-gray-900">
                    {contracts.RevenueSplitter.platformFeePercent}% ({contracts.RevenueSplitter.platformFeeBps} bps)
                  </span>
                </div>
              )}
              {contracts.RevenueSplitter.feeRecipient && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Fee Recipient:</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm text-gray-900">{formatAddress(contracts.RevenueSplitter.feeRecipient)}</span>
                    <button
                      onClick={() => copyToClipboard(contracts.RevenueSplitter!.feeRecipient!, 'RevenueSplitter-feeRecipient')}
                      className="p-1.5 hover:bg-gray-100 rounded transition-colors"
                      title="Copy fee recipient address"
                    >
                      <Copy className={`w-4 h-4 ${copiedAddress === 'RevenueSplitter-feeRecipient' ? 'text-green-600' : 'text-gray-400'}`} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Marketplace */}
        {contracts.Marketplace && (
          <div className="border-2 border-gray-200 rounded-xl p-5">
            <h4 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-purple-500"></span>
              Marketplace
            </h4>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Contract Address:</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm text-gray-900">{formatAddress(contracts.Marketplace.address)}</span>
                  <button
                    onClick={() => copyToClipboard(contracts.Marketplace!.address, 'Marketplace')}
                    className="p-1.5 hover:bg-gray-100 rounded transition-colors"
                    title="Copy address"
                  >
                    <Copy className={`w-4 h-4 ${copiedAddress === 'Marketplace' ? 'text-green-600' : 'text-gray-400'}`} />
                  </button>
                  <a
                    href={getExplorerUrl(contracts.Marketplace.address)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 hover:bg-gray-100 rounded transition-colors"
                    title="View on Arbiscan"
                  >
                    <ExternalLink className="w-4 h-4 text-gray-400" />
                  </a>
                </div>
              </div>
              {contracts.Marketplace.owner && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Owner:</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm text-gray-900">{formatAddress(contracts.Marketplace.owner)}</span>
                    <button
                      onClick={() => copyToClipboard(contracts.Marketplace!.owner!, 'Marketplace-owner')}
                      className="p-1.5 hover:bg-gray-100 rounded transition-colors"
                      title="Copy owner address"
                    >
                      <Copy className={`w-4 h-4 ${copiedAddress === 'Marketplace-owner' ? 'text-green-600' : 'text-gray-400'}`} />
                    </button>
                  </div>
                </div>
              )}
              {contracts.Marketplace.marketplaceFeeBps !== undefined && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Marketplace Fee:</span>
                  <span className="font-semibold text-gray-900">
                    {contracts.Marketplace.marketplaceFeePercent}% ({contracts.Marketplace.marketplaceFeeBps} bps)
                  </span>
                </div>
              )}
              {contracts.Marketplace.feeRecipient && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Fee Recipient:</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm text-gray-900">{formatAddress(contracts.Marketplace.feeRecipient)}</span>
                    <button
                      onClick={() => copyToClipboard(contracts.Marketplace!.feeRecipient!, 'Marketplace-feeRecipient')}
                      className="p-1.5 hover:bg-gray-100 rounded transition-colors"
                      title="Copy fee recipient address"
                    >
                      <Copy className={`w-4 h-4 ${copiedAddress === 'Marketplace-feeRecipient' ? 'text-green-600' : 'text-gray-400'}`} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Other Contracts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {contracts.USDC && (
            <div className="border border-gray-200 rounded-lg p-4">
              <h5 className="font-semibold text-gray-900 mb-2 text-sm">USDC Token</h5>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-gray-600">{formatAddress(contracts.USDC.address)}</span>
                <button
                  onClick={() => copyToClipboard(contracts.USDC!.address, 'USDC')}
                  className="p-1 hover:bg-gray-100 rounded transition-colors"
                  title="Copy address"
                >
                  <Copy className={`w-3 h-3 ${copiedAddress === 'USDC' ? 'text-green-600' : 'text-gray-400'}`} />
                </button>
              </div>
            </div>
          )}
          {contracts.UserRegistry && (
            <div className="border border-gray-200 rounded-lg p-4">
              <h5 className="font-semibold text-gray-900 mb-2 text-sm">UserRegistry</h5>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-gray-600">{formatAddress(contracts.UserRegistry.address)}</span>
                <button
                  onClick={() => copyToClipboard(contracts.UserRegistry!.address, 'UserRegistry')}
                  className="p-1 hover:bg-gray-100 rounded transition-colors"
                  title="Copy address"
                >
                  <Copy className={`w-3 h-3 ${copiedAddress === 'UserRegistry' ? 'text-green-600' : 'text-gray-400'}`} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

