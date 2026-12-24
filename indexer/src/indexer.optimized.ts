import { publicClient, CONFIG } from './config'
import { logger } from './logger'
import {
  getIndexerState,
  updateIndexerState,
  batchUpdateIndexerStates,
  deleteEventsAfterBlock,
  checkDatabaseConnection,
  eventExists,
  flushPendingEvents,
} from './database.optimized'
import {
  PROPERTY_SHARE_ABI,
  REVENUE_SPLITTER_ABI,
  MARKETPLACE_ABI,
  USER_REGISTRY_ABI,
  IDENTITY_SBT_ABI,
  ZK_REGISTRY_ABI,
} from './abis'
import { encodeEventTopics, decodeEventLog } from 'viem'
import {
  handlePropertyCreated,
  handleSharesPurchased,
  handleTransferSingle,
} from './handlers/propertyShare'
import {
  handleFundsDepositedByManager,
  handlePayoutTriggered,
  handleRewardClaimed,
  handlePropertyManagerAssigned,
} from './handlers/revenueSplitter'
import {
  handleListingCreated,
  handleListingPurchased,
  handleListingCancelled,
} from './handlers/marketplace'
import {
  handleUserRegistered,
  handleKYCSubmitted,
  handleKYCApproved,
  handleKYCRejected,
  handleSbtMinted,
  handleProofSubmitted,
} from './handlers/userRegistry'
import { Address, Block } from 'viem'

interface ContractConfig {
  address: Address
  abi: any
  eventHandlers: Record<string, Function>
}

/**
 * Contract configurations with event handlers
 */
const CONTRACTS: ContractConfig[] = [
  {
    address: CONFIG.contracts.propertyShare,
    abi: PROPERTY_SHARE_ABI,
    eventHandlers: {
      PropertyCreated: handlePropertyCreated,
      SharesPurchased: handleSharesPurchased,
      TransferSingle: handleTransferSingle,
    },
  },
  {
    address: CONFIG.contracts.revenueSplitter,
    abi: REVENUE_SPLITTER_ABI,
    eventHandlers: {
      FundsDepositedByManager: handleFundsDepositedByManager,
      PayoutTriggered: handlePayoutTriggered,
      RewardClaimed: handleRewardClaimed,
      PropertyManagerAssigned: handlePropertyManagerAssigned,
    },
  },
  {
    address: CONFIG.contracts.marketplace,
    abi: MARKETPLACE_ABI,
    eventHandlers: {
      ListingCreated: handleListingCreated,
      PurchaseExecuted: handleListingPurchased,
      ListingCancelled: handleListingCancelled,
    },
  },
  {
    address: CONFIG.contracts.userRegistry,
    abi: USER_REGISTRY_ABI,
    eventHandlers: {
      UserRegistered: handleUserRegistered,
      KYCSubmitted: handleKYCSubmitted,
      KYCApproved: handleKYCApproved,
      KYCRejected: handleKYCRejected,
    },
  },
  {
    address: CONFIG.contracts.identitySBT,
    abi: IDENTITY_SBT_ABI,
    eventHandlers: {
      SbtMinted: handleSbtMinted,
    },
  },
  {
    address: CONFIG.contracts.zkRegistry,
    abi: ZK_REGISTRY_ABI,
    eventHandlers: {
      ProofSubmitted: handleProofSubmitted,
    },
  },
]

/**
 * Adaptive polling configuration
 */
interface PollingState {
  lastEventCount: number
  lastPollTime: number
  consecutiveEmptyPolls: number
  currentPollInterval: number
}

const MIN_POLL_INTERVAL = 2000 // 2 seconds minimum
const MAX_POLL_INTERVAL = 60000 // 60 seconds maximum
const BASE_POLL_INTERVAL = CONFIG.pollInterval || 5000
const ADAPTIVE_MULTIPLIER = 1.5 // Increase interval by 50% when no events
const ADAPTIVE_DIVISOR = 1.2 // Decrease interval by ~17% when events found

/**
 * Main indexer class with optimizations
 */
export class BlockchainIndexerOptimized {
  private isRunning = false
  private pollTimer?: NodeJS.Timeout
  private pollingState: PollingState = {
    lastEventCount: 0,
    lastPollTime: Date.now(),
    consecutiveEmptyPolls: 0,
    currentPollInterval: BASE_POLL_INTERVAL,
  }

  /**
   * Start the indexer
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn('Indexer is already running')
      return
    }

    logger.info('Starting optimized blockchain indexer...')

    // Check database connection
    const dbConnected = await checkDatabaseConnection()
    if (!dbConnected) {
      throw new Error('Database connection failed')
    }

    this.isRunning = true

    // Start polling loop
    await this.poll()
  }

  /**
   * Stop the indexer
   */
  async stop(): Promise<void> {
    logger.info('Stopping blockchain indexer...')
    this.isRunning = false

    if (this.pollTimer) {
      clearTimeout(this.pollTimer)
    }

    // Flush any pending events
    await flushPendingEvents()

    logger.info('Indexer stopped')
  }

  /**
   * Main polling loop with adaptive interval
   */
  private async poll(): Promise<void> {
    const startTime = Date.now()
    
    try {
      const eventCount = await this.processBlocks()
      
      // Update polling state for adaptive interval
      const pollDuration = Date.now() - startTime
      this.updatePollingState(eventCount, pollDuration)
      
    } catch (error) {
      logger.error({ error }, 'Error processing blocks')
      // On error, use base interval
      this.pollingState.currentPollInterval = BASE_POLL_INTERVAL
    }

    // Schedule next poll with adaptive interval
    if (this.isRunning) {
      const nextInterval = this.getAdaptivePollInterval()
      this.pollTimer = setTimeout(() => this.poll(), nextInterval)
      
      logger.debug({ nextInterval }, 'Scheduled next poll')
    }
  }

  /**
   * Update polling state based on event activity
   */
  private updatePollingState(eventCount: number, pollDuration: number): void {
    this.pollingState.lastEventCount = eventCount
    this.pollingState.lastPollTime = Date.now()

    if (eventCount === 0) {
      this.pollingState.consecutiveEmptyPolls++
      // Increase interval when no events found
      this.pollingState.currentPollInterval = Math.min(
        MAX_POLL_INTERVAL,
        Math.floor(this.pollingState.currentPollInterval * ADAPTIVE_MULTIPLIER)
      )
    } else {
      // Reset empty poll counter and decrease interval when events found
      this.pollingState.consecutiveEmptyPolls = 0
      this.pollingState.currentPollInterval = Math.max(
        MIN_POLL_INTERVAL,
        Math.floor(this.pollingState.currentPollInterval / ADAPTIVE_DIVISOR)
      )
    }

    logger.debug(
      {
        eventCount,
        pollDuration,
        consecutiveEmptyPolls: this.pollingState.consecutiveEmptyPolls,
        currentInterval: this.pollingState.currentPollInterval,
      },
      'Updated polling state'
    )
  }

  /**
   * Get adaptive poll interval
   */
  private getAdaptivePollInterval(): number {
    return this.pollingState.currentPollInterval
  }

  /**
   * Process new blocks
   * Returns total number of events processed
   */
  private async processBlocks(): Promise<number> {
    try {
      // Get latest block number
      const latestBlock = await publicClient.getBlockNumber()
      
      logger.debug({ latestBlock: Number(latestBlock) }, 'Latest block on chain')

      // Process all contracts in parallel
      const results = await Promise.allSettled(
        CONTRACTS.map((contract) => this.processContract(contract, latestBlock))
      )

      let totalEventsProcessed = 0
      let totalErrors = 0

      // Aggregate results
      results.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          totalEventsProcessed += result.value.eventsProcessed
          totalErrors += result.value.errors
        } else {
          totalErrors++
          logger.error(
            { 
              error: result.reason, 
              contractAddress: CONTRACTS[index].address 
            },
            'Error processing contract - continuing with other contracts'
          )
        }
      })

      logger.info(
        {
          totalEventsProcessed,
          totalErrors,
          contractsProcessed: results.filter(r => r.status === 'fulfilled').length,
        },
        'Processed all contracts'
      )

      return totalEventsProcessed
    } catch (error) {
      logger.error({ error }, 'Error in processBlocks')
      throw error
    }
  }

  /**
   * Process a single contract
   * Returns number of events processed and errors
   */
  private async processContract(
    contract: ContractConfig,
    latestBlock: bigint
  ): Promise<{ eventsProcessed: number; errors: number }> {
    const { address, abi, eventHandlers } = contract

    // Get indexer state
    const state = await getIndexerState(address)

    let fromBlock: bigint
    let checkpoint: { block: number; hash: string } | undefined

    if (!state) {
      // First time indexing - use smart start block
      fromBlock = await this.getSmartStartBlock(address)
      logger.info({ address, fromBlock: Number(fromBlock) }, 'Starting indexing from smart start block')
    } else {
      fromBlock = BigInt(state.last_processed_block + 1)
      checkpoint = {
        block: state.last_checkpoint_block,
        hash: state.last_checkpoint_hash,
      }

      // Check for reorg
      if (CONFIG.enableReorgProtection && checkpoint) {
        const reorgDetected = await this.detectReorg(checkpoint.block, checkpoint.hash)
        
        if (reorgDetected) {
          logger.warn({ address, checkpointBlock: checkpoint.block }, 'Reorg detected! Rolling back...')
          
          // Rollback to checkpoint
          await deleteEventsAfterBlock(checkpoint.block)
          fromBlock = BigInt(checkpoint.block + 1)
          
          logger.info({ address, newFromBlock: Number(fromBlock) }, 'Rolled back to checkpoint')
        }
      }
    }

    // Don't process if we're caught up (leave confirmations buffer)
    const confirmedBlock = latestBlock - BigInt(CONFIG.confirmationsRequired)
    if (fromBlock > confirmedBlock) {
      logger.debug({ address, fromBlock: Number(fromBlock), confirmedBlock: Number(confirmedBlock) }, 'Caught up, waiting for confirmations')
      return { eventsProcessed: 0, errors: 0 }
    }

    // Limit batch size
    const toBlock = fromBlock + BigInt(CONFIG.batchSize - 1) > confirmedBlock
      ? confirmedBlock
      : fromBlock + BigInt(CONFIG.batchSize - 1)

    logger.info(
      { address, fromBlock: Number(fromBlock), toBlock: Number(toBlock) },
      'Processing blocks'
    )

    // Fetch logs
    const logs = await publicClient.getLogs({
      address,
      fromBlock,
      toBlock,
    })

    logger.info({ address, logsCount: logs.length }, 'Fetched logs')

    // Process logs in parallel batches for better performance
    const BATCH_SIZE = 10 // Process 10 logs in parallel
    let processedCount = 0
    let errorCount = 0
    let skippedCount = 0

    // Process logs in batches
    for (let i = 0; i < logs.length; i += BATCH_SIZE) {
      const batch = logs.slice(i, i + BATCH_SIZE)
      
      // Process batch in parallel
      const batchResults = await Promise.allSettled(
        batch.map((log) => this.processLog(log, abi, eventHandlers, address))
      )

      batchResults.forEach((result) => {
        if (result.status === 'fulfilled') {
          if (result.value === 'skipped') {
            skippedCount++
          } else {
            processedCount++
          }
        } else {
          errorCount++
          logger.error(
            { error: result.reason },
            'Error processing log in batch'
          )
        }
      })
    }

    if (errorCount > 0 || skippedCount > 0) {
      logger.warn(
        { address, processedCount, errorCount, skippedCount, totalLogs: logs.length },
        'Some logs failed to process or were skipped'
      )
    }

    // Get block hash for the processed block
    const block = await publicClient.getBlock({ blockNumber: toBlock })

    // Update indexer state
    const newCheckpoint =
      Number(toBlock) % 100 === 0
        ? { block: Number(toBlock), hash: block.hash }
        : checkpoint

    await updateIndexerState(
      address,
      Number(toBlock),
      block.hash,
      newCheckpoint
    )

    logger.info(
      { 
        address, 
        processedBlock: Number(toBlock), 
        logsProcessed: logs.length,
        logsSuccessful: processedCount,
        logsSkipped: skippedCount,
        logsFailed: errorCount
      },
      'Processed block batch'
    )

    return { eventsProcessed: processedCount, errors: errorCount }
  }

  /**
   * Process a single log with idempotency check
   */
  private async processLog(
    log: any,
    abi: any[],
    eventHandlers: Record<string, Function>,
    contractAddress: string
  ): Promise<'processed' | 'skipped'> {
    try {
      // Idempotency check: skip if event already processed
      const exists = await eventExists(log.transactionHash, log.logIndex)
      if (exists) {
        logger.debug(
          { transactionHash: log.transactionHash, logIndex: log.logIndex },
          'Event already processed, skipping'
        )
        return 'skipped'
      }

      // Decode event
      const topics = log.topics
      const eventSignature = topics[0]

      // Find matching event in ABI
      const event = abi.find((item: any) => {
        if (item.type !== 'event') return false
        const sig = encodeEventTopics({
          abi: [item],
          eventName: item.name,
        })[0]
        return sig === eventSignature
      })

      if (!event) {
        logger.warn({ eventSignature, contractAddress }, 'Unknown event signature')
        return 'skipped'
      }

      // Decode event args
      const decodedLog = decodeEventLog({
        abi: [event],
        data: log.data,
        topics: log.topics,
      }) as any

      const eventName = event.name
      const handler = eventHandlers[eventName]

      if (!handler) {
        logger.warn({ eventName, contractAddress }, 'No handler for event')
        return 'skipped'
      }

      // Call handler with args
      const args = Object.values(decodedLog.args || {})
      await handler(
        ...args,
        log.blockNumber,
        log.blockHash,
        log.transactionHash,
        log.logIndex,
        contractAddress
      )
      
      return 'processed'
    } catch (error) {
      logger.error(
        { 
          error, 
          transactionHash: log.transactionHash, 
          logIndex: log.logIndex,
          contractAddress
        },
        'Error processing log'
      )
      throw error // Re-throw to be caught by Promise.allSettled
    }
  }

  /**
   * Get smart start block for first-time indexing
   */
  private async getSmartStartBlock(contractAddress: string): Promise<bigint> {
    if (CONFIG.startBlock > 0n) {
      logger.info(
        { contractAddress, startBlock: Number(CONFIG.startBlock) },
        'Using configured START_BLOCK (indexing from contract deployment)'
      )
      return CONFIG.startBlock
    }

    try {
      const currentBlock = await publicClient.getBlockNumber()
      const startBlock = currentBlock > BigInt(10) ? currentBlock - BigInt(10) : currentBlock
      
      logger.info(
        { 
          contractAddress, 
          startBlock: Number(startBlock),
          currentBlock: Number(currentBlock),
          note: 'START_BLOCK=0 means starting from current block (only new events)'
        },
        'Starting from current block (skip historical events)'
      )
      
      return startBlock
    } catch (error) {
      logger.error(
        { error, contractAddress },
        'Error getting current block, falling back to START_BLOCK=0'
      )
      return BigInt(0)
    }
  }

  /**
   * Detect blockchain reorganization
   */
  private async detectReorg(blockNumber: number, expectedHash: string): Promise<boolean> {
    try {
      const block = await publicClient.getBlock({ blockNumber: BigInt(blockNumber) })
      
      if (block.hash !== expectedHash) {
        logger.warn(
          { blockNumber, expectedHash, actualHash: block.hash },
          'Block hash mismatch - reorg detected'
        )
        return true
      }
      
      return false
    } catch (error) {
      logger.error({ error, blockNumber }, 'Error checking for reorg')
      return false
    }
  }

  /**
   * Get sync status
   */
  async getSyncStatus(): Promise<{
    latestBlock: number
    contracts: Array<{
      address: string
      lastProcessedBlock: number
      behindBy: number
    }>
    pollingState: {
      currentInterval: number
      consecutiveEmptyPolls: number
      lastEventCount: number
    }
  }> {
    const latestBlock = await publicClient.getBlockNumber()

    const contracts = await Promise.all(
      CONTRACTS.map(async (contract) => {
        const state = await getIndexerState(contract.address)
        const lastProcessedBlock = state?.last_processed_block || 0

        return {
          address: contract.address,
          lastProcessedBlock,
          behindBy: Number(latestBlock) - lastProcessedBlock,
        }
      })
    )

    return {
      latestBlock: Number(latestBlock),
      contracts,
      pollingState: {
        currentInterval: this.pollingState.currentPollInterval,
        consecutiveEmptyPolls: this.pollingState.consecutiveEmptyPolls,
        lastEventCount: this.pollingState.lastEventCount,
      },
    }
  }
}


