/**
 * Bridge API Error Translation Utility
 * 
 * Translates Bridge API error messages to user-friendly Spanish messages
 */

interface BridgeErrorMapping {
  pattern: RegExp;
  spanishMessage: string;
}

interface BridgeErrorResponse {
  code?: string;
  message?: string;
  source?: {
    key?: Record<string, string | string[]>;
    location?: string;
  };
}

// Field-specific error translations for Bridge API validation errors
const FIELD_ERROR_TRANSLATIONS: Record<string, string> = {
  // IBAN related errors
  iban: 'El IBAN ingresado no es válido',
  'iban.invalid': 'El IBAN ingresado no es válido',
  'iban.required': 'El IBAN es requerido',
  'iban.format': 'El formato del IBAN no es correcto',
  'iban.checksum': 'El IBAN tiene un código de verificación incorrecto',
  'iban.country': 'El país del IBAN no es válido',
  'iban.length': 'La longitud del IBAN no es correcta',

  // BIC/SWIFT related errors
  bic: 'El código BIC/SWIFT no es válido',
  'bic.invalid': 'El código BIC/SWIFT no es válido',
  'bic.required': 'El código BIC/SWIFT es requerido',
  'bic.format': 'El formato del código BIC/SWIFT no es correcto',
  'bic.length': 'La longitud del código BIC/SWIFT no es correcta',

  // US Account related errors
  'account.account_number': 'El número de cuenta no es válido',
  'account.routing_number': 'El routing number no es válido',
  'account_number': 'El número de cuenta no es válido',
  'routing_number': 'El routing number no es válido',
  'routing_number.invalid': 'El routing number proporcionado no es válido',
  'routing_number.format': 'El formato del routing number no es correcto',
  'account_number.invalid': 'El número de cuenta proporcionado no es válido',
  'account_number.format': 'El formato del número de cuenta no es correcto',

  // CLABE related errors (Mexico)
  clabe: 'El número CLABE no es válido',
  'clabe.invalid': 'El número CLABE no es válido',
  'clabe.required': 'El número CLABE es requerido',
  'clabe.format': 'El formato del número CLABE no es correcto',
  'clabe.length': 'El número CLABE debe tener exactamente 18 dígitos',
  'clabe.checksum': 'El número CLABE tiene un dígito verificador incorrecto',

  // Bank related errors
  bank_name: 'El nombre del banco no es válido',
  'bank_name.required': 'El nombre del banco es requerido',
  'bank_country': 'El país del banco no es válido',
  'bank_country.required': 'El país del banco es requerido',
  'bank_country.invalid': 'El código de país del banco no es válido',

  // Account owner related errors
  account_owner_name: 'El nombre del titular de la cuenta no es válido',
  'account_owner_name.required': 'El nombre del titular de la cuenta es requerido',
  account_holder_name: 'El nombre del titular de la cuenta no es válido',
  'account_holder_name.required': 'El nombre del titular de la cuenta es requerido',
  first_name: 'El nombre no es válido',
  'first_name.required': 'El nombre es requerido',
  last_name: 'El apellido no es válido',
  'last_name.required': 'El apellido es requerido',

  // Address related errors
  'address.street_line_1': 'La dirección de la calle es requerida',
  'address.city': 'La ciudad es requerida',
  'address.state': 'El estado/provincia es requerido',
  'address.postal_code': 'El código postal no es válido',
  'address.country': 'El país de la dirección no es válido',

  // Currency related errors
  currency: 'La moneda especificada no es válida',
  'currency.invalid': 'La moneda especificada no es válida',
  'currency.not_supported': 'La moneda especificada no está soportada',

  // Account type errors
  account_type: 'Habilitando SPEI automáticamente para cuentas mexicanas...',
  'account_type.invalid': 'El tipo de cuenta especificado no es válido',
  'account_owner_type': 'El tipo de titular de cuenta no es válido',

  // Generic field errors
  required: 'Este campo es requerido',
  invalid: 'El valor proporcionado no es válido',
  format: 'El formato no es correcto',
  length: 'La longitud no es correcta',
};

const BRIDGE_ERROR_MAPPINGS: BridgeErrorMapping[] = [
  {
    pattern: /missing.*required.*endorsements/i,
    spanishMessage: 'Habilitando permisos requeridos automáticamente... Por favor espera un momento.'
  },
  {
    pattern: /spei.*endorsement.*required/i,
    spanishMessage: 'Para agregar cuentas mexicanas (CLABE), tu cuenta necesita estar habilitada para SPEI. Contacta a soporte para activar este servicio.'
  },
  {
    pattern: /endorsement.*required/i,
    spanishMessage: 'Tu cuenta requiere permisos adicionales. Contacta a soporte para habilitar esta funcionalidad.'
  },
  {
    pattern: /external account.*same information.*already.*added/i,
    spanishMessage: 'Ya existe una cuenta bancaria con la misma información para este cliente'
  },
  {
    pattern: /duplicate.*external.*account/i,
    spanishMessage: 'Ya existe una cuenta bancaria con estos datos'
  },
  {
    pattern: /invalid.*routing.*number/i,
    spanishMessage: 'El routing number proporcionado no es válido'
  },
  {
    pattern: /invalid.*account.*number/i,
    spanishMessage: 'El número de cuenta proporcionado no es válido'
  },
  {
    pattern: /invalid.*iban/i,
    spanishMessage: 'El IBAN proporcionado no es válido'
  },
  {
    pattern: /invalid.*bic/i,
    spanishMessage: 'El código BIC/SWIFT proporcionado no es válido'
  },
  {
    pattern: /invalid.*clabe/i,
    spanishMessage: 'El número CLABE proporcionado no es válido'
  },
  {
    pattern: /bank.*not.*supported/i,
    spanishMessage: 'Este banco no está soportado en el destino seleccionado'
  },
  {
    pattern: /country.*not.*supported/i,
    spanishMessage: 'Este país no está soportado para cuentas bancarias'
  },
  {
    pattern: /customer.*not.*found/i,
    spanishMessage: 'Cliente no encontrado. Complete su verificación KYC primero'
  },
  {
    pattern: /kyc.*not.*approved/i,
    spanishMessage: 'Su verificación KYC debe estar aprobada para agregar cuentas bancarias'
  },
  {
    pattern: /invalid.*currency/i,
    spanishMessage: 'La moneda especificada no es válida para este tipo de cuenta'
  },
  {
    pattern: /rate.*limit.*exceeded/i,
    spanishMessage: 'Demasiados intentos. Espere unos minutos antes de intentar nuevamente'
  },
  {
    pattern: /insufficient.*permissions/i,
    spanishMessage: 'No tiene permisos para realizar esta operación'
  },
  {
    pattern: /service.*unavailable/i,
    spanishMessage: 'El servicio no está disponible temporalmente. Inténtelo más tarde'
  },
  {
    pattern: /timeout/i,
    spanishMessage: 'La operación tardó demasiado tiempo. Inténtelo nuevamente'
  },
  {
    pattern: /network.*error/i,
    spanishMessage: 'Error de conexión. Verifique su conexión a internet'
  }
];

/**
 * Extracts and translates field-specific validation errors from Bridge API source field
 */
export function extractFieldErrors(errorResponse: BridgeErrorResponse): string[] {
  const fieldErrors: string[] = [];
  
  if (!errorResponse.source?.key) {
    return fieldErrors;
  }

  for (const [fieldName, errorValue] of Object.entries(errorResponse.source.key)) {
    if (typeof errorValue === 'string') {
      // Single error for this field
      const translatedError = translateFieldError(fieldName, errorValue);
      if (translatedError) {
        fieldErrors.push(translatedError);
      }
    } else if (Array.isArray(errorValue)) {
      // Multiple errors for this field
      for (const singleError of errorValue) {
        const translatedError = translateFieldError(fieldName, singleError);
        if (translatedError) {
          fieldErrors.push(translatedError);
        }
      }
    }
  }

  return fieldErrors;
}

/**
 * Translates a specific field error to Spanish
 */
function translateFieldError(fieldName: string, errorValue: string): string | null {
  // Try exact field.error match first
  const exactMatch = FIELD_ERROR_TRANSLATIONS[`${fieldName}.${errorValue}`];
  if (exactMatch) {
    console.log(`🔄 Translated field error: ${fieldName}.${errorValue} -> ${exactMatch}`);
    return exactMatch;
  }

  // Try field name match
  const fieldMatch = FIELD_ERROR_TRANSLATIONS[fieldName];
  if (fieldMatch) {
    console.log(`🔄 Translated field error: ${fieldName} -> ${fieldMatch}`);
    return fieldMatch;
  }

  // Try generic error type match
  const genericMatch = FIELD_ERROR_TRANSLATIONS[errorValue];
  if (genericMatch) {
    console.log(`🔄 Translated field error: ${errorValue} -> ${genericMatch}`);
    return `${genericMatch} (${fieldName})`;
  }

  // Try to extract meaningful info from error string
  if (errorValue.includes('invalid')) {
    return `El campo ${fieldName} no es válido`;
  }
  if (errorValue.includes('required')) {
    return `El campo ${fieldName} es requerido`;
  }
  if (errorValue.includes('format')) {
    return `El formato del campo ${fieldName} no es correcto`;
  }
  if (errorValue.includes('length')) {
    return `La longitud del campo ${fieldName} no es correcta`;
  }

  // Log untranslated field errors for future improvement
  console.warn(`⚠️ Untranslated field error: ${fieldName} -> ${errorValue}`);
  return `Error en ${fieldName}: ${errorValue}`;
}

/**
 * Translates Bridge API error messages to Spanish user-friendly messages
 */
export function translateBridgeError(error: string | undefined): string {
  if (!error) {
    return 'Ocurrió un error desconocido';
  }

  // Check if error is already in Spanish (avoid re-translating)
  const spanishIndicators = ['ya existe', 'cuenta bancaria', 'no se pudo', 'requerido', 'válido', 'inténtelo'];
  const isAlreadySpanish = spanishIndicators.some(indicator => error.toLowerCase().includes(indicator));

  if (isAlreadySpanish) {
    console.log('✅ Error already in Spanish, returning as-is:', error);
    return error;
  }

  // Try to match against known error patterns
  for (const mapping of BRIDGE_ERROR_MAPPINGS) {
    if (mapping.pattern.test(error)) {
      console.log('🔄 Translated Bridge error:', error, '->', mapping.spanishMessage);
      return mapping.spanishMessage;
    }
  }

  // If it's an HTTP error code, provide a generic message
  if (error.includes('HTTP 400')) {
    return 'Los datos proporcionados no son válidos';
  }
  if (error.includes('HTTP 401')) {
    return 'Error de autenticación. Inicie sesión nuevamente';
  }
  if (error.includes('HTTP 403')) {
    return 'No tiene permisos para realizar esta operación';
  }
  if (error.includes('HTTP 404')) {
    return 'El recurso solicitado no fue encontrado';
  }
  if (error.includes('HTTP 409')) {
    return 'Ya existe un registro con la misma información';
  }
  if (error.includes('HTTP 422')) {
    return 'Los datos proporcionados no pudieron ser procesados';
  }
  if (error.includes('HTTP 429')) {
    return 'Demasiados intentos. Espere unos minutos antes de intentar nuevamente';
  }
  if (error.includes('HTTP 5')) {
    return 'Error del servidor. Inténtelo más tarde';
  }

  // Log untranslated errors for future improvement
  console.warn('⚠️ Untranslated Bridge error:', error);

  // Return a generic but helpful message
  return 'No se pudo completar la operación. Verifique los datos e inténtelo nuevamente';
}

/**
 * Extracts the actual error message from various error formats
 */
export function extractErrorMessage(error: unknown): string {
  if (typeof error === 'string') {
    return error;
  }
  
  if (error instanceof Error) {
    return error.message;
  }
  
  if (error && typeof error === 'object') {
    // Handle Bridge API error format
    if ('message' in error && typeof (error as any).message === 'string') {
      return (error as any).message;
    }
    
    // Handle other error formats
    if ('error' in error && typeof (error as any).error === 'string') {
      return (error as any).error;
    }
  }
  
  return 'Error desconocido';
}

/**
 * Main function to handle Bridge errors - extracts and translates with field-specific details
 */
export function handleBridgeError(error: unknown, fullErrorResponse?: any): string {
  // If we have a full error response, try to extract field-specific errors first
  if (fullErrorResponse && typeof fullErrorResponse === 'object') {
    // Check if there's a Bridge error code in the details
    if (fullErrorResponse.details && typeof fullErrorResponse.details === 'object') {
      const details = fullErrorResponse.details;

      // Check for Bridge error code
      if (details.code) {
        console.log('🔍 Found Bridge error code in details:', details.code);

        // Try to translate the error code or message
        const bridgeMessage = details.message || details.error || '';
        const translated = translateBridgeError(bridgeMessage);

        // If we got a translation different from the generic message, use it
        if (translated !== 'No se pudo completar la operación. Verifique los datos e inténtelo nuevamente') {
          console.log('🔄 Translated from details:', bridgeMessage, '->', translated);
          return translated;
        }

        // Also try translating the code itself
        const codeTranslated = translateBridgeError(details.code);
        if (codeTranslated !== 'No se pudo completar la operación. Verifique los datos e inténtelo nuevamente') {
          console.log('🔄 Translated from code:', details.code, '->', codeTranslated);
          return codeTranslated;
        }
      }

      // Check for error message in details
      if (details.error && typeof details.error === 'string') {
        const translated = translateBridgeError(details.error);
        if (translated !== 'No se pudo completar la operación. Verifique los datos e inténtelo nuevamente') {
          console.log('🔄 Translated from details.error:', details.error, '->', translated);
          return translated;
        }
      }
    }

    // Check for field-specific errors
    const fieldErrors = extractFieldErrors(fullErrorResponse as BridgeErrorResponse);

    if (fieldErrors.length > 0) {
      // Join multiple field errors with line breaks
      const combinedMessage = fieldErrors.join('\n• ');
      console.log('🔄 Using field-specific error translation:', combinedMessage);
      return `• ${combinedMessage}`;
    }

    // Check if there's an error or message field directly in fullErrorResponse
    if (fullErrorResponse.error && typeof fullErrorResponse.error === 'string') {
      const translated = translateBridgeError(fullErrorResponse.error);
      if (translated !== 'No se pudo completar la operación. Verifique los datos e inténtelo nuevamente') {
        console.log('🔄 Translated from fullErrorResponse.error:', fullErrorResponse.error, '->', translated);
        return translated;
      }
    }

    // Log the full response for debugging if no translation found
    console.log('🔍 Full Bridge error response (no specific translation found):', fullErrorResponse);
  }

  // Fall back to generic error message translation
  const rawMessage = extractErrorMessage(error);
  return translateBridgeError(rawMessage);
}

/**
 * Legacy function for backward compatibility - extracts and translates basic errors
 */
export function handleBridgeErrorLegacy(error: unknown): string {
  const rawMessage = extractErrorMessage(error);
  return translateBridgeError(rawMessage);
}