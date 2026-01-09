import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

console.log('Process Card Recharges function started')

interface RechargeTransaction {
  id: string
  profile_id: string
  card_id: string
  wallet_id: string
  amount: number
  moon_invoice_id: string
  bridge_wallet_id: string
  polygon_address: string
  status: string
  moon_invoice_status: string | null
  created_at: string
  updated_at: string
}

interface MoonInvoiceStatus {
  id: string
  status: 'PENDING' | 'PAID' | 'EXPIRED' | 'FAILED'
  cryptoAmountOwed: string
  cryptoAmountPaid?: string
  address: string
}

const supabase = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
)

const MOON_API_BASE_URL = Deno.env.get('EXPO_PUBLIC_MOON_API_BASE_URL') ?? 'https://api.paywithmoon.com'
const MOON_API_KEY = Deno.env.get('EXPO_PUBLIC_MOON_API_KEY') ?? ''

async function checkMoonInvoiceStatus(invoiceId: string): Promise<MoonInvoiceStatus | null> {
  try {
    const response = await fetch(`${MOON_API_BASE_URL}/invoices/${invoiceId}`, {
      headers: {
        'Authorization': `Bearer ${MOON_API_KEY}`,
        'Content-Type': 'application/json',
      },
    })

    if (!response.ok) {
      console.error(`Failed to fetch Moon invoice ${invoiceId}: ${response.status}`)
      return null
    }

    const data = await response.json()
    return data as MoonInvoiceStatus
  } catch (error) {
    console.error(`Error checking Moon invoice ${invoiceId}:`, error)
    return null
  }
}

async function addBalanceToCard(moonCardId: string, amount: number): Promise<boolean> {
  try {
    const response = await fetch(`${MOON_API_BASE_URL}/cards/${moonCardId}/add-balance`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${MOON_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amount.toString(),
        currency: 'USD'
      }),
    })

    if (!response.ok) {
      console.error(`Failed to add balance to Moon card ${moonCardId}: ${response.status}`)
      return false
    }

    console.log(`Successfully added $${amount} to Moon card ${moonCardId}`)
    return true
  } catch (error) {
    console.error(`Error adding balance to Moon card ${moonCardId}:`, error)
    return false
  }
}

async function processRechargeTransaction(transaction: RechargeTransaction) {
  try {
    console.log(`Processing recharge transaction ${transaction.id}`)
    
    // Check Moon invoice status
    const invoiceStatus = await checkMoonInvoiceStatus(transaction.moon_invoice_id)
    
    if (!invoiceStatus) {
      console.error(`Could not get invoice status for ${transaction.moon_invoice_id}`)
      return
    }

    // Update invoice status in our DB
    await supabase
      .from('card_recharge_transactions')
      .update({
        moon_invoice_status: invoiceStatus.status,
        updated_at: new Date().toISOString()
      })
      .eq('id', transaction.id)

    // If invoice is paid, proceed with card recharge
    if (invoiceStatus.status === 'PAID' && transaction.status === 'pending_payment') {
      console.log(`Invoice ${transaction.moon_invoice_id} is PAID. Adding balance to card...`)
      
      // Get card details from our database
      const { data: cardData, error: cardError } = await supabase
        .from('cards')
        .select('moon_card_id')
        .eq('id', transaction.card_id)
        .single()

      if (cardError || !cardData) {
        console.error(`Card not found for transaction ${transaction.id}:`, cardError)
        await supabase
          .from('card_recharge_transactions')
          .update({
            status: 'failed',
            error_message: 'Card not found in database',
            updated_at: new Date().toISOString()
          })
          .eq('id', transaction.id)
        return
      }

      // Add balance to Moon card
      const balanceAdded = await addBalanceToCard(cardData.moon_card_id, transaction.amount)
      
      if (balanceAdded) {
        // Mark transaction as completed
        await supabase
          .from('card_recharge_transactions')
          .update({
            status: 'completed',
            completed_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          })
          .eq('id', transaction.id)
        
        console.log(`Successfully completed recharge transaction ${transaction.id}`)
        
        // Optional: Sync card balance in our database
        // This would require calling the Moon API to get updated card balance
        
      } else {
        // Mark as failed
        await supabase
          .from('card_recharge_transactions')
          .update({
            status: 'failed',
            error_message: 'Failed to add balance to Moon card',
            updated_at: new Date().toISOString()
          })
          .eq('id', transaction.id)
      }
    }
    
    // Handle expired invoices
    if (invoiceStatus.status === 'EXPIRED' && transaction.status !== 'failed') {
      await supabase
        .from('card_recharge_transactions')
        .update({
          status: 'expired',
          error_message: 'Moon invoice expired',
          updated_at: new Date().toISOString()
        })
        .eq('id', transaction.id)
      console.log(`Marked transaction ${transaction.id} as expired`)
    }
    
  } catch (error) {
    console.error(`Error processing recharge transaction ${transaction.id}:`, error)
    
    // Mark transaction as failed
    await supabase
      .from('card_recharge_transactions')
      .update({
        status: 'failed',
        error_message: error.message,
        updated_at: new Date().toISOString()
      })
      .eq('id', transaction.id)
  }
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    console.log('Starting card recharge processing...')
    
    // Get all pending recharge transactions
    const { data: transactions, error } = await supabase
      .from('card_recharge_transactions')
      .select('*')
      .in('status', ['pending_payment', 'processing'])
      .lt('created_at', new Date(Date.now() - 30000).toISOString()) // At least 30 seconds old
      .order('created_at', { ascending: true })
      .limit(50) // Process max 50 at a time

    if (error) {
      console.error('Error fetching recharge transactions:', error)
      return new Response(
        JSON.stringify({ error: 'Failed to fetch transactions' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
      )
    }

    if (!transactions || transactions.length === 0) {
      console.log('No pending recharge transactions found')
      return new Response(
        JSON.stringify({ message: 'No pending transactions', processed: 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    console.log(`Found ${transactions.length} pending recharge transactions`)
    
    // Process each transaction
    const promises = transactions.map(transaction => 
      processRechargeTransaction(transaction as RechargeTransaction)
    )
    
    await Promise.all(promises)
    
    console.log(`Completed processing ${transactions.length} recharge transactions`)
    
    return new Response(
      JSON.stringify({ 
        message: 'Recharge processing completed', 
        processed: transactions.length 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Error in process-card-recharges function:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})