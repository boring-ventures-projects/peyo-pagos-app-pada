/**
 * QR Analytics Service
 * Service for tracking QR payment analytics in Supabase
 */

import { supabase } from './supabaseClient';
import { supabaseAdmin } from './supabaseAdmin';
import { formatAmountDisplay } from '@/app/utils/formatters';

export interface QRAnalyticsData {
  id?: string;
  date: string; // YYYY-MM-DD format
  total_generated: number;
  total_paid: number;
  total_amount_usd?: number;
  total_amount_bs?: number;
  avg_amount_usd?: number;
  unique_users?: number;
  avg_payment_time_min?: number;
  success_rate?: number;
  api_calls_count: number;
  avg_response_time_ms?: number;
}

export interface QRGenerationEvent {
  userId: string;
  walletId: string;
  usdAmount: number;
  bobAmount: number;
  exchangeRate: number;
  qrAlias: string;
  transferId: string;
  description?: string;
  walletAddress: string;
  walletName?: string;
  expirationHours: number;
  generatedAt: string;
  createdAt: string;
}

export interface QRPaymentEvent {
  alias: string;
  userId: string;
  walletId: string;
  usdAmount: number;
  bobAmount: number;
  paymentTimeMin: number;
  paidAt: string;
}

class QRAnalyticsServiceClass {
  
  /**
   * Track a QR generation event
   */
  async trackQRGeneration(event: QRGenerationEvent): Promise<{ success: boolean; error?: string }> {
    try {
      console.log('Tracking QR generation event:', event);

      // Store detailed QR generation log
      const detailResult = await this.storeQRGenerationDetails(event);
      if (!detailResult.success) {
        console.warn('Failed to store QR generation details:', detailResult.error);
      }

      const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

      // First, try to get existing analytics for today
      const { data: existingData, error: fetchError } = await supabase
        .from('qr_analytics')
        .select('*')
        .eq('date', today)
        .single();

      if (fetchError && fetchError.code !== 'PGRST116') { // PGRST116 is "not found"
        console.error('Error fetching QR analytics:', fetchError);
        return { success: false, error: fetchError.message };
      }

      if (existingData) {
        // Update existing record with enhanced data
        const newTotalAmountUsd = (existingData.total_amount_usd || 0) + event.usdAmount;
        const newTotalAmountBs = (existingData.total_amount_bs || 0) + event.bobAmount;
        const newTotalGenerated = existingData.total_generated + 1;
        const newAvgAmountUsd = newTotalAmountUsd / newTotalGenerated;

        const { error: updateError } = await supabase
          .from('qr_analytics')
          .update({
            total_generated: newTotalGenerated,
            api_calls_count: existingData.api_calls_count + 1,
            total_amount_usd: newTotalAmountUsd,
            total_amount_bs: newTotalAmountBs,
            avg_amount_usd: newAvgAmountUsd,
            updated_at: new Date().toISOString()
          })
          .eq('id', existingData.id);

        if (updateError) {
          console.error('Error updating QR analytics:', updateError);
          return { success: false, error: updateError.message };
        }
      } else {
        // Create new record for today
        const newRecord: QRAnalyticsData = {
          id: `qr_analytics_${today}`,
          date: today,
          total_generated: 1,
          total_paid: 0,
          api_calls_count: 1,
          success_rate: 0,
          total_amount_usd: event.usdAmount,
          total_amount_bs: event.bobAmount,
          avg_amount_usd: event.usdAmount,
          unique_users: 1
        };

        const { error: insertError } = await supabase
          .from('qr_analytics')
          .insert([{
            ...newRecord,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          }]);

        if (insertError) {
          console.error('Error creating QR analytics:', insertError);
          return { success: false, error: insertError.message };
        }
      }

      console.log('QR generation tracked successfully');
      return { success: true };

    } catch (error) {
      console.error('QR analytics tracking error:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  /**
   * Store detailed QR generation information
   */
  private async storeQRGenerationDetails(event: QRGenerationEvent): Promise<{ success: boolean; error?: string }> {
    try {
      const logEntry = {
        id: `qr_log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        user_id: event.userId,
        profile_id: event.userId, // Assuming userId is the profile ID
        wallet_id: event.walletId,
        transfer_id: event.transferId,
        qr_alias: event.qrAlias,
        usd_amount: event.usdAmount,
        bob_amount: event.bobAmount,
        exchange_rate: event.exchangeRate,
        description: event.description,
        wallet_address: event.walletAddress,
        wallet_name: event.walletName,
        expiration_hours: event.expirationHours,
        status: 'PENDING',
        expires_at: new Date(Date.now() + (event.expirationHours * 60 * 60 * 1000)).toISOString(),
        generated_at: event.generatedAt,
        created_at: event.createdAt,
        updated_at: new Date().toISOString(),
        metadata: {
          generatedAt: event.generatedAt,
          originalDescription: event.description,
          formattedDate: new Date(event.generatedAt).toLocaleDateString('es-ES'),
          formattedTime: new Date(event.generatedAt).toLocaleTimeString('es-ES')
        }
      };

      const { error } = await supabaseAdmin
        .from('qr_generation_logs')
        .insert([logEntry]);

      if (error) {
        console.error('Error storing QR generation details:', error);
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (error) {
      console.error('Error in storeQRGenerationDetails:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  /**
   * Track a QR payment completion event
   */
  async trackQRPayment(event: QRPaymentEvent): Promise<{ success: boolean; error?: string }> {
    try {
      console.log('Tracking QR payment event:', event);

      const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

      // Get existing analytics for today
      const { data: existingData, error: fetchError } = await supabase
        .from('qr_analytics')
        .select('*')
        .eq('date', today)
        .single();

      if (fetchError) {
        console.error('Error fetching QR analytics for payment:', fetchError);
        return { success: false, error: fetchError.message };
      }

      if (!existingData) {
        console.error('No QR analytics record found for today');
        return { success: false, error: 'No analytics record found for today' };
      }

      // Calculate new averages
      const newTotalPaid = existingData.total_paid + 1;
      const currentAvgPaymentTime = existingData.avg_payment_time_min || 0;
      const newAvgPaymentTime = existingData.total_paid === 0 
        ? event.paymentTimeMin
        : ((currentAvgPaymentTime * existingData.total_paid) + event.paymentTimeMin) / newTotalPaid;

      const newSuccessRate = (newTotalPaid / existingData.total_generated) * 100;

      // Update the record
      const { error: updateError } = await supabase
        .from('qr_analytics')
        .update({
          total_paid: newTotalPaid,
          avg_payment_time_min: Math.round(newAvgPaymentTime),
          success_rate: parseFloat(formatAmountDisplay(newSuccessRate.toString())),
          updated_at: new Date().toISOString()
        })
        .eq('id', existingData.id);

      if (updateError) {
        console.error('Error updating QR payment analytics:', updateError);
        return { success: false, error: updateError.message };
      }

      console.log('QR payment tracked successfully');
      return { success: true };

    } catch (error) {
      console.error('QR payment analytics tracking error:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  /**
   * Get analytics for a specific date range
   */
  async getAnalytics(startDate: string, endDate: string): Promise<{ 
    success: boolean; 
    data?: QRAnalyticsData[];
    error?: string;
  }> {
    try {
      console.log('Fetching QR analytics:', { startDate, endDate });

      const { data, error } = await supabase
        .from('qr_analytics')
        .select('*')
        .gte('date', startDate)
        .lte('date', endDate)
        .order('date', { ascending: true });

      if (error) {
        console.error('Error fetching QR analytics:', error);
        return { success: false, error: error.message };
      }

      console.log('QR analytics fetched successfully:', data?.length || 0, 'records');
      return { success: true, data: data || [] };

    } catch (error) {
      console.error('QR analytics fetch error:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  /**
   * Get today's analytics
   */
  async getTodaysAnalytics(): Promise<{ 
    success: boolean; 
    data?: QRAnalyticsData;
    error?: string;
  }> {
    try {
      const today = new Date().toISOString().split('T')[0];
      const result = await this.getAnalytics(today, today);
      
      return {
        success: result.success,
        data: result.data?.[0],
        error: result.error
      };

    } catch (error) {
      console.error('Today\'s analytics fetch error:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  /**
   * Track API call response time
   */
  async trackAPICall(responseTimeMs: number): Promise<{ success: boolean; error?: string }> {
    try {
      const today = new Date().toISOString().split('T')[0];

      // Get existing analytics for today
      const { data: existingData, error: fetchError } = await supabase
        .from('qr_analytics')
        .select('*')
        .eq('date', today)
        .single();

      if (fetchError && fetchError.code !== 'PGRST116') {
        return { success: false, error: fetchError.message };
      }

      if (existingData) {
        const currentAvgResponseTime = existingData.avg_response_time_ms || 0;
        const newApiCallsCount = existingData.api_calls_count + 1;
        const newAvgResponseTime = existingData.api_calls_count === 0 
          ? responseTimeMs
          : ((currentAvgResponseTime * existingData.api_calls_count) + responseTimeMs) / newApiCallsCount;

        const { error: updateError } = await supabase
          .from('qr_analytics')
          .update({
            api_calls_count: newApiCallsCount,
            avg_response_time_ms: Math.round(newAvgResponseTime),
            updated_at: new Date().toISOString()
          })
          .eq('id', existingData.id);

        if (updateError) {
          return { success: false, error: updateError.message };
        }
      }

      return { success: true };

    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  /**
   * Check if user has active QR payments
   */
  async hasActiveQRPayment(userId: string): Promise<{ 
    hasActive: boolean; 
    activeQR?: any; 
    error?: string 
  }> {
    try {
      console.log('Checking for active QR payments for user:', userId);

      const now = new Date().toISOString();

      const { data, error } = await supabase
        .from('qr_generation_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('status', 'PENDING')
        .gt('expires_at', now)
        .order('created_at', { ascending: false })
        .limit(1);

      if (error) {
        console.error('Error checking active QR payments:', error);
        return { hasActive: false, error: error.message };
      }

      if (data && data.length > 0) {
        console.log('Found active QR payment:', data[0]);
        return { 
          hasActive: true, 
          activeQR: data[0] 
        };
      }

      return { hasActive: false };

    } catch (error) {
      console.error('Error in hasActiveQRPayment:', error);
      return { 
        hasActive: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  /**
   * Cancel active QR payment
   */
  async cancelActiveQR(userId: string, qrAlias: string): Promise<{ 
    success: boolean; 
    error?: string 
  }> {
    try {
      console.log('Cancelling QR payment:', { userId, qrAlias });

      const { error } = await supabase
        .from('qr_generation_logs')
        .update({
          status: 'CANCELLED',
          cancelled_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq('user_id', userId)
        .eq('qr_alias', qrAlias)
        .eq('status', 'PENDING');

      if (error) {
        console.error('Error cancelling QR payment:', error);
        return { success: false, error: error.message };
      }

      return { success: true };

    } catch (error) {
      console.error('Error in cancelActiveQR:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  /**
   * Health check for the analytics service
   */
  async healthCheck(): Promise<{ healthy: boolean; error?: string }> {
    try {
      const { error } = await supabase
        .from('qr_analytics')
        .select('id')
        .limit(1);

      return { healthy: !error, error: error?.message };
    } catch (error) {
      return { 
        healthy: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }
}

// Export singleton instance
export const qrAnalyticsService = new QRAnalyticsServiceClass();