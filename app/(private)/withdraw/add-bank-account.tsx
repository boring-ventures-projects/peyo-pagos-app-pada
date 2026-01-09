import { FormField } from '@/app/components/FormField';
import { countries, Country, CountrySelector } from '@/app/components/shared/CountrySelector';
import { ModalSelector } from '@/app/components/shared/ModalSelector';
import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { useWithdrawNavigation } from "@/app/hooks/useWithdrawNavigation";
import { userDataService } from "@/app/services/userDataService";
import { useGeoStore } from "@/app/store/geoStore";
import { useWithdrawalStore } from "@/app/store/withdrawalStore";
import { BankAccount } from "@/app/types/WithdrawalTypes";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Formik } from 'formik';
import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Yup from 'yup';
import { InstructionalText } from '@/app/components/external-accounts/InstructionalText';
import { ExternalAccountHelpDialog } from '@/app/components/external-accounts/ExternalAccountHelpDialog';
import { ReviewExternalAccountModal } from '@/app/components/external-accounts/ReviewExternalAccountModal';

// ISO 3166-1 alpha-2 to alpha-3 conversion map for Bridge API
const countryCodeToAlpha3: { [key: string]: string } = {
  'US': 'USA',
  'MX': 'MEX',
  'ES': 'ESP',
  'FR': 'FRA',
  'DE': 'DEU',
  'IT': 'ITA',
  'GB': 'GBR',
  'CA': 'CAN',
  'BR': 'BRA',
  'AR': 'ARG',
  'CL': 'CHL',
  'CO': 'COL',
  'PE': 'PER',
  'BO': 'BOL',
  'VE': 'VEN',
  'EC': 'ECU',
  'PY': 'PRY',
  'UY': 'URY',
  'CR': 'CRI',
  'PA': 'PAN',
  'GT': 'GTM',
  'HN': 'HND',
  'SV': 'SLV',
  'NI': 'NIC',
  'DO': 'DOM',
  'PR': 'PRI',
  'CU': 'CUB',
  'PT': 'PRT',
  'NL': 'NLD',
  'BE': 'BEL',
  'AT': 'AUT',
  'CH': 'CHE',
  'SE': 'SWE',
  'NO': 'NOR',
  'DK': 'DNK',
  'FI': 'FIN',
  'IE': 'IRL',
  'PL': 'POL',
  'RO': 'ROU',
  'HU': 'HUN',
  'CZ': 'CZE',
  'GR': 'GRC',
  'AU': 'AUS',
  'NZ': 'NZL',
  'JP': 'JPN',
  'CN': 'CHN',
  'IN': 'IND',
  'KR': 'KOR',
  'SG': 'SGP',
  'HK': 'HKG',
  'TW': 'TWN',
  'TH': 'THA',
  'MY': 'MYS',
  'ID': 'IDN',
  'PH': 'PHL',
  'VN': 'VNM',
  'ZA': 'ZAF',
  'EG': 'EGY',
  'NG': 'NGA',
  'KE': 'KEN',
  'MA': 'MAR',
  'IL': 'ISR',
  'AE': 'ARE',
  'SA': 'SAU',
  'TR': 'TUR',
  'RU': 'RUS',
  'UA': 'UKR',
};

export default function AddBankAccountScreen() {
  const { method, methodName, destination, destinationName, accountOwnerType, prefilledData } = useLocalSearchParams<{ 
    method: string; 
    methodName: string; 
    destination: string; 
    destinationName: string;
    accountOwnerType?: string;
    prefilledData?: string;
  }>();
  const { navigateToHome, navigateToWithdrawalAmount } = useWithdrawNavigation();
  const router = useRouter();
  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const cardColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");
  const backgroundColor = useThemeColor({}, "background");
  const tintColor = useThemeColor({}, "tint");
  
  // Get default country (Bolivia) first before using it
  const defaultCountry = countries.find(c => c.code === 'BO') || countries[0];

  const [isLoading, setIsLoading] = useState(true);
  const [initialFormValues, setInitialFormValues] = useState<any>(null);
  const [selectedCountry, setSelectedCountry] = useState<Country>(defaultCountry);

  // Modal states
  const [showHelpDialog, setShowHelpDialog] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [pendingSubmission, setPendingSubmission] = useState<any>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isUS = (destination || '').toLowerCase() === 'us';
  const isMX = (destination || '').toLowerCase() === 'mx';
  const isEU = !isUS && !isMX; // Everything else defaults to EU

  // EU countries for bank_country dropdown
  const euCountries = [
    { value: 'DEU', label: 'DEU (Germany)' },
    { value: 'FRA', label: 'FRA (France)' },
    { value: 'ESP', label: 'ESP (Spain)' },
    { value: 'ITA', label: 'ITA (Italy)' },
    { value: 'NLD', label: 'NLD (Netherlands)' },
    { value: 'BEL', label: 'BEL (Belgium)' },
    { value: 'AUT', label: 'AUT (Austria)' },
    { value: 'PRT', label: 'PRT (Portugal)' },
    { value: 'IRL', label: 'IRL (Ireland)' },
    { value: 'GRC', label: 'GRC (Greece)' },
    { value: 'FIN', label: 'FIN (Finland)' },
    { value: 'LUX', label: 'LUX (Luxembourg)' },
    { value: 'SVK', label: 'SVK (Slovakia)' },
    { value: 'SVN', label: 'SVN (Slovenia)' },
    { value: 'EST', label: 'EST (Estonia)' },
    { value: 'LVA', label: 'LVA (Latvia)' },
    { value: 'LTU', label: 'LTU (Lithuania)' },
    { value: 'CYP', label: 'CYP (Cyprus)' },
    { value: 'MLT', label: 'MLT (Malta)' },
  ];

  // Bridge API compliant validation schema
  const ValidationSchema = React.useMemo(() => Yup.object().shape({
    
    // US Account validation - Bridge API fields
    accountHolderNameUS: Yup.string().when([], {
      is: () => isUS,
      then: s => s.min(2, 'Mínimo 2 caracteres').required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    
    // US Account Details - Bridge API fields
    bankNameUS: Yup.string().when([], {
      is: () => isUS,
      then: s => s.min(2, 'Mínimo 2 caracteres').required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    accountNumberUS: Yup.string().when([], {
      is: () => isUS,
      then: s => s.min(5, 'Mínimo 5 caracteres').max(17, 'Máximo 17 caracteres').required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    routingNumberUS: Yup.string().when([], {
      is: () => isUS,
      then: s => s.matches(/^\d{9}$/, 'Debe tener exactamente 9 dígitos').required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    
    // US Address fields - Bridge API required
    streetLine1US: Yup.string().when([], {
      is: () => isUS,
      then: s => s.min(5, 'Mínimo 5 caracteres').required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    streetLine2US: Yup.string().when([], {
      is: () => isUS,
      then: s => s.optional(),
      otherwise: s => s.notRequired(),
    }),
    cityUS: Yup.string().when([], {
      is: () => isUS,
      then: s => s.min(2, 'Mínimo 2 caracteres').required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    stateUS: Yup.string().when([], {
      is: () => isUS,
      then: s => s.min(2, 'Código de estado: 2-3 letras (ej: CA)').max(3, 'Máximo 3 caracteres').required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    countryUS: Yup.string().when([], {
      is: () => isUS,
      then: s => s.required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    postalCodeUS: Yup.string().when([], {
      is: () => isUS,
      then: s => s.min(4, 'Mínimo 4 caracteres').required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    
    // EU Account validation - Bridge API IBAN fields
    accountOwnerTypeEU: Yup.mixed<'individual'|'business'>().when([], {
      is: () => isEU,
      then: s => s.required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    
    // EU Individual/Business fields - Bridge API
    // EU Individual fields - only required when individual AND EU
    firstNameEU: Yup.string().when(['accountOwnerTypeEU'], {
      is: (accountOwnerTypeEU: string) => isEU && accountOwnerTypeEU === 'individual',
      then: s => s.min(2, 'Mínimo 2 caracteres').required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    lastNameEU: Yup.string().when(['accountOwnerTypeEU'], {
      is: (accountOwnerTypeEU: string) => isEU && accountOwnerTypeEU === 'individual',
      then: s => s.min(2, 'Mínimo 2 caracteres').required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    // EU Business fields - only required when business AND EU
    businessNameEU: Yup.string().when(['accountOwnerTypeEU'], {
      is: (accountOwnerTypeEU: string) => isEU && accountOwnerTypeEU === 'business',
      then: s => s.min(2, 'Mínimo 2 caracteres').required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    
    // EU Account Details - Bridge API IBAN fields
    bankNameEU: Yup.string().when([], {
      is: () => isEU,
      then: s => s.min(2, 'Mínimo 2 caracteres').required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    accountNameEU: Yup.string().when([], {
      is: () => isEU,
      then: s => s.min(2, 'Mínimo 2 caracteres').required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    bankCountryEU: Yup.string().when([], {
      is: () => isEU,
      then: s => s.required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    sepaReferenceEU: Yup.string().when([], {
      is: () => isEU,
      then: s => s.optional(),
      otherwise: s => s.notRequired(),
    }),
    iban: Yup.string().when([], {
      is: () => isEU,
      then: s => s
        .min(15, 'IBAN muy corto')
        .max(34, 'IBAN muy largo')
        .matches(/^[A-Z]{2}[0-9]{2}[A-Z0-9]{4}[0-9]{7}([A-Z0-9]?){0,16}$/, 'Formato IBAN inválido')
        .required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    bic: Yup.string().when([], {
      is: () => isEU,
      then: s => s.min(8, 'BIC debe tener 8-11 caracteres').max(11, 'BIC debe tener 8-11 caracteres').matches(/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/, 'Formato BIC inválido').required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    
    // MX Account validation - Bridge API CLABE fields (individual only)
    accountOwnerNameMX: Yup.string().when([], {
      is: () => isMX,
      then: s => s.min(2, 'Mínimo 2 caracteres').required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    
    // MX Account Details - Bridge API CLABE fields
    bankNameMX: Yup.string().when([], {
      is: () => isMX,
      then: s => s.min(2, 'Mínimo 2 caracteres').required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    accountNameMX: Yup.string().when([], {
      is: () => isMX,
      then: s => s.min(2, 'Mínimo 2 caracteres').required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    clabe: Yup.string().when([], {
      is: () => isMX,
      then: s => s.matches(/^\d{18}$/, 'CLABE debe tener exactamente 18 dígitos').required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    
    // MX Address fields - Bridge API required
    streetLine1MX: Yup.string().when([], {
      is: () => isMX,
      then: s => s.min(5, 'Mínimo 5 caracteres').required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    streetLine2MX: Yup.string().when([], {
      is: () => isMX,
      then: s => s.optional(),
      otherwise: s => s.notRequired(),
    }),
    cityMX: Yup.string().when([], {
      is: () => isMX,
      then: s => s.min(2, 'Mínimo 2 caracteres').required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    stateMX: Yup.string().when([], {
      is: () => isMX,
      then: s => s.min(2, 'Código de estado: 2-3 letras').max(3, 'Máximo 3 caracteres').required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
    postalCodeMX: Yup.string().when([], {
      is: () => isMX,
      then: s => s.min(4, 'Mínimo 4 caracteres').required('Requerido'),
      otherwise: s => s.notRequired(),
    }),
  }), [isUS, isMX, isEU]);

  const { saveBankAccount, loadSavedBankAccounts, bankAccountsError, clearAllErrors } = useWithdrawalStore();
  const { geo } = useGeoStore();

  // Load user data for auto-population
  useEffect(() => {
    const loadUserData = async () => {
      setIsLoading(true);
      try {
        const result = await userDataService.getUserProfileData();
        if (result.success && result.data) {
          const baseValues = getEmptyInitialValues();
          
          // Parse prefilled data from params if available
          let prefilledValues: Record<string, any> = {};
          if (prefilledData) {
            try {
              prefilledValues = JSON.parse(prefilledData);
            } catch (e) {
              console.warn('⚠️ Could not parse prefilledData:', e);
            }
          }
          
          // Only auto-populate if account is user's own account (not third-party)
          const shouldAutoPopulate = !accountOwnerType || accountOwnerType === 'my-account';
          
          const mappedValues = {
            ...baseValues,
            // Merge prefilled data (takes precedence)
            ...prefilledValues,
            // US fields - Bridge API (only if not prefilled)
            accountHolderNameUS: prefilledValues.accountHolderNameUS || (shouldAutoPopulate ? `${result.data.firstName || ''} ${result.data.lastName || ''}`.trim() : ''),
            // EU fields - Bridge API (only if not prefilled)
            firstNameEU: prefilledValues.firstNameEU || (shouldAutoPopulate ? (result.data.firstName || '') : ''),
            lastNameEU: prefilledValues.lastNameEU || (shouldAutoPopulate ? (result.data.lastName || '') : ''),
            // MX fields - Bridge API (only if not prefilled)
            accountOwnerNameMX: prefilledValues.accountOwnerNameMX || (shouldAutoPopulate ? `${result.data.firstName || ''} ${result.data.lastName || ''}`.trim() : ''),
          };
          setInitialFormValues(mappedValues);
          
          // Initialize selected country from form values
          const selectedCountryFromForm = countries.find(c => c.code === mappedValues.countryUS) || defaultCountry;
          setSelectedCountry(selectedCountryFromForm);
          console.log('✅ User data loaded for auto-population:', shouldAutoPopulate, result.data.firstName, result.data.lastName);
          if (Object.keys(prefilledValues).length > 0) {
            console.log('✅ Prefilled data applied:', prefilledValues);
          }
        } else {
          console.warn('⚠️ Could not load user data for auto-population:', result.error);
          
          // Try to use prefilled data even if user data fails
          let prefilledValues: Record<string, any> = {};
          if (prefilledData) {
            try {
              prefilledValues = JSON.parse(prefilledData);
            } catch (e) {
              console.warn('⚠️ Could not parse prefilledData:', e);
            }
          }
          
          const emptyValues = getEmptyInitialValues();
          const mappedValues = {
            ...emptyValues,
            ...prefilledValues,
          };
          setInitialFormValues(mappedValues);
          
          // Initialize selected country from empty values
          const selectedCountryFromForm = countries.find(c => c.code === mappedValues.countryUS) || defaultCountry;
          setSelectedCountry(selectedCountryFromForm);
        }
      } catch (error) {
        console.error('❌ Error loading user data:', error);
        
        // Try to use prefilled data even if user data fails
        let prefilledValues: Record<string, any> = {};
        if (prefilledData) {
          try {
            prefilledValues = JSON.parse(prefilledData);
          } catch (e) {
            console.warn('⚠️ Could not parse prefilledData:', e);
          }
        }
        
        const emptyValues = getEmptyInitialValues();
        const mappedValues = {
          ...emptyValues,
          ...prefilledValues,
        };
        setInitialFormValues(mappedValues);
        
        // Initialize selected country from empty values
        const selectedCountryFromForm = countries.find(c => c.code === mappedValues.countryUS) || defaultCountry;
        setSelectedCountry(selectedCountryFromForm);
      }
      setIsLoading(false);
    };

    loadUserData();
  }, [destination, prefilledData]);

  // Helper function for empty initial values - Bridge API compliant
  const getEmptyInitialValues = () => {
    const baseValues = {
      // US fields - Bridge API
      accountHolderNameUS: '',
      bankNameUS: '',
      accountNumberUS: '',
      routingNumberUS: '',
      streetLine1US: '',
      streetLine2US: '',
      cityUS: '',
      stateUS: '',
      postalCodeUS: '',
      countryUS: defaultCountry.code,
      // EU fields - Bridge API IBAN
      accountOwnerTypeEU: 'individual' as const,
      firstNameEU: '',
      lastNameEU: '',
      businessNameEU: '',
      bankNameEU: '',
      accountNameEU: '',
      bankCountryEU: '',
      sepaReferenceEU: '',
      iban: '',
      bic: '',
      // MX fields - Bridge API CLABE
      accountOwnerNameMX: '',
      bankNameMX: '',
      accountNameMX: '',
      clabe: '',
      streetLine1MX: '',
      streetLine2MX: '',
      cityMX: '',
      stateMX: '',
      postalCodeMX: '',
    };
    return baseValues;
  };

  const handleAddAccount = useCallback(async (values: any) => {
    console.log('🏦 ===== HANDLE ADD ACCOUNT CALLED =====');
    console.log('🏦 Adding bank account with values:', values);
    console.log('🌍 Destination:', destination);
    
    // Clear any previous errors
    clearAllErrors();
    
    try {
      const isUS = (destination || '').toLowerCase() === 'us';
      const isMX = (destination || '').toLowerCase() === 'mx';
      const isEU = !isUS && !isMX;
      
      console.log('🇺🇸 isUS:', isUS, '🇲🇽 isMX:', isMX, '🇪🇺 isEU:', isEU);
      
      // Get Bridge customer ID
      const bridgeCustomerId = await userDataService.getBridgeCustomerId();
      if (!bridgeCustomerId) {
        throw new Error('No se encontró el ID de cliente de Bridge. Completa tu verificación KYC primero.');
      }

      console.log('🌉 Using Bridge Customer ID:', bridgeCustomerId);

      // Convert country code from alpha-2 to alpha-3 for Bridge API
      const countryAlpha3 = countryCodeToAlpha3[selectedCountry.code] || selectedCountry.code;
      console.log('🌍 Country conversion:', selectedCountry.code, '->', countryAlpha3);

      // Prepare Bridge API payload based on destination
      let bridgePayload: any = {};

      if (isUS) {
        // US Bank Account - Bridge API format
        bridgePayload = {
          type: 'raw',
          currency: 'usd',
          account_type: 'us',
          bank_name: values.bankNameUS,
          account_owner_name: values.accountHolderNameUS,
          active: true,
          account: {
            routing_number: values.routingNumberUS,
            account_number: values.accountNumberUS
          },
          address: {
            street_line_1: values.streetLine1US,
            ...(values.streetLine2US && { street_line_2: values.streetLine2US }),
            country: countryAlpha3,
            state: values.stateUS,
            city: values.cityUS,
            postal_code: values.postalCodeUS
          }
        };
      } else if (isEU) {
        // EU IBAN Account - Bridge API format
        const accountOwnerName = values.accountOwnerTypeEU === 'individual'
          ? `${values.firstNameEU} ${values.lastNameEU}`.trim()
          : values.businessNameEU;
        
        bridgePayload = {
          type: 'raw',
          currency: 'eur',
          account_type: 'iban',
          bank_name: values.bankNameEU,
          account_holder_name: accountOwnerName,
          account_owner_type: values.accountOwnerTypeEU,
          first_name: values.firstNameEU,
          last_name: values.lastNameEU,
          ...(values.accountOwnerTypeEU === 'business' && { business_name: values.businessNameEU }),
          iban: values.iban,
          bic: values.bic,
          bank_country: values.bankCountryEU.substring(0, 3), // Extract country code from format "DEU (Germany)"
          ...(values.sepaReferenceEU && { sepa_reference: values.sepaReferenceEU }),
          active: true
        };
      } else if (isMX) {
        // MX CLABE Account - Bridge API format
        bridgePayload = {
          account_type: 'clabe',
          currency: 'mxn',
          bank_name: values.bankNameMX,
          account_owner_name: values.accountOwnerNameMX,
          clabe: {
            account_number: values.clabe
          },
          active: true,
          ...(values.accountNameMX && { account_name: values.accountNameMX }),
          address: {
            street_line_1: values.streetLine1MX,
            ...(values.streetLine2MX && { street_line_2: values.streetLine2MX }),
            city: values.cityMX,
            state: values.stateMX,
            postal_code: values.postalCodeMX,
            country: 'MEX'  // Use ISO 3166-1 alpha-3 code
          }
        };
      }

      console.log('🌉 Bridge API Payload:', bridgePayload);

      // Build payload for local storage (BankAccount type)
      const localPayload: BankAccount = {
        accountNumber: isUS ? values.accountNumberUS : (isMX ? values.clabe : values.iban),
        routingNumber: isUS ? values.routingNumberUS : undefined,
        accountType: 'checking' as 'checking' | 'savings', // Default to checking since Bridge handles this internally
        bankName: isUS ? values.bankNameUS : (isMX ? values.bankNameMX : values.bankNameEU),
        beneficiaryName: isUS ? values.accountHolderNameUS : (isMX ? values.accountOwnerNameMX : bridgePayload.account_owner_name),
        currency: bridgePayload.currency as 'usd' | 'eur' | 'mxn' | 'brl',
        isVerified: false, // Will be verified after Bridge creation
        // Store Bridge payload for later use
        bridgePayload: bridgePayload,
      };

      console.log('💾 Local BankAccount payload:', localPayload);

      // Store values and payload for review modal
      setPendingSubmission({ values, localPayload });
      setShowReviewModal(true);

    } catch (error) {
      console.error('❌ Error preparing bank account:', error);

      const errorMessage = error instanceof Error
        ? error.message
        : 'No se pudo preparar la cuenta bancaria. Inténtalo de nuevo.';

      Alert.alert('Error', errorMessage);
    }
  }, [method, methodName, destination, destinationName, clearAllErrors, geo?.countryCode]);

  const handleConfirmSubmission = useCallback(async () => {
    if (!pendingSubmission) {
      Alert.alert('Error', 'No hay datos pendientes para enviar');
      return;
    }

    setIsSubmitting(true);

    try {
      const { localPayload } = pendingSubmission;

      console.log('✅ User confirmed submission. Saving to backend...');

      // Save to database and create external account in Bridge via withdrawal store
      const result = await saveBankAccount(localPayload);

      if (result.success) {
        console.log('✅ Bank account created successfully');
        console.log('🆔 Bridge External Account ID:', result.bridgeExternalAccountId);

        // Close modal
        setShowReviewModal(false);
        setPendingSubmission(null);
        setIsSubmitting(false);

        // Reload accounts
        await loadSavedBankAccounts();

        // Navigate to next screen
        navigateToWithdrawalAmount(method, methodName, destination, destinationName, result.bridgeExternalAccountId);
      } else {
        // Use the translated error from the store
        const errorMessage = result.error || bankAccountsError || 'No se pudo guardar la cuenta';
        console.error('❌ Save failed with translated error:', errorMessage);
        setIsSubmitting(false);
        setShowReviewModal(false);
        Alert.alert('Error', errorMessage);
      }
    } catch (error) {
      console.error('❌ Error saving bank account:', error);
      setIsSubmitting(false);
      setShowReviewModal(false);

      const errorMessage = error instanceof Error
        ? error.message
        : bankAccountsError || 'No se pudo crear la cuenta bancaria. Inténtalo de nuevo.';

      Alert.alert('Error', errorMessage);
    }
  }, [pendingSubmission, saveBankAccount, loadSavedBankAccounts, bankAccountsError, method, methodName, destination, destinationName, navigateToWithdrawalAmount]);

  const handleBackPress = () => {
    // Navigate back to the previous screen instead of home
    router.back();
  };

  // Get the appropriate flag based on destination
  const getDestinationFlag = () => {
    const dest = (destination || '').toLowerCase();
    switch (dest) {
      case 'us':
        return '🇺🇸';
      case 'eu':
        return '🇪🇺';
      case 'mx':
        return '🇲🇽';
      default:
        return '🇧🇴'; // Default fallback
    }
  };

  return (
    <ThemedView style={{ flex: 1, backgroundColor }}>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.headerContainer}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={handleBackPress}
              activeOpacity={0.7}
            >
              <Ionicons name="arrow-back" size={24} color={textColor} />
            </TouchableOpacity>
            <View style={styles.headerContent}>
              <ThemedText style={styles.headerTitle}>Agregar nueva cuenta bancaria</ThemedText>
            </View>
            <View style={styles.flagContainer}>
              <Text style={styles.flagText}>{getDestinationFlag()}</Text>
            </View>
          </View>

          {/* Loading State */}
          {isLoading && (
            <View style={styles.loadingContainer}>
              <ThemedText style={styles.loadingText}>Cargando información del usuario...</ThemedText>
            </View>
          )}

          {/* Form */}
          {!isLoading && initialFormValues && (
          <View style={styles.formContainer}>
            <Formik
              initialValues={initialFormValues}
              enableReinitialize={true}
              validationSchema={ValidationSchema}
              onSubmit={handleAddAccount}
            >
              {(formik) => (
                <>
                  {/* Instructional Text */}
                  <InstructionalText
                    country={isUS ? 'US' : isMX ? 'MX' : 'EU'}
                    onPressHelp={() => setShowHelpDialog(true)}
                  />

                  {/* Estados Unidos - Bridge API fields */}
                  {isUS && (
                    <>
                      {/* Account Holder Name */}
                      <FormField label="Nombre del titular *" formikKey="accountHolderNameUS" formikProps={formik} placeholder="Nombre completo o empresa" />

                      {/* Bank Account Details */}
                      <FormField label="Nombre del banco *" formikKey="bankNameUS" formikProps={formik} placeholder="Ej: Bank of America" />
                      <FormField label="Número de cuenta *" formikKey="accountNumberUS" formikProps={formik} placeholder="Número de cuenta (5-17 caracteres)" />
                      <FormField label="Routing Number *" formikKey="routingNumberUS" formikProps={formik} placeholder="9 dígitos" keyboardType="number-pad" />

                      {/* Address Fields */}
                      <FormField label="Dirección línea 1 *" formikKey="streetLine1US" formikProps={formik} placeholder="Calle y número" />
                      <FormField label="Dirección línea 2 (opcional)" formikKey="streetLine2US" formikProps={formik} placeholder="Apartamento, suite, etc." />
                      <FormField label="Ciudad *" formikKey="cityUS" formikProps={formik} placeholder="Ciudad" />
                      
                      {/* State Input */}
                      <FormField
                        label="Estado *"
                        formikKey="stateUS"
                        formikProps={formik}
                        placeholder="Ej: CA, TX, NY"
                        maxLength={3}
                        autoCapitalize="characters"
                        transformText={(text) => text.toUpperCase()}
                        helpText="Código de estado de 2-3 letras en mayúsculas (ej: CA, NY)"
                      />
                      
                      <FormField label="Código postal *" formikKey="postalCodeUS" formikProps={formik} placeholder="Código postal" keyboardType="number-pad" />
                      
                      {/* Country Selector */}
                      <View style={{ gap: 8 }}>
                        <ThemedText style={[styles.inputLabel, { fontSize: 16, fontWeight: '600' }]}>País <ThemedText style={{ color: '#ef4444' }}>*</ThemedText></ThemedText>
                        <View style={{ width: '100%' }}>
                          <CountrySelector
                            selectedCountry={selectedCountry}
                            onSelectCountry={(country) => {
                              setSelectedCountry(country);
                              formik.setFieldValue('countryUS', country.code);
                            }}
                          />
                        </View>
                      </View>
                    </>
                  )}

                  {/* Europa - Bridge API IBAN fields */}
                  {isEU && (
                    <>
                      {/* Account Owner Type */}
                      <ModalSelector
                        label="Tipo de titular *"
                        value={formik.values.accountOwnerTypeEU}
                        options={[
                          { value: 'individual', label: 'Individual' },
                          { value: 'business', label: 'Corporativo' },
                        ]}
                        onSelect={(value) => formik.setFieldValue('accountOwnerTypeEU', value)}
                      />

                      {/* Individual fields */}
                      {formik.values.accountOwnerTypeEU === 'individual' && (
                        <>
                          <FormField label="Nombres *" formikKey="firstNameEU" formikProps={formik} placeholder="Nombre" />
                          <FormField label="Apellidos *" formikKey="lastNameEU" formikProps={formik} placeholder="Apellido" />
                        </>
                      )}
                      
                      {/* Business fields */}
                      {formik.values.accountOwnerTypeEU === 'business' && (
                        <FormField label="Nombre de empresa *" formikKey="businessNameEU" formikProps={formik} placeholder="Empresa S.A." />
                      )}

                      {/* Bank Account Details */}
                      <FormField label="Nombre del banco *" formikKey="bankNameEU" formikProps={formik} placeholder="Ej: Santander" />
                      <FormField label="Nombre de la cuenta *" formikKey="accountNameEU" formikProps={formik} placeholder="Ej: Cuenta Corriente Personal" />

                      {/* Bank Country */}
                      <ModalSelector
                        label="País del banco *"
                        value={formik.values.bankCountryEU}
                        options={euCountries}
                        onSelect={(value) => formik.setFieldValue('bankCountryEU', value)}
                        placeholder="Selecciona el país"
                      />

                      {/* SEPA Reference (optional) */}
                      <FormField label="Referencia SEPA (opcional)" formikKey="sepaReferenceEU" formikProps={formik} placeholder="Referencia adicional" />

                      {/* IBAN and BIC */}
                      <FormField label="Número IBAN *" formikKey="iban" formikProps={formik} placeholder="ES12 3456 7890 1234 5678 9012" autoCapitalize="characters" />
                      <FormField label="Código Swift/BIC *" formikKey="bic" formikProps={formik} placeholder="BSCHESMMXXX" autoCapitalize="characters" />
                    </>
                  )}

                  {/* México - Bridge API CLABE fields */}
                  {isMX && (
                    <>
                      {/* Account Owner Name (individual only) */}
                      <FormField label="Nombre del titular *" formikKey="accountOwnerNameMX" formikProps={formik} placeholder="Nombre completo" />
                      
                      {/* Bank Account Details */}
                      <FormField label="Nombre del banco *" formikKey="bankNameMX" formikProps={formik} placeholder="Ej: BBVA Bancomer" />
                      <FormField label="Nombre de la cuenta *" formikKey="accountNameMX" formikProps={formik} placeholder="Ej: Cuenta Corriente Personal" />

                      {/* CLABE */}
                      <FormField 
                        label="CLABE *"
                        formikKey="clabe" 
                        formikProps={formik} 
                        placeholder="18 dígitos" 
                        keyboardType="number-pad"
                        maxLength={18}
                      />

                      {/* Address Fields */}
                      <FormField label="Dirección línea 1 *" formikKey="streetLine1MX" formikProps={formik} placeholder="Calle y número" />
                      <FormField label="Dirección línea 2 (opcional)" formikKey="streetLine2MX" formikProps={formik} placeholder="Apartamento, suite, etc." />
                      <FormField label="Ciudad *" formikKey="cityMX" formikProps={formik} placeholder="Ciudad" />
                      <FormField
                        label="Estado *"
                        formikKey="stateMX"
                        formikProps={formik}
                        placeholder="Ej: JAL, NL"
                        maxLength={3}
                        autoCapitalize="characters"
                        transformText={(text) => text.toUpperCase()}
                        helpText="Código de estado de 2-3 letras en mayúsculas (ej: JAL, NL, CDMX)"
                      />
                      <FormField label="Código postal *" formikKey="postalCodeMX" formikProps={formik} placeholder="Código postal" keyboardType="number-pad" />
                    </>
                  )}

                  {/* Error Summary */}
                  {!formik.isValid && Object.keys(formik.errors).length > 0 && (
                    <View style={[styles.errorSummaryContainer, { backgroundColor: '#fee2e2', borderColor: '#fca5a5' }]}>
                      <View style={styles.errorSummaryHeader}>
                        <Ionicons name="alert-circle-outline" size={20} color="#dc2626" />
                        <ThemedText style={[styles.errorSummaryTitle, { color: '#dc2626' }]}>
                          Completa los campos requeridos:
                        </ThemedText>
                      </View>
                      <View style={styles.errorSummaryList}>
                        {Object.entries(formik.errors).map(([field, error]) => (
                          <ThemedText key={field} style={[styles.errorSummaryItem, { color: '#991b1b' }]}>
                            • {error as string}
                          </ThemedText>
                        ))}
                      </View>
                    </View>
                  )}

                  <View style={styles.buttonContainer}>
                    <TouchableOpacity 
                      style={[styles.addButton, { 
                        backgroundColor: formik.isValid && !formik.isSubmitting ? tintColor : subtextColor,
                        opacity: formik.isSubmitting ? 0.7 : 1
                      }]} 
                      onPress={() => {
                        console.log('🚀 Agregar button pressed!');
                        console.log('📝 Form values:', formik.values);
                        console.log('❌ Form errors:', formik.errors);
                        console.log('✅ Form is valid:', formik.isValid);
                        if (!formik.isSubmitting) {
                          formik.handleSubmit();
                        }
                      }} 
                      disabled={formik.isSubmitting}
                      activeOpacity={0.8}
                    >
                      <ThemedText style={styles.addButtonText}>
                        {formik.isSubmitting ? 'Creando...' : 'Agregar cuenta'}
                      </ThemedText>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </Formik>
          </View>
          )}

        </ScrollView>
      </SafeAreaView>

      {/* Help Dialog Modal */}
      <ExternalAccountHelpDialog
        visible={showHelpDialog}
        country={isUS ? 'US' : isMX ? 'MX' : 'EU'}
        onClose={() => setShowHelpDialog(false)}
      />

      {/* Review & Confirmation Modal */}
      {pendingSubmission && (
        <ReviewExternalAccountModal
          visible={showReviewModal}
          country={isUS ? 'US' : isMX ? 'MX' : 'EU'}
          accountData={pendingSubmission.values}
          onConfirm={handleConfirmSubmission}
          onCancel={() => {
            setShowReviewModal(false);
            setPendingSubmission(null);
          }}
          isSubmitting={isSubmitting}
        />
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 32,
  },
  loadingContainer: {
    paddingHorizontal: 20,
    paddingVertical: 40,
    alignItems: "center",
  },
  loadingText: {
    fontSize: 16,
    textAlign: "center",
  },
  headerContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0, 0, 0, 0.05)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
  },
  flagContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  flagText: {
    fontSize: 24,
  },
  formContainer: {
    paddingHorizontal: 20,
    gap: 20,
  },
  inputContainer: {
    gap: 8,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: "600",
  },
  textInput: {
    height: 50,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
  },
  dropdownInput: {
    height: 50,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dropdownText: {
    fontSize: 16,
  },
  fixedInput: {
    height: 50,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: "center",
  },
  fixedInputText: {
    fontSize: 16,
  },
  buttonContainer: {
    paddingHorizontal: 20,
    marginTop: 32,
  },
  addButton: {
    height: 56,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  addButtonText: {
    fontSize: 18,
    fontWeight: "600",
    color: "white",
  },
  errorSummaryContainer: {
    marginVertical: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginHorizontal: 20,
  },
  errorSummaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
    gap: 8,
  },
  errorSummaryTitle: {
    fontSize: 16,
    fontWeight: "600",
  },
  errorSummaryList: {
    gap: 4,
  },
  errorSummaryItem: {
    fontSize: 14,
    lineHeight: 20,
  },
}); 