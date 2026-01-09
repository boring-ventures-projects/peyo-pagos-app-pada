/**
 * Transfer Statement Export Component
 * 
 * Provides professional PDF and CSV export functionality for transfer statements
 * with date range filtering, format selection, and comprehensive transfer data.
 */

import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import React, { useState, useCallback, useMemo } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  ActivityIndicator,
  Platform,
} from 'react-native';

import { ThemedButton } from '@/app/components/ThemedButton';
import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useAuthStore } from '@/app/store/authStore';
import { TransferDisplay } from '@/app/store/transferHistoryStore';
import {
  generateAndShareStatement,
  StatementOptions,
  StatementResult,
} from '@/app/utils/statementGenerator';

interface TransferStatementExportProps {
  visible: boolean;
  onClose: () => void;
  transfers: TransferDisplay[];
}

type ExportFormat = 'pdf' | 'csv';
type StatementType = 'all' | 'incoming' | 'outgoing';

const STATEMENT_TYPES = [
  { value: 'all' as const, label: 'Todas las transferencias' },
  { value: 'incoming' as const, label: 'Solo transferencias recibidas' },
  { value: 'outgoing' as const, label: 'Solo transferencias enviadas' },
];

const EXPORT_FORMATS = [
  { 
    value: 'pdf' as const, 
    label: 'PDF', 
    icon: 'document-text' as const,
    description: 'Reporte profesional con formato y logos'
  },
  { 
    value: 'csv' as const, 
    label: 'CSV', 
    icon: 'grid' as const,
    description: 'Datos en formato de hoja de cálculo'
  },
];

export function TransferStatementExport({ visible, onClose, transfers }: TransferStatementExportProps) {
  const { user } = useAuthStore();
  
  // State
  const [dateFrom, setDateFrom] = useState<Date>(() => {
    const date = new Date();
    date.setMonth(date.getMonth() - 1); // Default to last month
    return date;
  });
  const [dateTo, setDateTo] = useState<Date>(new Date());
  const [statementType, setStatementType] = useState<StatementType>('all');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('pdf');
  const [showDatePicker, setShowDatePicker] = useState<'from' | 'to' | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  
  // Theme colors
  const textColor = useThemeColor({}, 'text');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const cardColor = useThemeColor({}, 'card');
  const borderColor = useThemeColor({}, 'border');
  const backgroundColor = useThemeColor({}, 'background');
  const tintColor = useThemeColor({}, 'tint');
  const successColor = useThemeColor({}, 'success');
  
  // Filter transfers based on date range and statement type
  const filteredTransfers = useMemo(() => {
    return transfers.filter(transfer => {
      const transferDate = new Date(transfer.created_at);
      const isInDateRange = transferDate >= dateFrom && transferDate <= dateTo;
      
      if (!isInDateRange) return false;
      
      if (statementType === 'all') return true;
      if (statementType === 'incoming') return transfer.direction === 'incoming';
      if (statementType === 'outgoing') return transfer.direction === 'outgoing';
      
      return true;
    });
  }, [transfers, dateFrom, dateTo, statementType]);
  
  // Calculate summary statistics
  const summary = useMemo(() => {
    let totalIncoming = 0;
    let totalOutgoing = 0;
    const currencies = new Set<string>();
    
    filteredTransfers.forEach(transfer => {
      const amount = parseFloat(transfer.amount) || 0;
      currencies.add(transfer.currency.toUpperCase());
      
      if (transfer.direction === 'incoming') {
        totalIncoming += amount;
      } else if (transfer.direction === 'outgoing') {
        totalOutgoing += amount;
      }
    });
    
    return {
      count: filteredTransfers.length,
      totalIncoming,
      totalOutgoing,
      netBalance: totalIncoming - totalOutgoing,
      currencies: Array.from(currencies).join(', '),
    };
  }, [filteredTransfers]);
  
  // Handle date picker changes
  const handleDateChange = useCallback((event: any, selectedDate?: Date) => {
    setShowDatePicker(null);
    
    if (selectedDate && showDatePicker) {
      if (showDatePicker === 'from') {
        // Ensure from date is not after to date
        if (selectedDate <= dateTo) {
          setDateFrom(selectedDate);
        } else {
          Alert.alert('Fecha inválida', 'La fecha de inicio no puede ser posterior a la fecha de fin.');
        }
      } else {
        // Ensure to date is not before from date
        if (selectedDate >= dateFrom) {
          setDateTo(selectedDate);
        } else {
          Alert.alert('Fecha inválida', 'La fecha de fin no puede ser anterior a la fecha de inicio.');
        }
      }
    }
  }, [showDatePicker, dateFrom, dateTo]);
  
  // Handle statement generation
  const handleGenerateStatement = useCallback(async () => {
    if (!user) {
      Alert.alert('Error', 'No se pudo obtener la información del usuario.');
      return;
    }
    
    if (filteredTransfers.length === 0) {
      Alert.alert(
        'Sin datos',
        'No hay transferencias en el rango de fechas seleccionado.',
        [{ text: 'OK' }]
      );
      return;
    }
    
    setIsGenerating(true);
    
    try {
      const options: StatementOptions = {
        transfers: filteredTransfers,
        userInfo: {
          name: `${user.user_metadata?.first_name || ''} ${user.user_metadata?.last_name || ''}`.trim() || user.email || 'Usuario',
          email: user.email || '',
          customerId: user.user_metadata?.bridge_customer_id,
        },
        dateRange: {
          from: dateFrom,
          to: dateTo,
        },
        statementType,
      };
      
      const result: StatementResult = await generateAndShareStatement(options, exportFormat);
      
      if (result.success) {
        Alert.alert(
          'Éxito',
          `Estado de cuenta ${exportFormat.toUpperCase()} generado correctamente.`,
          [
            {
              text: 'OK',
              onPress: onClose,
            },
          ]
        );
      } else {
        Alert.alert(
          'Error',
          result.error || 'No se pudo generar el estado de cuenta.',
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      console.error('Error generating statement:', error);
      Alert.alert(
        'Error',
        'Ocurrió un error al generar el estado de cuenta. Inténtelo de nuevo.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsGenerating(false);
    }
  }, [user, filteredTransfers, dateFrom, dateTo, statementType, exportFormat, onClose]);
  
  // Render date button
  const renderDateButton = (type: 'from' | 'to', date: Date) => (
    <TouchableOpacity
      style={[styles.dateButton, { borderColor, backgroundColor: cardColor }]}
      onPress={() => setShowDatePicker(type)}
      disabled={isGenerating}
    >
      <View style={styles.dateButtonContent}>
        <ThemedText style={[styles.dateButtonLabel, { color: subtextColor }]}>
          {type === 'from' ? 'Desde' : 'Hasta'}
        </ThemedText>
        <ThemedText style={[styles.dateButtonValue, { color: textColor }]}>
          {date.toLocaleDateString('es-ES')}
        </ThemedText>
      </View>
      <Ionicons name="calendar-outline" size={20} color={subtextColor} />
    </TouchableOpacity>
  );
  
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <ThemedView style={[styles.container, { backgroundColor }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: borderColor }]}>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={onClose}
            disabled={isGenerating}
          >
            <Ionicons name="close" size={24} color={textColor} />
          </TouchableOpacity>
          <ThemedText style={[styles.headerTitle, { color: textColor }]}>
            Exportar Estado de Cuenta
          </ThemedText>
          <View style={styles.headerSpacer} />
        </View>
        
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Date Range Section */}
          <View style={[styles.section, { backgroundColor: cardColor }]}>
            <View style={styles.sectionHeader}>
              <Ionicons name="calendar" size={20} color={tintColor} />
              <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
                Rango de Fechas
              </ThemedText>
            </View>
            
            <View style={styles.dateRow}>
              {renderDateButton('from', dateFrom)}
              {renderDateButton('to', dateTo)}
            </View>
            
            <ThemedText style={[styles.dateRangeInfo, { color: subtextColor }]}>
              Período de {Math.ceil((dateTo.getTime() - dateFrom.getTime()) / (1000 * 60 * 60 * 24))} días
            </ThemedText>
          </View>
          
          {/* Statement Type Section */}
          <View style={[styles.section, { backgroundColor: cardColor }]}>
            <View style={styles.sectionHeader}>
              <Ionicons name="filter" size={20} color={tintColor} />
              <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
                Tipo de Reporte
              </ThemedText>
            </View>
            
            <View style={styles.optionsGrid}>
              {STATEMENT_TYPES.map((type) => (
                <TouchableOpacity
                  key={type.value}
                  style={[
                    styles.optionCard,
                    {
                      backgroundColor: statementType === type.value ? tintColor : backgroundColor,
                      borderColor: statementType === type.value ? tintColor : borderColor,
                    }
                  ]}
                  onPress={() => setStatementType(type.value)}
                  disabled={isGenerating}
                >
                  <ThemedText
                    style={[
                      styles.optionText,
                      { color: statementType === type.value ? '#fff' : textColor }
                    ]}
                  >
                    {type.label}
                  </ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          
          {/* Export Format Section */}
          <View style={[styles.section, { backgroundColor: cardColor }]}>
            <View style={styles.sectionHeader}>
              <Ionicons name="download" size={20} color={tintColor} />
              <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
                Formato de Exportación
              </ThemedText>
            </View>
            
            <View style={styles.formatGrid}>
              {EXPORT_FORMATS.map((format) => (
                <TouchableOpacity
                  key={format.value}
                  style={[
                    styles.formatCard,
                    {
                      backgroundColor: exportFormat === format.value ? tintColor : backgroundColor,
                      borderColor: exportFormat === format.value ? tintColor : borderColor,
                    }
                  ]}
                  onPress={() => setExportFormat(format.value)}
                  disabled={isGenerating}
                >
                  <Ionicons
                    name={format.icon}
                    size={24}
                    color={exportFormat === format.value ? '#fff' : tintColor}
                  />
                  <ThemedText
                    style={[
                      styles.formatTitle,
                      { color: exportFormat === format.value ? '#fff' : textColor }
                    ]}
                  >
                    {format.label}
                  </ThemedText>
                  <ThemedText
                    style={[
                      styles.formatDescription,
                      { color: exportFormat === format.value ? '#fff' : subtextColor }
                    ]}
                  >
                    {format.description}
                  </ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          
          {/* Summary Section */}
          <View style={[styles.section, { backgroundColor: cardColor }]}>
            <View style={styles.sectionHeader}>
              <Ionicons name="analytics" size={20} color={tintColor} />
              <ThemedText style={[styles.sectionTitle, { color: textColor }]}>
                Resumen del Reporte
              </ThemedText>
            </View>
            
            <View style={styles.summaryGrid}>
              <View style={styles.summaryItem}>
                <ThemedText style={[styles.summaryLabel, { color: subtextColor }]}>
                  Transferencias
                </ThemedText>
                <ThemedText style={[styles.summaryValue, { color: textColor }]}>
                  {summary.count}
                </ThemedText>
              </View>
              
              <View style={styles.summaryItem}>
                <ThemedText style={[styles.summaryLabel, { color: subtextColor }]}>
                  Total Recibido
                </ThemedText>
                <ThemedText style={[styles.summaryValue, { color: successColor }]}>
                  +${summary.totalIncoming.toFixed(3)}
                </ThemedText>
              </View>
              
              <View style={styles.summaryItem}>
                <ThemedText style={[styles.summaryLabel, { color: subtextColor }]}>
                  Total Enviado
                </ThemedText>
                <ThemedText style={[styles.summaryValue, { color: '#EF4444' }]}>
                  -${summary.totalOutgoing.toFixed(3)}
                </ThemedText>
              </View>
              
              <View style={styles.summaryItem}>
                <ThemedText style={[styles.summaryLabel, { color: subtextColor }]}>
                  Balance Neto
                </ThemedText>
                <ThemedText 
                  style={[
                    styles.summaryValue, 
                    { color: summary.netBalance >= 0 ? successColor : '#EF4444' }
                  ]}
                >
                  {summary.netBalance >= 0 ? '+' : ''}${summary.netBalance.toFixed(3)}
                </ThemedText>
              </View>
            </View>
            
            {summary.currencies && (
              <ThemedText style={[styles.currenciesText, { color: subtextColor }]}>
                Monedas: {summary.currencies}
              </ThemedText>
            )}
          </View>
        </ScrollView>
        
        {/* Footer */}
        <View style={[styles.footer, { borderTopColor: borderColor, backgroundColor: cardColor }]}>
          <ThemedButton
            title="Cancelar"
            type="outline"
            onPress={onClose}
            style={styles.cancelButton}
            disabled={isGenerating}
          />
          
          <TouchableOpacity
            style={[
              styles.generateButton,
              styles.generateButtonTouchable,
              {
                backgroundColor: isGenerating || summary.count === 0 ? '#ccc' : tintColor,
              }
            ]}
            onPress={handleGenerateStatement}
            disabled={isGenerating || summary.count === 0}
          >
            <View style={styles.generateButtonContent}>
              {isGenerating ? (
                <ActivityIndicator size="small" color="#fff" style={{ marginRight: 8 }} />
              ) : (
                <Ionicons name="download" size={16} color="#fff" style={{ marginRight: 8 }} />
              )}
              <ThemedText style={styles.generateButtonText}>
                {isGenerating ? 'Generando...' : `Generar ${exportFormat.toUpperCase()}`}
              </ThemedText>
            </View>
          </TouchableOpacity>
        </View>
        
        {/* Date Picker */}
        {showDatePicker && (
          <DateTimePicker
            value={showDatePicker === 'from' ? dateFrom : dateTo}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={handleDateChange}
            maximumDate={new Date()}
            minimumDate={new Date(2023, 0, 1)} // Minimum date: January 1, 2023
          />
        )}
      </ThemedView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  closeButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
    flex: 1,
  },
  headerSpacer: {
    width: 32,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  section: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  dateRow: {
    flexDirection: 'row',
    gap: 12,
  },
  dateButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  dateButtonContent: {
    flex: 1,
  },
  dateButtonLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 2,
  },
  dateButtonValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  dateRangeInfo: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
    fontStyle: 'italic',
  },
  optionsGrid: {
    gap: 8,
  },
  optionCard: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  optionText: {
    fontSize: 14,
    fontWeight: '500',
  },
  formatGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  formatCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  formatTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 8,
    marginBottom: 4,
  },
  formatDescription: {
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 14,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  summaryItem: {
    flex: 1,
    minWidth: '45%',
    alignItems: 'center',
    paddingVertical: 8,
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  currenciesText: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 12,
    fontStyle: 'italic',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    gap: 12,
  },
  cancelButton: {
    flex: 1,
  },
  generateButton: {
    flex: 2,
  },
  generateButtonTouchable: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    minHeight: 48,
  },
  generateButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  generateButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});