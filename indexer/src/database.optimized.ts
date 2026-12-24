import { createClient } from '@supabase/supabase-js'
import { CONFIG } from './config'
import { logger } from './logger'

export const supabase = createClient(
  CONFIG.supabase.url,
  CONFIG.supabase.serviceRoleKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
)

/**
 * Indexer state tracking table
 * Stores last processed block, checkpoint, and reorg detection
 */
export interface IndexerState {
  id: string
  contract_address: string
  last_processed_block: number
  last_block_hash: string
  last_checkpoint_block: number
  last_checkpoint_hash: string
  created_at: string
  updated_at: string
}

/**
 * Event data for batch insertion
 */
export interface EventData {
  event_name: string
  contract_address: string
  block_number: number
  block_hash: string
  transaction_hash: string
  log_index: number
  args: Record<string, any>
  processed_at: string
}

/**
 * Batch event storage - optimized for performance
 * Inserts multiple events in a single database call
 */
const eventBatch: EventData[] = []
const BATCH_SIZE = 100 // Insert in batches of 100
let batchTimer: NodeJS.Timeout | null = null
const BATCH_FLUSH_INTERVAL = 1000 // Flush every 1 second

/**
 * Add event to batch queue
 */
export async function storeEvent(
  eventName: string,
  contractAddress: string,
  blockNumber: bigint,
  blockHash: string,
  transactionHash: string,
  logIndex: number,
  args: Record<string, any>
): Promise<void> {
  const eventData: EventData = {
    event_name: eventName,
    contract_address: contractAddress.toLowerCase(),
    block_number: Number(blockNumber),
    block_hash: blockHash,
    transaction_hash: transactionHash,
    log_index: logIndex,
    args: args,
    processed_at: new Date().toISOString(),
  }

  eventBatch.push(eventData)

  // Flush if batch is full
  if (eventBatch.length >= BATCH_SIZE) {
    await flushEventBatch()
  } else {
    // Schedule flush if not already scheduled
    if (!batchTimer) {
      batchTimer = setTimeout(() => {
        flushEventBatch().catch((error) => {
          logger.error({ error }, 'Error flushing event batch')
        })
      }, BATCH_FLUSH_INTERVAL)
    }
  }
}

/**
 * Flush event batch to database
 */
async function flushEventBatch(): Promise<void> {
  if (eventBatch.length === 0) {
    if (batchTimer) {
      clearTimeout(batchTimer)
      batchTimer = null
    }
    return
  }

  const eventsToInsert = [...eventBatch]
  eventBatch.length = 0 // Clear batch

  if (batchTimer) {
    clearTimeout(batchTimer)
    batchTimer = null
  }

  try {
    // Use upsert with conflict resolution on unique constraint
    // This provides idempotency: if event already exists, it won't be inserted again
    const { error } = await supabase
      .from('blockchain_events')
      .upsert(eventsToInsert, {
        onConflict: 'transaction_hash,log_index',
        ignoreDuplicates: false, // Update if exists (idempotency)
      })

    if (error) {
      logger.error({ error, eventCount: eventsToInsert.length }, 'Failed to batch insert events')
      // Re-add events to batch for retry (but limit retry size to prevent memory issues)
      if (eventsToInsert.length <= BATCH_SIZE) {
        eventBatch.unshift(...eventsToInsert)
      }
      throw error
    }

    logger.debug({ eventCount: eventsToInsert.length }, 'Batch inserted events')
  } catch (error) {
    logger.error({ error, eventCount: eventsToInsert.length }, 'Error in flushEventBatch')
    throw error
  }
}

/**
 * Force flush any pending events (call on shutdown)
 */
export async function flushPendingEvents(): Promise<void> {
  await flushEventBatch()
}

/**
 * Check if event already exists (idempotency check)
 */
export async function eventExists(
  transactionHash: string,
  logIndex: number
): Promise<boolean> {
  const { data, error } = await supabase
    .from('blockchain_events')
    .select('id')
    .eq('transaction_hash', transactionHash)
    .eq('log_index', logIndex)
    .limit(1)
    .single()

  if (error) {
    if (error.code === 'PGRST116') {
      // Not found
      return false
    }
    logger.error({ error, transactionHash, logIndex }, 'Error checking event existence')
    // Assume not exists on error to allow processing
    return false
  }

  return !!data
}

/**
 * Get current indexer state for a contract
 */
export async function getIndexerState(contractAddress: string): Promise<IndexerState | null> {
  const { data, error } = await supabase
    .from('indexer_state')
    .select('*')
    .eq('contract_address', contractAddress.toLowerCase())
    .single()
  
  if (error) {
    if (error.code === 'PGRST116') {
      // Not found - first time running
      return null
    }
    logger.error({ error, contractAddress }, 'Failed to get indexer state')
    throw error
  }
  
  return data
}

/**
 * Update indexer state
 */
export async function updateIndexerState(
  contractAddress: string,
  blockNumber: number,
  blockHash: string,
  checkpoint?: { block: number; hash: string }
): Promise<void> {
  const now = new Date().toISOString()
  
  const data: any = {
    contract_address: contractAddress.toLowerCase(),
    last_processed_block: blockNumber,
    last_block_hash: blockHash,
    updated_at: now,
  }
  
  if (checkpoint) {
    data.last_checkpoint_block = checkpoint.block
    data.last_checkpoint_hash = checkpoint.hash
  }
  
  const { error } = await supabase
    .from('indexer_state')
    .upsert(data, {
      onConflict: 'contract_address',
    })
  
  if (error) {
    logger.error({ error, contractAddress, blockNumber }, 'Failed to update indexer state')
    throw error
  }
}

/**
 * Batch update indexer states for multiple contracts
 */
export async function batchUpdateIndexerStates(
  updates: Array<{
    contractAddress: string
    blockNumber: number
    blockHash: string
    checkpoint?: { block: number; hash: string }
  }>
): Promise<void> {
  const now = new Date().toISOString()
  
  const data = updates.map((update) => {
    const state: any = {
      contract_address: update.contractAddress.toLowerCase(),
      last_processed_block: update.blockNumber,
      last_block_hash: update.blockHash,
      updated_at: now,
    }
    
    if (update.checkpoint) {
      state.last_checkpoint_block = update.checkpoint.block
      state.last_checkpoint_hash = update.checkpoint.hash
    }
    
    return state
  })

  const { error } = await supabase
    .from('indexer_state')
    .upsert(data, {
      onConflict: 'contract_address',
    })
  
  if (error) {
    logger.error({ error, updateCount: updates.length }, 'Failed to batch update indexer states')
    throw error
  }
}

/**
 * Delete events after a block (for reorg handling)
 */
export async function deleteEventsAfterBlock(blockNumber: number): Promise<void> {
  logger.warn({ blockNumber }, 'Deleting events after block due to reorg')
  
  // Only delete from blockchain_events table (has block_number column)
  const { error } = await supabase
    .from('blockchain_events')
    .delete()
    .gte('block_number', blockNumber)
  
  if (error) {
    logger.error({ error, blockNumber }, 'Failed to delete events after block')
    throw error
  }
}

/**
 * Check database connection
 */
export async function checkDatabaseConnection(): Promise<boolean> {
  try {
    const { error } = await supabase.from('indexer_state').select('count').limit(1)
    
    if (error) {
      logger.error({ error }, 'Database connection check failed')
      return false
    }
    
    return true
  } catch (error) {
    logger.error({ error }, 'Database connection check failed')
    return false
  }
}


