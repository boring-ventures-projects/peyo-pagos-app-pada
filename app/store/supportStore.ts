/**
 * Support Store
 *
 * Zustand state management for support system (FAQs, tickets, messages).
 * Includes AsyncStorage caching for offline FAQ access.
 */

import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supportService } from '../services/supportService';
import type {
  FAQ,
  FAQCategory,
  SupportTicket,
  SupportMessage,
  CreateTicketParams,
  SendMessageParams,
  FAQAnalyticsAction,
} from '../types/SupportTypes';

// ============================================================================
// Constants
// ============================================================================

const FAQS_CACHE_KEY = '@peyo_pagos/faqs';
const CACHE_EXPIRY_MS = 1000 * 60 * 60 * 24; // 24 hours

// ============================================================================
// Types
// ============================================================================

interface CachedFAQs {
  data: (FAQCategory & { faqs: FAQ[] })[];
  timestamp: number;
}

interface SupportState {
  // FAQ Data
  faqCategories: (FAQCategory & { faqs: FAQ[] })[];
  allFAQs: FAQ[];

  // Ticket Data
  tickets: SupportTicket[];
  currentTicket: SupportTicket | null;
  messages: SupportMessage[];

  // UI State
  loading: boolean;
  error: string | null;
  messagesLoading: boolean;
  ticketsLoading: boolean;

  // FAQ Actions
  fetchFAQs: (forceRefresh?: boolean) => Promise<void>;
  searchFAQs: (query: string) => FAQ[];
  filterFAQsByCategory: (categoryId: string) => FAQ[];
  trackFAQView: (faqId: string, profileId?: string) => Promise<void>;
  trackFAQHelpful: (faqId: string, helpful: boolean, profileId?: string) => Promise<void>;

  // Ticket Actions
  fetchTickets: (email: string) => Promise<void>;
  createTicket: (data: CreateTicketParams) => Promise<SupportTicket | null>;
  fetchTicket: (ticketId: string, email: string) => Promise<void>;

  // Message Actions
  fetchMessages: (ticketId: string, email: string) => Promise<void>;
  sendMessage: (ticketId: string, params: SendMessageParams) => Promise<SupportMessage | null>;
  addMessageOptimistically: (message: SupportMessage) => void;
  removeOptimisticMessage: (tempId: string) => void;

  // Utility Actions
  clearError: () => void;
  clearCurrentTicket: () => void;
}

// ============================================================================
// Support Store
// ============================================================================

export const useSupportStore = create<SupportState>((set, get) => ({
  // =========================================================================
  // Initial State
  // =========================================================================

  faqCategories: [],
  allFAQs: [],
  tickets: [],
  currentTicket: null,
  messages: [],
  loading: false,
  error: null,
  messagesLoading: false,
  ticketsLoading: false,

  // =========================================================================
  // FAQ Actions
  // =========================================================================

  /**
   * Fetch FAQs from backend or cache
   * Implements stale-while-revalidate pattern
   */
  fetchFAQs: async (forceRefresh = false) => {
    set({ loading: true, error: null });

    try {
      // Load from cache first (if not forcing refresh)
      if (!forceRefresh) {
        const cached = await AsyncStorage.getItem(FAQS_CACHE_KEY);
        if (cached) {
          const cachedData: CachedFAQs = JSON.parse(cached);
          const age = Date.now() - cachedData.timestamp;

          // Use cached data if less than 24 hours old
          if (age < CACHE_EXPIRY_MS) {
            console.log('📦 SupportStore: Using cached FAQs');
            const allFAQs = cachedData.data.flatMap(category => category.faqs);
            set({
              faqCategories: cachedData.data,
              allFAQs,
              loading: false,
            });

            // Fetch fresh data in background
            get().fetchFAQs(true);
            return;
          }
        }
      }

      // Fetch from backend
      console.log('🌐 SupportStore: Fetching FAQs from backend');
      const response = await supportService.getFAQs();

      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to load FAQs');
      }

      const { categories } = response.data;
      const allFAQs = categories.flatMap(category => category.faqs);

      console.log('📦 SupportStore: Loaded categories:', categories.map(cat => ({ id: cat.id, name: cat.name, faqCount: cat.faqs.length })));
      console.log('📦 SupportStore: Total FAQs loaded:', allFAQs.length);

      set({
        faqCategories: categories,
        allFAQs,
        loading: false,
        error: null,
      });

      // Cache the data
      const cacheData: CachedFAQs = {
        data: categories,
        timestamp: Date.now(),
      };
      await AsyncStorage.setItem(FAQS_CACHE_KEY, JSON.stringify(cacheData));
      console.log('💾 SupportStore: Cached FAQs');

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Network error';
      console.error('❌ SupportStore: Error fetching FAQs:', errorMessage);
      set({ error: errorMessage, loading: false });
    }
  },

  /**
   * Search FAQs by keyword (question, answer, tags)
   */
  searchFAQs: (query: string) => {
    const { allFAQs } = get();
    if (!query.trim()) return allFAQs;

    const lowerQuery = query.toLowerCase();
    return allFAQs.filter(faq =>
      faq.question.toLowerCase().includes(lowerQuery) ||
      faq.answer.toLowerCase().includes(lowerQuery)
    );
  },

  /**
   * Filter FAQs by category
   */
  filterFAQsByCategory: (categoryId: string) => {
    const { allFAQs } = get();
    console.log('🔍 SupportStore: Filtering FAQs by category:', categoryId);
    console.log('🔍 SupportStore: Total FAQs available:', allFAQs.length);
    console.log('🔍 SupportStore: Sample FAQ category_ids:', allFAQs.slice(0, 3).map(faq => faq.category_id));
    
    if (categoryId === 'all') return allFAQs;
    
    const filteredFAQs = allFAQs.filter(faq => faq.category_id === categoryId);
    console.log('🔍 SupportStore: Filtered FAQs count:', filteredFAQs.length);
    return filteredFAQs;
  },

  /**
   * Track FAQ view analytics
   */
  trackFAQView: async (faqId: string, profileId?: string) => {
    try {
      await supportService.trackFAQAnalytics(faqId, 'view', profileId);
      console.log('📊 SupportStore: Tracked FAQ view:', faqId);
    } catch (error) {
      console.error('❌ SupportStore: Failed to track FAQ view:', error);
      // Don't show error to user for analytics failures
    }
  },

  /**
   * Track FAQ helpful vote analytics
   */
  trackFAQHelpful: async (faqId: string, helpful: boolean, profileId?: string) => {
    try {
      const action: FAQAnalyticsAction = helpful ? 'helpful' : 'not_helpful';
      await supportService.trackFAQAnalytics(faqId, action, profileId);
      console.log(`📊 SupportStore: Tracked FAQ ${action}:`, faqId);
    } catch (error) {
      console.error('❌ SupportStore: Failed to track FAQ helpful:', error);
      // Don't show error to user for analytics failures
    }
  },

  // =========================================================================
  // Ticket Actions
  // =========================================================================

  /**
   * Fetch all tickets for a user
   */
  fetchTickets: async (email: string) => {
    set({ ticketsLoading: true, error: null });

    try {
      console.log('🌐 SupportStore: Fetching tickets for:', email);
      const response = await supportService.getTickets(email);

      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to load tickets');
      }

      set({
        tickets: response.data.tickets,
        ticketsLoading: false,
        error: null,
      });

      console.log('✅ SupportStore: Loaded', response.data.tickets.length, 'tickets');

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Network error';
      console.error('❌ SupportStore: Error fetching tickets:', errorMessage);
      set({ error: errorMessage, ticketsLoading: false });
    }
  },

  /**
   * Create a new support ticket
   */
  createTicket: async (data: CreateTicketParams) => {
    set({ loading: true, error: null });

    try {
      console.log('🌐 SupportStore: Creating ticket:', data.subject);
      const response = await supportService.createTicket(data);

      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to create ticket');
      }

      // Backend returns { data: { ticket: {...} } }
      const newTicket = (response.data as any).ticket || response.data;

      // Add to tickets list
      set(state => ({
        tickets: [newTicket, ...state.tickets],
        currentTicket: newTicket,
        loading: false,
        error: null,
      }));

      console.log('✅ SupportStore: Created ticket:', newTicket.id);
      return newTicket;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Network error';
      console.error('❌ SupportStore: Error creating ticket:', errorMessage);
      set({ error: errorMessage, loading: false });
      return null;
    }
  },

  /**
   * Fetch a specific ticket with details
   */
  fetchTicket: async (ticketId: string, email: string) => {
    set({ loading: true, error: null });

    try {
      console.log('🌐 SupportStore: Fetching ticket:', ticketId);
      const response = await supportService.getTicket(ticketId, email);

      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to load ticket');
      }

      set({
        currentTicket: response.data,
        loading: false,
        error: null,
      });

      console.log('✅ SupportStore: Loaded ticket:', ticketId);

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Network error';
      console.error('❌ SupportStore: Error fetching ticket:', errorMessage);
      set({ error: errorMessage, loading: false });
    }
  },

  // =========================================================================
  // Message Actions
  // =========================================================================

  /**
   * Fetch all messages for a ticket
   */
  fetchMessages: async (ticketId: string, email: string) => {
    set({ messagesLoading: true, error: null });

    try {
      console.log('🌐 SupportStore: Fetching messages for ticket:', ticketId);
      const response = await supportService.getMessages(ticketId, email);

      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to load messages');
      }

      set({
        messages: response.data.messages,
        currentTicket: response.data.ticket,
        messagesLoading: false,
        error: null,
      });

      console.log('✅ SupportStore: Loaded', response.data.messages.length, 'messages');

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Network error';
      console.error('❌ SupportStore: Error fetching messages:', errorMessage);
      set({ error: errorMessage, messagesLoading: false });
    }
  },

  /**
   * Send a message to a ticket
   */
  sendMessage: async (ticketId: string, params: SendMessageParams) => {
    try {
      console.log('🌐 SupportStore: Sending message to ticket:', ticketId);
      const response = await supportService.sendMessage(ticketId, params);

      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to send message');
      }

      const newMessage = response.data;

      // Add to messages (real-time will also add it, so check for duplicates in component)
      set(state => ({
        messages: [...state.messages, newMessage],
      }));

      console.log('✅ SupportStore: Sent message:', newMessage.id);
      return newMessage;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Network error';
      console.error('❌ SupportStore: Error sending message:', errorMessage);
      set({ error: errorMessage });
      return null;
    }
  },

  /**
   * Add message optimistically (before backend confirmation)
   * Used for instant UI feedback
   */
  addMessageOptimistically: (message: SupportMessage) => {
    set(state => ({
      messages: [...state.messages, message],
    }));
  },

  /**
   * Remove optimistic message (if send failed)
   */
  removeOptimisticMessage: (tempId: string) => {
    set(state => ({
      messages: state.messages.filter(msg => msg.id !== tempId),
    }));
  },

  // =========================================================================
  // Utility Actions
  // =========================================================================

  /**
   * Clear error state
   */
  clearError: () => {
    set({ error: null });
  },

  /**
   * Clear current ticket and messages
   */
  clearCurrentTicket: () => {
    set({ currentTicket: null, messages: [] });
  },
}));
