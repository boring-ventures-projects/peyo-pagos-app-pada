/**
 * Centralized decimal formatting utilities for Peyo Pagos App
 *
 * Standard Formats:
 * - Display: 1,749.000 (thousands separator: ',', decimal: '.', 3 decimals)
 * - Input: 1749.00 (no thousands separator, decimal: '.', max 2 decimals)
 * - Exception: BOB uses 2 decimals everywhere
 */

// ============================================================================
// CONSTANTS
// ============================================================================

/**
 * Decimal precision for display purposes
 */
export const DISPLAY_DECIMALS = {
  BOB: 2,
  default: 3,
} as const;

/**
 * Maximum decimal places allowed in user input
 */
export const INPUT_MAX_DECIMALS = {
  BOB: 2,
  default: 2,
} as const;

/**
 * Supported currency codes
 */
type SupportedCurrency = 'BOB' | 'USDC' | 'USDT' | 'USD' | 'EUR' | 'MXN' | 'BRL' | string;

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Get the number of decimals to display for a given currency
 */
function getDisplayDecimals(currency?: string): number {
  if (!currency) return DISPLAY_DECIMALS.default;

  const upperCurrency = currency.toUpperCase();
  if (upperCurrency === 'BOB') return DISPLAY_DECIMALS.BOB;

  return DISPLAY_DECIMALS.default;
}

/**
 * Get the maximum number of decimals allowed in input for a given currency
 */
function getInputMaxDecimals(currency?: string): number {
  if (!currency) return INPUT_MAX_DECIMALS.default;

  const upperCurrency = currency.toUpperCase();
  if (upperCurrency === 'BOB') return INPUT_MAX_DECIMALS.BOB;

  return INPUT_MAX_DECIMALS.default;
}

/**
 * Safely convert value to number
 */
function toNumber(value: string | number): number {
  if (typeof value === 'number') return value;

  // Remove any formatting characters
  const cleaned = value.replace(/[^0-9.-]/g, '');
  const num = parseFloat(cleaned);

  return isNaN(num) ? 0 : num;
}

// ============================================================================
// DISPLAY FORMATTING
// ============================================================================

/**
 * Format amount for display with thousands separator and consistent decimal places
 *
 * @param amount - The amount to format (string or number)
 * @param currency - Currency code (optional, affects decimal precision)
 * @param options - Additional formatting options
 *
 * @returns Formatted string (e.g., "1,749.000" or "15,132.12" for BOB)
 *
 * @example
 * formatAmountDisplay(1749.5) // "1,749.500"
 * formatAmountDisplay(1749.5, 'BOB') // "1,749.50"
 * formatAmountDisplay('15132.123456') // "15,132.123"
 * formatAmountDisplay(15132.123456, 'BOB') // "15,132.12"
 */
export function formatAmountDisplay(
  amount: string | number,
  currency?: SupportedCurrency,
  options?: {
    locale?: string;
    minimumFractionDigits?: number;
    maximumFractionDigits?: number;
  }
): string {
  const numAmount = toNumber(amount);
  const decimals = getDisplayDecimals(currency);

  return new Intl.NumberFormat(options?.locale || 'en-US', {
    minimumFractionDigits: options?.minimumFractionDigits ?? decimals,
    maximumFractionDigits: options?.maximumFractionDigits ?? decimals,
    useGrouping: true, // Enable thousands separator
  }).format(numAmount);
}

/**
 * Format balance for display (alias for formatAmountDisplay)
 *
 * @example
 * formatBalance(1749.5, 'USDC') // "1,749.500"
 * formatBalance(1749.5, 'BOB') // "1,749.50"
 */
export function formatBalance(
  balance: string | number,
  currency?: SupportedCurrency
): string {
  return formatAmountDisplay(balance, currency);
}

/**
 * Format fee amount for display (uses same format as amounts)
 *
 * @example
 * formatFee(0.123) // "0.123"
 * formatFee(0.1, 'BOB') // "0.10"
 */
export function formatFee(
  fee: string | number,
  currency?: SupportedCurrency
): string {
  return formatAmountDisplay(fee, currency);
}

/**
 * Format currency amount with currency symbol
 *
 * @param amount - The amount to format
 * @param currency - Currency code (e.g., 'USD', 'BOB', 'USDC')
 * @param options - Additional options
 *
 * @returns Formatted string with currency (e.g., "$1,749.50" or "1,749.500 USDC")
 *
 * @example
 * formatCurrencyAmount(1749.5, 'USD') // "$1,749.50"
 * formatCurrencyAmount(1749.5, 'BOB') // "Bs. 1,749.50"
 * formatCurrencyAmount(1749.5, 'USDC') // "1,749.500 USDC"
 */
export function formatCurrencyAmount(
  amount: string | number,
  currency: SupportedCurrency,
  options?: {
    showSymbol?: boolean;
    locale?: string;
  }
): string {
  const numAmount = toNumber(amount);
  const decimals = getDisplayDecimals(currency);
  const upperCurrency = currency.toUpperCase();

  // For crypto currencies (USDC, USDT), append currency code
  if (['USDC', 'USDT'].includes(upperCurrency)) {
    const formatted = formatAmountDisplay(amount, currency, { locale: options?.locale });
    return options?.showSymbol !== false ? `${formatted} ${upperCurrency}` : formatted;
  }

  // For fiat currencies, use Intl.NumberFormat with currency style
  try {
    return new Intl.NumberFormat(options?.locale || 'en-US', {
      style: 'currency',
      currency: upperCurrency,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(numAmount);
  } catch (error) {
    // Fallback if currency is not supported
    const formatted = formatAmountDisplay(amount, currency, { locale: options?.locale });
    return options?.showSymbol !== false ? `${formatted} ${upperCurrency}` : formatted;
  }
}

// ============================================================================
// INPUT FORMATTING & VALIDATION
// ============================================================================

/**
 * Format and sanitize user input for amount fields
 * Removes invalid characters and enforces decimal limits
 *
 * @param value - The raw input value from user
 * @param currency - Currency code (optional, affects max decimals)
 *
 * @returns Sanitized input string (e.g., "1749.00")
 *
 * @example
 * formatAmountInput("1,749.50") // "1749.50"
 * formatAmountInput("1749.123") // "1749.12" (limited to 2 decimals)
 * formatAmountInput("abc123.45def") // "123.45"
 * formatAmountInput("1749,50") // "1749.50" (comma converted to period)
 */
export function formatAmountInput(
  value: string,
  currency?: SupportedCurrency
): string {
  // Convert comma to period for iOS/international keyboard compatibility
  let cleaned = value.replace(/,/g, '.');

  // Remove all characters except numbers and period
  cleaned = cleaned.replace(/[^0-9.]/g, '');

  // Handle multiple periods - keep only the first one
  const parts = cleaned.split('.');
  if (parts.length > 2) {
    cleaned = parts[0] + '.' + parts.slice(1).join('');
  }

  // Enforce maximum decimal places
  if (parts.length === 2) {
    const maxDecimals = getInputMaxDecimals(currency);
    const decimalPart = parts[1].slice(0, maxDecimals);
    cleaned = parts[0] + '.' + decimalPart;
  }

  return cleaned;
}

/**
 * Validate if an amount input is valid
 *
 * @param value - The input value to validate
 * @param currency - Currency code (optional)
 *
 * @returns true if valid, false otherwise
 *
 * @example
 * isValidAmountInput("1749.50") // true
 * isValidAmountInput("1749.") // true (trailing period allowed during typing)
 * isValidAmountInput("abc") // false
 * isValidAmountInput("") // false
 */
export function isValidAmountInput(
  value: string,
  currency?: SupportedCurrency
): boolean {
  if (!value || value === '') return false;

  const formatted = formatAmountInput(value, currency);

  // Allow trailing period during typing
  if (value.endsWith('.')) return formatted + '.' === value || formatted === value;

  return formatted === value;
}

/**
 * Parse user input to a number, handling commas and invalid characters
 *
 * @param input - The input string from user
 *
 * @returns Parsed number, or null if invalid
 *
 * @example
 * parseAmountInput("1,749.50") // 1749.50
 * parseAmountInput("1749.50") // 1749.50
 * parseAmountInput("abc") // null
 * parseAmountInput("") // null
 */
export function parseAmountInput(input: string): number | null {
  if (!input || input === '') return null;

  // Remove any formatting (commas, spaces)
  const cleaned = input.replace(/[^0-9.-]/g, '');
  const num = parseFloat(cleaned);

  return isNaN(num) ? null : num;
}

// ============================================================================
// COMPARISON & VALIDATION
// ============================================================================

/**
 * Compare two amounts for equality with proper decimal precision
 *
 * @param amount1 - First amount
 * @param amount2 - Second amount
 * @param tolerance - Tolerance for comparison (default: 0.0001)
 *
 * @returns true if amounts are equal within tolerance
 *
 * @example
 * areAmountsEqual(1749.50, 1749.500001) // true
 * areAmountsEqual("1749.50", 1749.5) // true
 */
export function areAmountsEqual(
  amount1: string | number,
  amount2: string | number,
  tolerance: number = 0.0001
): boolean {
  const num1 = toNumber(amount1);
  const num2 = toNumber(amount2);

  return Math.abs(num1 - num2) < tolerance;
}

/**
 * Check if amount is greater than zero
 *
 * @param amount - Amount to check
 *
 * @returns true if amount > 0
 */
export function isPositiveAmount(amount: string | number): boolean {
  return toNumber(amount) > 0;
}

/**
 * Check if amount is within a valid range
 *
 * @param amount - Amount to check
 * @param min - Minimum allowed value (inclusive)
 * @param max - Maximum allowed value (inclusive)
 *
 * @returns true if amount is within range
 */
export function isAmountInRange(
  amount: string | number,
  min: number,
  max: number
): boolean {
  const num = toNumber(amount);
  return num >= min && num <= max;
}

// ============================================================================
// CONVERSION & CALCULATION
// ============================================================================

/**
 * Round amount to the appropriate number of decimals for a currency
 *
 * @param amount - Amount to round
 * @param currency - Currency code
 *
 * @returns Rounded number
 *
 * @example
 * roundAmount(1749.5678, 'USDC') // 1749.568 (3 decimals)
 * roundAmount(1749.5678, 'BOB') // 1749.57 (2 decimals)
 */
export function roundAmount(
  amount: string | number,
  currency?: SupportedCurrency
): number {
  const num = toNumber(amount);
  const decimals = getDisplayDecimals(currency);
  const multiplier = Math.pow(10, decimals);

  return Math.round(num * multiplier) / multiplier;
}

/**
 * Convert amount to fixed decimal string (for API requests)
 *
 * @param amount - Amount to convert
 * @param decimals - Number of decimal places (optional, uses currency default)
 * @param currency - Currency code (optional)
 *
 * @returns String with fixed decimals (e.g., "1749.500")
 *
 * @example
 * toFixedAmount(1749.5) // "1749.500"
 * toFixedAmount(1749.5, 2) // "1749.50"
 * toFixedAmount(1749.5, undefined, 'BOB') // "1749.50"
 */
export function toFixedAmount(
  amount: string | number,
  decimals?: number,
  currency?: SupportedCurrency
): string {
  const num = toNumber(amount);
  const fixedDecimals = decimals ?? getDisplayDecimals(currency);

  return num.toFixed(fixedDecimals);
}

// ============================================================================
// LEGACY COMPATIBILITY (for gradual migration)
// ============================================================================

/**
 * @deprecated Use formatAmountDisplay() instead
 * Legacy compatibility wrapper
 */
export function formatCurrency(amount: number, currency: string = 'USD'): string {
  console.warn('formatCurrency() is deprecated. Use formatCurrencyAmount() instead.');
  return formatCurrencyAmount(amount, currency);
}
