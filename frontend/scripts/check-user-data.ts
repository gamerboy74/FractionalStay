import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

// Run from the frontend folder
dotenv.config({ path: '.env.local' });

async function checkUserData() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in frontend/.env.local');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, supabaseKey);

  const walletAddress = '0xbae9b8b0b94ad045b0e3edb2b56cfecd7601cf53';

  try {
    // Check indexer state
    const { data: indexerState, error: idxError } = await supabase
      .from('indexer_state')
      .select('*')
      .eq('contract_address', '0x1585cF3fc80509920C8A4c9347d189329a6C21D6'.toLowerCase());

    if (idxError) {
      console.error('Error fetching indexer state:', idxError);
    } else {
      console.log('Indexer state:', indexerState);
    }

    // Check properties
    const { data: properties, error: propError } = await supabase
      .from('properties')
      .select('*')
      .limit(5);

    if (propError) {
      console.error('Error fetching properties:', propError);
    } else {
      console.log('Properties sample:', properties);
    }

    // Check user_portfolios
    const { data: portfolios, error: portError } = await supabase
      .from('user_portfolios')
      .select('*')
      .eq('user_wallet', walletAddress);

    if (portError) {
      console.error('Error fetching portfolios:', portError);
    } else {
      console.log('Portfolios for address:', portfolios.length);
      portfolios.forEach(p => console.log(p));
    }

    // Check transactions
    const { data: transactions, error: txError } = await supabase
      .from('transactions')
      .select('*')
      .limit(5);

    if (txError) {
      console.error('Error fetching transactions:', txError);
    } else {
      console.log('Transactions sample:', transactions);
    }

    // Check blockchain_events
    const { data: events, error: eventError } = await supabase
      .from('blockchain_events')
      .select('*')
      .limit(5);

    if (eventError) {
      console.error('Error fetching events:', eventError);
    } else {
      console.log('Events sample:', events);
    }

  } catch (error) {
    console.error('Error:', error);
  }
}

checkUserData();