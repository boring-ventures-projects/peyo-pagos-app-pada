/**
 * Statement Generator Utility
 * 
 * Generates professional PDF and CSV statements for transfer history.
 * Includes Peyo branding and comprehensive transaction details.
 */

import * as Print from 'expo-print';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { TransferDisplay } from '@/app/store/transferHistoryStore';

export interface StatementOptions {
  transfers: TransferDisplay[];
  userInfo: {
    name: string;
    email: string;
    customerId?: string;
  };
  dateRange: {
    from: Date;
    to: Date;
  };
  currency?: string;
  statementType: 'all' | 'incoming' | 'outgoing';
}

export interface StatementResult {
  success: boolean;
  uri?: string;
  error?: string;
}

/**
 * Format currency values with proper decimal places
 */
function formatCurrency(amount: string, currency: string): string {
  const numAmount = parseFloat(amount);
  if (isNaN(numAmount)) return `${amount} ${currency}`;
  
  const decimals = ['BTC', 'ETH', 'SOL'].includes(currency.toUpperCase()) ? 6 : 2;
  return `${numAmount.toFixed(decimals)} ${currency.toUpperCase()}`;
}

/**
 * Format date to localized string
 */
function formatDate(date: string | Date): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  return dateObj.toLocaleDateString('es-ES', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/**
 * Calculate statement summary
 */
function calculateSummary(transfers: TransferDisplay[]) {
  let totalIncoming = 0;
  let totalOutgoing = 0;
  let totalFees = 0;
  
  const currencyTotals: Record<string, { incoming: number; outgoing: number }> = {};
  
  transfers.forEach(transfer => {
    const amount = parseFloat(transfer.amount) || 0;
    const currency = transfer.currency.toUpperCase();
    
    if (!currencyTotals[currency]) {
      currencyTotals[currency] = { incoming: 0, outgoing: 0 };
    }
    
    if (transfer.direction === 'incoming') {
      totalIncoming += amount;
      currencyTotals[currency].incoming += amount;
    } else if (transfer.direction === 'outgoing') {
      totalOutgoing += amount;
      currencyTotals[currency].outgoing += amount;
    }
  });
  
  return {
    totalIncoming,
    totalOutgoing,
    totalFees,
    currencyTotals,
    transactionCount: transfers.length,
  };
}

/**
 * Generate HTML for PDF statement
 */
function generatePDFHTML(options: StatementOptions): string {
  const { transfers, userInfo, dateRange, statementType } = options;
  const summary = calculateSummary(transfers);

  // Base64 encoded Peyo logo
  const peyoLogoBase64 = "data:image/png;base64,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";
  
  return `
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Estado de Cuenta - Peyo Pagos</title>
      <style>
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          font-size: 12px;
          line-height: 1.4;
          color: #333;
          background: #fff;
          padding: 0 40px;
          max-width: 1200px;
          margin: 0 auto;
        }
        
        .header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 20px 0;
          border-bottom: 2px solid #0070F3;
          margin-bottom: 30px;
        }
        
        .logo {
          font-size: 28px;
          font-weight: bold;
          color: #0070F3;
        }
        
        .company-info {
          text-align: right;
          color: #666;
        }
        
        .company-info h3 {
          color: #333;
          margin-bottom: 5px;
        }
        
        .statement-title {
          text-align: center;
          margin-bottom: 30px;
        }
        
        .statement-title h1 {
          font-size: 24px;
          color: #333;
          margin-bottom: 10px;
        }
        
        .statement-title p {
          color: #666;
          font-size: 14px;
        }
        
        .user-info {
          display: flex;
          justify-content: space-between;
          margin-bottom: 30px;
          padding: 15px;
          background-color: #f8f9fa;
          border-radius: 8px;
        }
        
        .user-info div {
          flex: 1;
        }
        
        .user-info h3 {
          color: #333;
          margin-bottom: 5px;
          font-size: 14px;
        }
        
        .summary {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 20px;
          margin-bottom: 30px;
        }
        
        .summary-card {
          padding: 15px;
          border-radius: 8px;
          border: 1px solid #e0e0e0;
        }
        
        .summary-card h4 {
          color: #666;
          font-size: 12px;
          margin-bottom: 8px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        
        .summary-card .value {
          font-size: 18px;
          font-weight: bold;
          color: #333;
        }
        
        .summary-card.incoming .value {
          color: #10B981;
        }
        
        .summary-card.outgoing .value {
          color: #EF4444;
        }
        
        .transactions-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 30px;
        }
        
        .transactions-table th,
        .transactions-table td {
          padding: 12px 8px;
          text-align: left;
          border-bottom: 1px solid #e0e0e0;
        }
        
        .transactions-table th {
          background-color: #f8f9fa;
          font-weight: 600;
          color: #333;
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        
        .transactions-table td {
          font-size: 11px;
        }
        
        .amount-incoming {
          color: #10B981;
          font-weight: 600;
        }
        
        .amount-outgoing {
          color: #EF4444;
          font-weight: 600;
        }
        
        .status-completed {
          background-color: #D1FAE5;
          color: #065F46;
          padding: 2px 6px;
          border-radius: 4px;
          font-size: 10px;
          font-weight: 500;
        }
        
        .status-pending {
          background-color: #FEF3C7;
          color: #92400E;
          padding: 2px 6px;
          border-radius: 4px;
          font-size: 10px;
          font-weight: 500;
        }
        
        .status-failed {
          background-color: #FEE2E2;
          color: #991B1B;
          padding: 2px 6px;
          border-radius: 4px;
          font-size: 10px;
          font-weight: 500;
        }
        
        .footer {
          margin-top: 40px;
          padding-top: 20px;
          border-top: 1px solid #e0e0e0;
          text-align: center;
          color: #666;
          font-size: 10px;
        }
        
        .footer p {
          margin-bottom: 5px;
        }
        
        @media print {
          body {
            font-size: 11px;
          }
          
          .header {
            margin-bottom: 20px;
          }
          
          .summary {
            margin-bottom: 20px;
          }
          
          .transactions-table th,
          .transactions-table td {
            padding: 8px 6px;
          }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="logo">
          <img src="${peyoLogoBase64}" alt="Peyo Logo" style="height: 60px; width: auto;" />
        </div>
        <div class="company-info">
          <h3>Peyo Pagos</h3>
          <p>Servicios Financieros Digitales</p>
          <p>Bolivia</p>
        </div>
      </div>
      
      <div class="statement-title">
        <h1>Estado de Cuenta de Transferencias</h1>
        <p>Período: ${formatDate(dateRange.from)} - ${formatDate(dateRange.to)}</p>
      </div>
      
      <div class="user-info">
        <div>
          <h3>Información del Cliente</h3>
          <p><strong>Nombre:</strong> ${userInfo.name}</p>
          <p><strong>Email:</strong> ${userInfo.email}</p>
          ${userInfo.customerId ? `<p><strong>ID Cliente:</strong> ${userInfo.customerId}</p>` : ''}
        </div>
        <div>
          <h3>Información del Reporte</h3>
          <p><strong>Fecha de generación:</strong> ${formatDate(new Date())}</p>
          <p><strong>Tipo de reporte:</strong> ${statementType === 'all' ? 'Todas las transferencias' : statementType === 'incoming' ? 'Transferencias recibidas' : 'Transferencias enviadas'}</p>
          <p><strong>Total de transacciones:</strong> ${transfers.length}</p>
        </div>
      </div>
      
      <div class="summary">
        <div class="summary-card incoming">
          <h4>Total Recibido</h4>
          <div class="value">+${summary.totalIncoming.toFixed(3)} USD</div>
        </div>
        <div class="summary-card outgoing">
          <h4>Total Enviado</h4>
          <div class="value">-${summary.totalOutgoing.toFixed(3)} USD</div>
        </div>
        <div class="summary-card">
          <h4>Transacciones</h4>
          <div class="value">${summary.transactionCount}</div>
        </div>
        <div class="summary-card">
          <h4>Balance Neto</h4>
          <div class="value">${(summary.totalIncoming - summary.totalOutgoing).toFixed(3)} USD</div>
        </div>
      </div>
      
      <table class="transactions-table">
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Descripción</th>
            <th>Contraparte</th>
            <th>Tipo</th>
            <th>Moneda</th>
            <th>Monto</th>
            <th>Estado</th>
            <th>ID Transacción</th>
          </tr>
        </thead>
        <tbody>
          ${transfers.map(transfer => `
            <tr>
              <td>${transfer.formattedDate}</td>
              <td>${transfer.description || 'Transferencia'}</td>
              <td>${transfer.counterparty || 'N/A'}</td>
              <td>${transfer.direction === 'incoming' ? 'Recibida' : transfer.direction === 'outgoing' ? 'Enviada' : 'Interna'}</td>
              <td>${transfer.currency.toUpperCase()}</td>
              <td class="${transfer.direction === 'incoming' ? 'amount-incoming' : 'amount-outgoing'}">
                ${transfer.direction === 'incoming' ? '+' : '-'}${formatCurrency(transfer.amount, transfer.currency)}
              </td>
              <td>
                <span class="status-${transfer.status.toLowerCase()}">${transfer.statusText}</span>
              </td>
              <td style="font-family: monospace; font-size: 8px; word-break: break-all; max-width: 150px;">${transfer.id}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      
      <div class="footer">
        <p><strong>Peyo Pagos</strong> - Servicios Financieros Digitales</p>
        <p>Este documento es un resumen de sus transacciones y no constituye un documento legal oficial.</p>
        <p>Para consultas, contacte a soporte@peyopagos.com</p>
        <p>Generado el ${new Date().toLocaleDateString('es-ES')} a las ${new Date().toLocaleTimeString('es-ES')}</p>
      </div>
    </body>
    </html>
  `;
}

/**
 * Generate CSV content for statement
 */
function generateCSV(options: StatementOptions): string {
  const { transfers, userInfo, dateRange } = options;
  
  const headers = [
    'Fecha',
    'Descripción',
    'Contraparte',
    'Dirección',
    'Tipo de Transferencia',
    'Moneda Origen',
    'Moneda Destino',
    'Monto',
    'Estado',
    'Cadena de Origen',
    'Cadena de Destino',
    'ID Transacción',
    'Fecha de Creación (ISO)',
  ];
  
  const csvContent = [
    // Header with metadata
    `Estado de Cuenta de Transferencias - Peyo Pagos`,
    `Cliente: ${userInfo.name}`,
    `Email: ${userInfo.email}`,
    `${userInfo.customerId ? `ID Cliente: ${userInfo.customerId}` : ''}`,
    `Período: ${formatDate(dateRange.from)} - ${formatDate(dateRange.to)}`,
    `Generado: ${new Date().toLocaleDateString('es-ES')} ${new Date().toLocaleTimeString('es-ES')}`,
    `Total de Transacciones: ${transfers.length}`,
    '', // Empty line
    
    // CSV headers
    headers.join(','),
    
    // Data rows
    ...transfers.map(transfer => [
      `"${transfer.formattedDate}"`,
      `"${(transfer.description || 'Transferencia').replace(/"/g, '""')}"`,
      `"${(transfer.counterparty || 'N/A').replace(/"/g, '""')}"`,
      `"${transfer.direction === 'incoming' ? 'Recibida' : transfer.direction === 'outgoing' ? 'Enviada' : 'Interna'}"`,
      `"${transfer.source.replace('_', ' ').toUpperCase()}"`,
      `"${transfer.sourceCurrency.toUpperCase()}"`,
      `"${transfer.destinationCurrency.toUpperCase()}"`,
      `"${formatCurrency(transfer.amount, transfer.currency)}"`,
      `"${transfer.statusText}"`,
      `"${transfer.raw_data?.source_payment_rail || 'N/A'}"`,
      `"${transfer.raw_data?.destination_payment_rail || 'N/A'}"`,
      `"${transfer.id}"`,
      `"${transfer.created_at}"`,
    ].join(',')),
  ].join('\n');
  
  return csvContent;
}

/**
 * Generate PDF statement
 */
export async function generatePDFStatement(options: StatementOptions): Promise<StatementResult> {
  try {
    const html = generatePDFHTML(options);
    
    const { uri } = await Print.printToFileAsync({
      html,
      base64: false,
      margins: {
        left: 20,
        top: 20,
        right: 20,
        bottom: 20,
      },
    });
    
    return { success: true, uri };
  } catch (error) {
    console.error('Error generating PDF statement:', error);
    return { 
      success: false, 
      error: `Error generando PDF: ${error instanceof Error ? error.message : 'Error desconocido'}` 
    };
  }
}

/**
 * Generate CSV statement
 */
export async function generateCSVStatement(options: StatementOptions): Promise<StatementResult> {
  try {
    const csvContent = generateCSV(options);
    const filename = `estado_cuenta_${options.dateRange.from.toISOString().split('T')[0]}_${options.dateRange.to.toISOString().split('T')[0]}.csv`;
    const fileUri = `${(FileSystem as any).documentDirectory}${filename}`;

    await FileSystem.writeAsStringAsync(fileUri, csvContent, {
      encoding: (FileSystem as any).EncodingType.UTF8,
    });
    
    return { success: true, uri: fileUri };
  } catch (error) {
    console.error('Error generating CSV statement:', error);
    return { 
      success: false, 
      error: `Error generando CSV: ${error instanceof Error ? error.message : 'Error desconocido'}` 
    };
  }
}

/**
 * Share generated statement file
 */
export async function shareStatement(uri: string, format: 'pdf' | 'csv'): Promise<boolean> {
  try {
    const isAvailable = await Sharing.isAvailableAsync();
    if (!isAvailable) {
      return false;
    }
    
    await Sharing.shareAsync(uri, {
      mimeType: format === 'pdf' ? 'application/pdf' : 'text/csv',
      dialogTitle: `Compartir Estado de Cuenta ${format.toUpperCase()}`,
    });
    
    return true;
  } catch (error) {
    console.error('Error sharing statement:', error);
    return false;
  }
}

/**
 * Generate and share statement in specified format
 */
export async function generateAndShareStatement(
  options: StatementOptions,
  format: 'pdf' | 'csv'
): Promise<StatementResult> {
  try {
    let result: StatementResult;
    
    if (format === 'pdf') {
      result = await generatePDFStatement(options);
    } else {
      result = await generateCSVStatement(options);
    }
    
    if (!result.success || !result.uri) {
      return result;
    }
    
    const shared = await shareStatement(result.uri, format);
    if (!shared) {
      return {
        success: false,
        error: 'No se pudo compartir el archivo. Intente desde la aplicación de archivos.'
      };
    }
    
    return result;
  } catch (error) {
    console.error('Error generating and sharing statement:', error);
    return {
      success: false,
      error: `Error generando el reporte: ${error instanceof Error ? error.message : 'Error desconocido'}`
    };
  }
}