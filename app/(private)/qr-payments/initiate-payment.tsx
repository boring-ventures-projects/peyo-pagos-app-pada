/**
 * Initiate Payment Screen
 * Screen for entering USD amount and initiating QR payment flow
 */

import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  ScrollView,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { Formik } from 'formik';
import * as Yup from 'yup';
import { ThemedView } from '../../components/ThemedView';
import { ThemedText } from '../../components/ThemedText';
import { ThemedButton } from '../../components/ThemedButton';
import { FormField } from '../../components/FormField';
import { useThemeColor } from '../../hooks/useThemeColor';
import {
  useQRPaymentStore,
  useBinanceStore,
  useAuthStore,
} from '../../store';
import { formatAmountDisplay } from '@/app/utils/formatters';

// Validation schema
const paymentSchema = Yup.object().shape({
  usdAmount: Yup.number()
    .required('USD amount is required')
    .min(1, 'Minimum amount is $1 USD')
    .max(10000, 'Maximum amount is $10,000 USD'),
  description: Yup.string()
    .max(100, 'Description cannot exceed 100 characters'),
  expirationHours: Yup.number()
    .min(1, 'Minimum expiration is 1 hour')
    .max(48, 'Maximum expiration is 48 hours'),
});

export default function InitiatePaymentScreen() {
  const backgroundColor = useThemeColor({}, 'background');
  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const borderColor = useThemeColor({}, 'border');

  // Store hooks
  const { user } = useAuthStore();
  const { initiatePayment, isProcessing } = useQRPaymentStore();
  const { getCurrentRate, fetchRate, isLoading: rateFetching } = useBinanceStore();

  // Local state
  const [calculatedBOB, setCalculatedBOB] = useState<number | null>(null);
  const [rateError, setRateError] = useState<string | null>(null);

  // Form initial values
  const initialValues = {
    usdAmount: '',
    description: '',
    expirationHours: 24,
  };

  useEffect(() => {
    // Fetch initial exchange rate
    fetchInitialRate();
  }, []);

  const fetchInitialRate = async () => {
    try {
      await fetchRate(100); // Default amount for initial rate
    } catch (error) {
      console.error('Error fetching initial rate:', error);
    }
  };

  const currentRate = getCurrentRate('BOB')?.rate;

  const calculateBOBAmount = async (usdAmount: number) => {
    if (!usdAmount || usdAmount <= 0) {
      setCalculatedBOB(null);
      return;
    }

    try {
      setRateError(null);
      const result = await fetchRate(usdAmount);
      
      if (result.success && result.rate) {
        const bobAmount = usdAmount * result.rate;
        setCalculatedBOB(Math.round(bobAmount * 100) / 100);
      } else {
        setRateError(result.error || 'Failed to get exchange rate');
        setCalculatedBOB(null);
      }
    } catch (error) {
      setRateError(error instanceof Error ? error.message : 'Rate calculation failed');
      setCalculatedBOB(null);
    }
  };


  const handleSubmit = async (values: any) => {
    if (!user?.id) {
      Alert.alert('Error', 'User not authenticated');
      return;
    }

    if (!calculatedBOB) {
      Alert.alert('Error', 'Please enter a valid USD amount to see the BOB equivalent');
      return;
    }

    try {
      const result = await initiatePayment({
        usdAmount: parseFloat(values.usdAmount),
        userId: user.id,
        description: values.description || `Peyo Pagos Payment - $${values.usdAmount} USD`,
        expirationHours: values.expirationHours,
      });

      if (result.success && result.paymentFlow) {
        // Navigate to QR display screen
        router.replace({
          pathname: '/qr-payments/payment-status',
          params: { paymentId: result.paymentFlow.id },
        });
      } else {
        Alert.alert(
          'Payment Failed',
          result.error || 'Failed to initiate payment',
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      console.error('Payment initiation error:', error);
      Alert.alert(
        'Error',
        error instanceof Error ? error.message : 'An unexpected error occurred',
        [{ text: 'OK' }]
      );
    }
  };

  const formatCurrency = (amount: number, currency: string) => {
    const formatted = formatAmountDisplay(amount, currency);
    const symbol = currency === 'BOB' ? 'Bs' : '$';
    return `${symbol} ${formatted}`;
  };

  const formatRate = (rate: number) => {
    return formatAmountDisplay(rate, 'BOB');
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView style={styles.scrollView}>
        <Formik
          initialValues={initialValues}
          validationSchema={paymentSchema}
          onSubmit={handleSubmit}
        >
          {(formikProps) => {
            const { handleChange, handleBlur, handleSubmit, values, errors, touched, setFieldValue } = formikProps;
            
            // Watch for USD amount changes
            React.useEffect(() => {
              const usdAmount = parseFloat(values.usdAmount);
              if (!isNaN(usdAmount) && usdAmount > 0) {
                // Debounce the calculation
                const timeoutId = setTimeout(() => {
                  calculateBOBAmount(usdAmount);
                }, 500);
                
                return () => clearTimeout(timeoutId);
              } else {
                setCalculatedBOB(null);
              }
            }, [values.usdAmount]);
            
            return (
            <ThemedView style={styles.form}>
              {/* USD Amount Input */}
              <ThemedView style={[styles.inputCard, { backgroundColor: cardBackground }]}>
                <ThemedText style={styles.cardTitle}>Payment Amount</ThemedText>
                
                <FormField
                  label="USD Amount"
                  placeholder="Enter amount in USD"
                  formikKey="usdAmount"
                  formikProps={formikProps}
                  keyboardType="decimal-pad"
                  style={styles.amountInput}
                />

                {/* Exchange Rate Display */}
                {currentRate && (
                  <ThemedView style={styles.rateDisplay}>
                    <ThemedText style={styles.rateText}>
                      Current Rate: 1 USD = {formatRate(currentRate)} BOB
                    </ThemedText>
                    {rateFetching && (
                      <ThemedText style={styles.fetchingText}>
                        Updating rate...
                      </ThemedText>
                    )}
                  </ThemedView>
                )}

                {/* BOB Amount Display */}
                {calculatedBOB && (
                  <ThemedView style={[styles.bobDisplay, { backgroundColor: 'rgba(52, 199, 89, 0.1)' }]}>
                    <ThemedText style={styles.bobLabel}>You'll receive:</ThemedText>
                    <ThemedText style={[styles.bobAmount, { color: '#34C759' }]}>
                      {formatCurrency(calculatedBOB, 'BOB')}
                    </ThemedText>
                  </ThemedView>
                )}

                {rateError && (
                  <ThemedView style={[styles.errorDisplay, { backgroundColor: 'rgba(255, 59, 48, 0.1)' }]}>
                    <ThemedText style={[styles.errorText, { color: '#FF3B30' }]}>
                      {rateError}
                    </ThemedText>
                  </ThemedView>
                )}
              </ThemedView>

              {/* Description Input */}
              <ThemedView style={[styles.inputCard, { backgroundColor: cardBackground }]}>
                <ThemedText style={styles.cardTitle}>Payment Description (Optional)</ThemedText>
                
                <FormField
                  label="Description"
                  placeholder="Enter payment description"
                  formikKey="description"
                  formikProps={formikProps}
                  multiline
                  numberOfLines={2}
                />
              </ThemedView>

              {/* Expiration Settings */}
              <ThemedView style={[styles.inputCard, { backgroundColor: cardBackground }]}>
                <ThemedText style={styles.cardTitle}>QR Code Expiration</ThemedText>
                
                <FormField
                  label="Expiration Hours"
                  placeholder="24"
                  formikKey="expirationHours"
                  formikProps={{
                    ...formikProps,
                    values: {
                      ...formikProps.values,
                      expirationHours: values.expirationHours.toString()
                    }
                  }}
                  keyboardType="number-pad"
                />
                
                <ThemedText style={styles.expirationNote}>
                  QR code will be valid for {values.expirationHours} hours after generation
                </ThemedText>
              </ThemedView>

              {/* Submit Button */}
              <ThemedView style={styles.submitContainer}>
                <ThemedButton
                  title={isProcessing ? "Creating QR Payment..." : "Create QR Payment"}
                  onPress={() => handleSubmit()}
                  disabled={
                    isProcessing || 
                    !values.usdAmount || 
                    !calculatedBOB || 
                    !!errors.usdAmount ||
                    rateFetching
                  }
                  style={styles.submitButton}
                />
                
                <ThemedText style={styles.submitNote}>
                  This will generate a QR code that can be paid in Bolivian pesos (BOB)
                </ThemedText>
              </ThemedView>
            </ThemedView>
            );
          }}
        </Formik>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
    padding: 16,
  },
  form: {
    flex: 1,
  },
  inputCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  amountInput: {
    fontSize: 18,
    fontWeight: '600',
  },
  rateDisplay: {
    marginTop: 8,
    padding: 12,
    backgroundColor: 'rgba(0, 122, 255, 0.1)',
    borderRadius: 8,
  },
  rateText: {
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
  fetchingText: {
    fontSize: 12,
    opacity: 0.6,
    textAlign: 'center',
    marginTop: 4,
  },
  bobDisplay: {
    marginTop: 12,
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  bobLabel: {
    fontSize: 14,
    marginBottom: 4,
  },
  bobAmount: {
    fontSize: 24,
    fontWeight: '700',
  },
  errorDisplay: {
    marginTop: 12,
    padding: 12,
    borderRadius: 8,
  },
  errorText: {
    fontSize: 14,
    textAlign: 'center',
  },
  expirationNote: {
    fontSize: 12,
    opacity: 0.6,
    marginTop: 8,
  },
  submitContainer: {
    marginTop: 24,
    marginBottom: 32,
  },
  submitButton: {
    marginBottom: 12,
  },
  submitNote: {
    fontSize: 12,
    opacity: 0.6,
    textAlign: 'center',
    lineHeight: 16,
  },
});