import { ethers } from 'ethers'
import * as dotenv from 'dotenv'
import logger from './logger'

dotenv.config()

// Contract ABIs (minimal for USDC and RevenueSplitter)
const USDC_ABI = [
  'function balanceOf(address account) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function transfer(address to, uint256 amount) returns (bool)',
  'function transferFrom(address from, address to, uint256 amount) returns (bool)',
  'function allowance(address owner, address spender) view returns (uint256)',
]

const REVENUE_SPLITTER_ABI = [
  'function depositRentByManager(uint256 tokenId, uint256 netAmount, uint256 grossRent, uint256 miscellaneousFee)',
  'function totalDeposited(uint256 tokenId) view returns (uint256)',
  'function getPendingDistribution(uint256 tokenId) view returns (uint256)',
]

interface Config {
  rpcUrl: string
  privateKey: string
  usdcAddress: string
  revenueSplitterAddress: string
  intervalSeconds?: number
  maxGasPriceGwei?: number
  maxPriorityFeeGwei?: number
  batchSize?: number
  healthCheckInterval?: number
}

interface PendingTransaction {
  tokenId: number
  netAmount: number
  grossRent: number
  miscellaneousFee: number
  retries: number
  timestamp: number
}

interface HealthStatus {
  isHealthy: boolean
  walletBalance: string
  usdcBalance: string
  nonce: number
  pendingTransactions: number
  lastError?: string
  lastCheck: number
}

/**
 * Optimized Rent Relayer with batching, gas optimization, and nonce management
 */
class RentRelayerOptimized {
  private provider: ethers.Provider
  private wallet: ethers.Wallet
  private usdc: ethers.Contract
  private revenueSplitter: ethers.Contract
  private intervalSeconds: number
  private intervalId?: NodeJS.Timeout
  private healthCheckInterval?: NodeJS.Timeout
  
  // Transaction batching
  private pendingTransactions: PendingTransaction[] = []
  private batchSize: number
  private batchTimer?: NodeJS.Timeout
  private readonly BATCH_FLUSH_INTERVAL = 5000 // 5 seconds
  
  // Gas optimization
  private maxGasPriceGwei: number
  private maxPriorityFeeGwei: number
  
  // Nonce management
  private currentNonce: number | null = null
  private nonceLock: boolean = false
  
  // Health check
  private healthStatus: HealthStatus
  private healthCheckIntervalMs: number

  constructor(config: Config) {
    this.provider = new ethers.JsonRpcProvider(config.rpcUrl)
    this.wallet = new ethers.Wallet(config.privateKey, this.provider)
    
    // Validate and checksum addresses
    try {
      const usdcAddress = ethers.getAddress(config.usdcAddress)
      const revenueSplitterAddress = ethers.getAddress(config.revenueSplitterAddress)
      
      this.usdc = new ethers.Contract(usdcAddress, USDC_ABI, this.wallet)
      this.revenueSplitter = new ethers.Contract(
        revenueSplitterAddress,
        REVENUE_SPLITTER_ABI,
        this.wallet
      )
      
      logger.info('Optimized relayer initialized', {
        walletAddress: this.wallet.address,
        usdcAddress,
        revenueSplitterAddress,
      })
    } catch (error) {
      logger.error('Invalid contract addresses', error, {
        usdcAddress: config.usdcAddress,
        revenueSplitterAddress: config.revenueSplitterAddress,
      })
      throw error
    }
    
    this.intervalSeconds = config.intervalSeconds || 0
    this.batchSize = config.batchSize || 5
    this.maxGasPriceGwei = config.maxGasPriceGwei || 0.1 // Default 0.1 gwei for Arbitrum
    this.maxPriorityFeeGwei = config.maxPriorityFeeGwei || 0.01
    this.healthCheckIntervalMs = (config.healthCheckInterval || 60) * 1000
    
    // Initialize health status
    this.healthStatus = {
      isHealthy: true,
      walletBalance: '0',
      usdcBalance: '0',
      nonce: 0,
      pendingTransactions: 0,
      lastCheck: Date.now(),
    }
  }

  /**
   * Get optimized gas price (EIP-1559)
   */
  private async getOptimizedGasPrice(): Promise<{
    maxFeePerGas: bigint
    maxPriorityFeePerGas: bigint
  }> {
    try {
      const feeData = await this.provider.getFeeData()
      
      // Use EIP-1559 if available
      if (feeData.maxFeePerGas && feeData.maxPriorityFeePerGas) {
        const maxFeePerGas = ethers.parseUnits(
          this.maxGasPriceGwei.toString(),
          'gwei'
        )
        const maxPriorityFeePerGas = ethers.parseUnits(
          this.maxPriorityFeePerGas.toString(),
          'gwei'
        )
        
        // Use the lower of calculated or configured max
        return {
          maxFeePerGas: feeData.maxFeePerGas < maxFeePerGas 
            ? feeData.maxFeePerGas 
            : maxFeePerGas,
          maxPriorityFeePerGas: feeData.maxPriorityFeePerGas < maxPriorityFeePerGas
            ? feeData.maxPriorityFeePerGas
            : maxPriorityFeePerGas,
        }
      }
      
      // Fallback to legacy gas price
      const gasPrice = await this.provider.getFeeData()
      return {
        maxFeePerGas: gasPrice.gasPrice || ethers.parseUnits(this.maxGasPriceGwei.toString(), 'gwei'),
        maxPriorityFeePerGas: ethers.parseUnits(this.maxPriorityFeeGwei.toString(), 'gwei'),
      }
    } catch (error) {
      logger.error('Error getting gas price', error, {})
      // Fallback to configured values
      return {
        maxFeePerGas: ethers.parseUnits(this.maxGasPriceGwei.toString(), 'gwei'),
        maxPriorityFeePerGas: ethers.parseUnits(this.maxPriorityFeeGwei.toString(), 'gwei'),
      }
    }
  }

  /**
   * Get current nonce with locking to prevent race conditions
   */
  private async getCurrentNonce(): Promise<number> {
    if (this.nonceLock) {
      // Wait for lock to be released
      await new Promise(resolve => setTimeout(resolve, 100))
      return this.getCurrentNonce()
    }
    
    this.nonceLock = true
    try {
      if (this.currentNonce === null) {
        this.currentNonce = await this.provider.getTransactionCount(this.wallet.address, 'pending')
      } else {
        // Increment nonce for next transaction
        this.currentNonce++
      }
      return this.currentNonce
    } finally {
      this.nonceLock = false
    }
  }

  /**
   * Reset nonce (call after failed transaction)
   */
  private async resetNonce(): Promise<void> {
    this.nonceLock = true
    try {
      this.currentNonce = await this.provider.getTransactionCount(this.wallet.address, 'pending')
    } finally {
      this.nonceLock = false
    }
  }

  /**
   * Add transaction to batch queue
   */
  private addToBatch(transaction: PendingTransaction): void {
    this.pendingTransactions.push(transaction)
    this.healthStatus.pendingTransactions = this.pendingTransactions.length
    
    // Schedule batch flush if not already scheduled
    if (!this.batchTimer) {
      this.batchTimer = setTimeout(() => {
        this.flushBatch().catch((error) => {
          logger.error('Error flushing batch', error, {})
        })
      }, this.BATCH_FLUSH_INTERVAL)
    }
    
    // Flush immediately if batch is full
    if (this.pendingTransactions.length >= this.batchSize) {
      this.flushBatch().catch((error) => {
        logger.error('Error flushing full batch', error, {})
      })
    }
  }

  /**
   * Flush batch of transactions
   */
  private async flushBatch(): Promise<void> {
    if (this.pendingTransactions.length === 0) {
      if (this.batchTimer) {
        clearTimeout(this.batchTimer)
        this.batchTimer = undefined
      }
      return
    }

    const transactionsToProcess = [...this.pendingTransactions]
    this.pendingTransactions = []
    this.healthStatus.pendingTransactions = 0

    if (this.batchTimer) {
      clearTimeout(this.batchTimer)
      this.batchTimer = undefined
    }

    logger.info('Flushing transaction batch', { count: transactionsToProcess.length })

    // Process transactions sequentially to maintain nonce order
    for (const tx of transactionsToProcess) {
      try {
        await this.processTransaction(tx)
      } catch (error) {
        logger.error('Error processing transaction in batch', error, {
          tokenId: tx.tokenId,
          retries: tx.retries,
        })
        
        // Retry logic
        if (tx.retries < 3) {
          tx.retries++
          tx.timestamp = Date.now()
          this.pendingTransactions.push(tx)
          this.healthStatus.pendingTransactions = this.pendingTransactions.length
        } else {
          logger.error('Max retries exceeded for transaction', undefined, {
            tokenId: tx.tokenId,
          })
        }
      }
    }
  }

  /**
   * Process a single transaction
   */
  private async processTransaction(tx: PendingTransaction): Promise<void> {
    const { tokenId, netAmount, grossRent, miscellaneousFee } = tx
    
    logger.info('Processing rent deposit transaction', { tokenId, netAmount })

    // Check USDC balance
    const balance = await this.usdc.balanceOf(this.wallet.address)
    const balanceFormatted = Number(balance) / 1e6

    if (balanceFormatted < netAmount) {
      throw new Error(`Insufficient USDC balance. Need ${netAmount}, have ${balanceFormatted.toFixed(2)}`)
    }

    // Convert amount to USDC (6 decimals)
    const amountWei = ethers.parseUnits(netAmount.toString(), 6)

    // Check if approval is needed
    const allowance = await this.usdc.allowance(
      this.wallet.address,
      await this.revenueSplitter.getAddress()
    )

    if (allowance < amountWei) {
      // Get optimized gas price
      const gasPrice = await this.getOptimizedGasPrice()
      const nonce = await this.getCurrentNonce()

      // Approve RevenueSplitter to spend USDC
      logger.info('Approving USDC', {
        spender: await this.revenueSplitter.getAddress(),
        amount: amountWei.toString(),
        nonce,
      })

      const approveTx = await this.usdc.approve(
        await this.revenueSplitter.getAddress(),
        amountWei,
        {
          maxFeePerGas: gasPrice.maxFeePerGas,
          maxPriorityFeePerGas: gasPrice.maxPriorityFeePerGas,
          nonce,
        }
      )

      const approveReceipt = await approveTx.wait()
      logger.info('USDC approval confirmed', {
        txHash: approveTx.hash,
        blockNumber: approveReceipt?.blockNumber,
        gasUsed: approveReceipt?.gasUsed.toString(),
      })
    }

    // Get optimized gas price for deposit
    const gasPrice = await this.getOptimizedGasPrice()
    const nonce = await this.getCurrentNonce()

    // Deposit rent using new function signature
    const grossRentWei = ethers.parseUnits(grossRent.toString(), 6)
    const miscellaneousFeeWei = ethers.parseUnits(miscellaneousFee.toString(), 6)

    logger.info('Depositing rent to RevenueSplitter', {
      tokenId,
      netAmount: amountWei.toString(),
      grossRent: grossRentWei.toString(),
      miscellaneousFee: miscellaneousFeeWei.toString(),
      nonce,
    })

    const depositTx = await this.revenueSplitter.depositRentByManager(
      tokenId,
      amountWei,
      grossRentWei,
      miscellaneousFeeWei,
      {
        maxFeePerGas: gasPrice.maxFeePerGas,
        maxPriorityFeePerGas: gasPrice.maxPriorityFeePerGas,
        nonce,
      }
    )

    logger.info('Rent deposit transaction sent', {
      txHash: depositTx.hash,
      nonce,
    })

    const receipt = await depositTx.wait()
    logger.info('Rent deposit transaction confirmed', {
      txHash: depositTx.hash,
      blockNumber: receipt?.blockNumber,
      gasUsed: receipt?.gasUsed.toString(),
      effectiveGasPrice: receipt?.gasPrice?.toString(),
      tokenId,
    })

    // Check total deposited
    const totalDeposited = await this.revenueSplitter.totalDeposited(tokenId)
    const totalDepositedFormatted = Number(totalDeposited) / 1e6
    logger.info('Rent deposit successful', {
      tokenId,
      amount: netAmount,
      totalDeposited: totalDepositedFormatted,
    })
  }

  /**
   * Simulate rent collection and deposit to RevenueSplitter (batched)
   */
  async simulateRent(
    tokenId: number,
    netAmount: number,
    grossRent?: number,
    miscellaneousFee?: number
  ): Promise<void> {
    const gross = grossRent || netAmount
    const miscFee = miscellaneousFee || 0

    // Add to batch instead of processing immediately
    this.addToBatch({
      tokenId,
      netAmount,
      grossRent: gross,
      miscellaneousFee: miscFee,
      retries: 0,
      timestamp: Date.now(),
    })

    logger.info('Rent deposit queued for batch processing', {
      tokenId,
      netAmount,
      pendingInBatch: this.pendingTransactions.length,
    })
  }

  /**
   * Force flush any pending transactions
   */
  async flushPendingTransactions(): Promise<void> {
    await this.flushBatch()
  }

  /**
   * Health check
   */
  async performHealthCheck(): Promise<HealthStatus> {
    try {
      const walletBalance = await this.provider.getBalance(this.wallet.address)
      const usdcBalance = await this.usdc.balanceOf(this.wallet.address)
      const nonce = await this.provider.getTransactionCount(this.wallet.address, 'pending')

      const isHealthy =
        walletBalance > ethers.parseEther('0.001') && // Need some ETH for gas
        Number(usdcBalance) > 0 &&
        this.pendingTransactions.length < 100 // Not too many pending

      this.healthStatus = {
        isHealthy,
        walletBalance: ethers.formatEther(walletBalance),
        usdcBalance: (Number(usdcBalance) / 1e6).toFixed(2),
        nonce,
        pendingTransactions: this.pendingTransactions.length,
        lastCheck: Date.now(),
      }

      if (!isHealthy) {
        logger.warn('Health check failed', undefined, this.healthStatus)
      }

      return this.healthStatus
    } catch (error) {
      this.healthStatus = {
        ...this.healthStatus,
        isHealthy: false,
        lastError: error instanceof Error ? error.message : 'Unknown error',
        lastCheck: Date.now(),
      }
      logger.error('Error performing health check', error, {})
      return this.healthStatus
    }
  }

  /**
   * Start automatic rent simulation with health checks
   */
  startAutoSimulation(properties: Array<{
    tokenId: number
    netAmount: number
    grossRent?: number
    miscellaneousFee?: number
  }>): void {
    if (this.intervalSeconds <= 0) {
      logger.info('Auto-simulation disabled', { intervalSeconds: this.intervalSeconds })
      return
    }

    logger.info('Starting optimized auto-simulation', {
      intervalSeconds: this.intervalSeconds,
      properties,
      batchSize: this.batchSize,
    })

    // Start periodic health checks
    this.healthCheckInterval = setInterval(async () => {
      await this.performHealthCheck()
    }, this.healthCheckIntervalMs)

    // Initial health check
    this.performHealthCheck()

    this.intervalId = setInterval(async () => {
      // Check health before processing
      const health = await this.performHealthCheck()
      if (!health.isHealthy) {
        logger.warn('Skipping batch due to unhealthy status', undefined, health)
        return
      }

      for (const property of properties) {
        try {
          await this.simulateRent(
            property.tokenId,
            property.netAmount,
            property.grossRent,
            property.miscellaneousFee
          )
        } catch (error) {
          logger.error(`Failed to queue rent deposit for property ${property.tokenId}`, error as Error, {
            tokenId: property.tokenId,
            amount: property.netAmount,
          })
        }
      }
    }, this.intervalSeconds * 1000)
  }

  /**
   * Stop automatic rent simulation
   */
  stopAutoSimulation(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId)
      this.intervalId = undefined
    }

    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval)
      this.healthCheckInterval = undefined
    }

    // Flush any pending transactions
    this.flushPendingTransactions().catch((error) => {
      logger.error('Error flushing pending transactions on stop', error, {})
    })

    logger.info('Auto-simulation stopped')
  }

  /**
   * Get current health status
   */
  getHealthStatus(): HealthStatus {
    return { ...this.healthStatus }
  }
}

// Main execution
async function main() {
  const config: Config = {
    rpcUrl: process.env.RPC_URL || 'https://sepolia-rollup.arbitrum.io/rpc',
    privateKey: process.env.PRIVATE_KEY || '',
    usdcAddress: process.env.USDC_ADDRESS || '',
    revenueSplitterAddress: process.env.REVENUE_SPLITTER_ADDRESS || '',
    intervalSeconds: process.env.INTERVAL_SECONDS ? parseInt(process.env.INTERVAL_SECONDS) : 0,
    maxGasPriceGwei: process.env.MAX_GAS_PRICE_GWEI ? parseFloat(process.env.MAX_GAS_PRICE_GWEI) : 0.1,
    maxPriorityFeeGwei: process.env.MAX_PRIORITY_FEE_GWEI ? parseFloat(process.env.MAX_PRIORITY_FEE_GWEI) : 0.01,
    batchSize: process.env.BATCH_SIZE ? parseInt(process.env.BATCH_SIZE) : 5,
    healthCheckInterval: process.env.HEALTH_CHECK_INTERVAL ? parseInt(process.env.HEALTH_CHECK_INTERVAL) : 60,
  }

  // Validate config
  if (!config.privateKey) {
    const error = new Error('PRIVATE_KEY environment variable is required')
    logger.error('Configuration error', error)
    throw error
  }
  if (!config.usdcAddress) {
    const error = new Error('USDC_ADDRESS environment variable is required')
    logger.error('Configuration error', error)
    throw error
  }
  if (!config.revenueSplitterAddress) {
    const error = new Error('REVENUE_SPLITTER_ADDRESS environment variable is required')
    logger.error('Configuration error', error)
    throw error
  }

  // Validate addresses are valid
  try {
    ethers.getAddress(config.usdcAddress)
    ethers.getAddress(config.revenueSplitterAddress)
  } catch (error) {
    logger.error('Invalid address format in configuration', error as Error, {
      usdcAddress: config.usdcAddress,
      revenueSplitterAddress: config.revenueSplitterAddress,
    })
    throw error
  }

  const relayer = new RentRelayerOptimized(config)

  // Check if running in manual mode or auto mode
  const args = process.argv.slice(2)

  if (args.length >= 2) {
    // Manual mode: node dist/index.js <tokenId> <netAmount> [grossRent] [miscellaneousFee]
    const tokenId = parseInt(args[0])
    const netAmount = parseFloat(args[1])
    const grossRent = args[2] ? parseFloat(args[2]) : undefined
    const miscellaneousFee = args[3] ? parseFloat(args[3]) : undefined

    if (isNaN(tokenId) || isNaN(netAmount)) {
      logger.error('Invalid command line arguments', undefined, { args })
      console.error('Usage: npm start <tokenId> <netAmount> [grossRent] [miscellaneousFee]')
      process.exit(1)
    }

    await relayer.simulateRent(tokenId, netAmount, grossRent, miscellaneousFee)
    // Flush immediately in manual mode
    await relayer.flushPendingTransactions()
    process.exit(0)
  } else {
    // Auto mode: use environment variables
    const properties = process.env.PROPERTIES
      ? JSON.parse(process.env.PROPERTIES)
      : [{ tokenId: 1, netAmount: 1000 }] // Default: property 1, $1000 USDC

    if ((config.intervalSeconds ?? 0) > 0) {
      relayer.startAutoSimulation(properties)

      // Handle graceful shutdown
      process.on('SIGINT', async () => {
        logger.info('Received SIGINT, shutting down gracefully')
        relayer.stopAutoSimulation()
        process.exit(0)
      })

      // Health check endpoint (if needed)
      process.on('SIGUSR2', async () => {
        const health = await relayer.performHealthCheck()
        console.log(JSON.stringify(health, null, 2))
      })
    } else {
      // Run once
      for (const property of properties) {
        await relayer.simulateRent(
          property.tokenId,
          property.netAmount,
          property.grossRent,
          property.miscellaneousFee
        )
      }
      await relayer.flushPendingTransactions()
      process.exit(0)
    }
  }
}

main().catch((error) => {
  logger.error('Fatal error in main', error as Error)
  process.exit(1)
})


