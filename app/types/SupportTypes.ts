/**
 * Support System TypeScript Types
 *
 * Type definitions for the support system including FAQs, support tickets,
 * and messages. These types match the database schema from Prisma.
 */

// ============================================================================
// FAQ Types
// ============================================================================

/**
 * FAQ Category
 * Represents a category that groups related FAQs
 */
export interface FAQCategory {
  id: string;
  createdAt: string;
  updatedAt: string;
  name: string;
  description: string | null;
  icon: string | null;
  display_order: number;
  is_active: boolean;
  faqs?: FAQ[];
}

/**
 * FAQ Status Enum
 */
export type FAQStatus = 'draft' | 'active' | 'disabled';

/**
 * FAQ Item
 * Represents a single frequently asked question and answer
 */
export interface FAQ {
  id: string;
  createdAt: string;
  updatedAt: string;
  category_id: string;
  question: string;
  answer: string;
  display_order: number;
  status: FAQStatus;
  is_published: boolean;
  views_count: number;
  helpful_count: number;
  not_helpful_count: number;
  helpful_percentage?: number; // Calculated on backend
  created_by: string | null;
  updated_by: string | null;
  category?: FAQCategory;
}

/**
 * FAQ Analytics Action Types
 */
export type FAQAnalyticsAction = 'view' | 'helpful' | 'not_helpful';

// ============================================================================
// Support Ticket Types
// ============================================================================

/**
 * Support Ticket Status Enum
 */
export type SupportTicketStatus =
  | 'open'
  | 'in_progress'
  | 'waiting_user'
  | 'waiting_admin'
  | 'closed'
  | 'resolved';

/**
 * Support Ticket Priority Enum
 */
export type SupportTicketPriority = 'low' | 'medium' | 'high' | 'urgent';

/**
 * Support Ticket
 * Represents a user support ticket
 */
export interface SupportTicket {
  id: string;
  createdAt: string;
  updatedAt: string;
  profile_id: string;
  subject: string;
  status: SupportTicketStatus;
  priority: SupportTicketPriority;
  category: string | null;
  created_by: string;
  assigned_to: string | null;
  closed_at: string | null;
  closed_by: string | null;
  last_message_at: string | null;
  messages?: SupportMessage[];
  message_count?: number; // Calculated on backend
}

// ============================================================================
// Support Message Types
// ============================================================================

/**
 * Support Message Sender Type Enum
 */
export type SupportMessageSenderType = 'user' | 'admin' | 'system';

/**
 * Support Message
 * Represents a message within a support ticket
 */
export interface SupportMessage {
  id: string;
  createdAt: string;
  ticket_id: string;
  sender_id: string;
  sender_type: SupportMessageSenderType;
  message: string;
  is_read: boolean;
  read_at: string | null;
}

// ============================================================================
// API Request/Response Types
// ============================================================================

/**
 * Backend API Response Wrapper
 */
export interface BackendApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    message: string;
    code?: string;
    details?: any;
  };
  meta?: {
    timestamp: string;
    requestId?: string;
  };
}

/**
 * Get FAQs Response
 * Response structure from GET /api/v1/support/faqs
 */
export interface FAQsResponse {
  categories: (FAQCategory & { faqs: FAQ[] })[];
  total_categories: number;
  total_faqs: number;
}

/**
 * Create Ticket Request Parameters
 * Parameters for POST /api/v1/support/tickets
 */
export interface CreateTicketParams {
  email: string;
  subject: string;
  message: string;
  priority: SupportTicketPriority;
  category?: string;
}

/**
 * Send Message Request Parameters
 * Parameters for POST /api/v1/support/tickets/[id]/messages
 */
export interface SendMessageParams {
  email: string;
  message: string;
}

/**
 * Get Tickets Response
 * Response structure from GET /api/v1/support/tickets
 */
export interface GetTicketsResponse {
  tickets: SupportTicket[];
  total: number;
}

/**
 * Get Ticket Messages Response
 * Response structure from GET /api/v1/support/tickets/[id]/messages
 */
export interface GetMessagesResponse {
  messages: SupportMessage[];
  ticket: SupportTicket;
  total: number;
}

// ============================================================================
// UI-Specific Types
// ============================================================================

/**
 * Ticket Filter Type
 * Used for filtering tickets in the ticket list screen
 */
export type TicketFilter = 'all' | 'open' | 'closed';

/**
 * FAQ Category Filter
 * Used for filtering FAQs by category
 */
export interface FAQCategoryFilter {
  id: string | 'all';
  name: string;
}

// ============================================================================
// Color Constants for UI
// ============================================================================

/**
 * Priority Color Mapping
 */
export const PRIORITY_COLORS: Record<SupportTicketPriority, string> = {
  urgent: '#EF4444',   // Red
  high: '#F97316',     // Orange
  medium: '#EAB308',   // Yellow
  low: '#22C55E',      // Green
};

/**
 * Status Color Mapping
 */
export const STATUS_COLORS: Record<SupportTicketStatus, string> = {
  open: '#3B82F6',        // Blue
  in_progress: '#F59E0B', // Amber
  waiting_user: '#EAB308',    // Yellow
  waiting_admin: '#EAB308',   // Yellow
  resolved: '#22C55E',    // Green
  closed: '#6B7280',      // Gray
};

/**
 * Priority Labels (Spanish)
 */
export const PRIORITY_LABELS: Record<SupportTicketPriority, string> = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
  urgent: 'Urgente',
};

/**
 * Status Labels (Spanish)
 */
export const STATUS_LABELS: Record<SupportTicketStatus, string> = {
  open: 'Abierto',
  in_progress: 'En progreso',
  waiting_user: 'Esperando usuario',
  waiting_admin: 'Esperando admin',
  resolved: 'Resuelto',
  closed: 'Cerrado',
};
