import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Formik } from 'formik';
import React, { useEffect, useState, useCallback } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import * as Yup from 'yup';

import { FormField } from '@/app/components/FormField';
import { ThemedButton } from '@/app/components/ThemedButton';
import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useAuthStore } from '@/app/store/authStore';
import { supabase } from '@/app/services/supabaseClient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TouchableOpacity } from 'react-native';
import { CountrySelector, countries, Country } from '@/app/components/shared/CountrySelector';

// Validation schema
const ContactInfoSchema = Yup.object().shape({
  phone: Yup.string()
    .required('El teléfono es obligatorio')
    .matches(/^[0-9+\-\s()]+$/, 'Formato de teléfono inválido'),
  streetLine1: Yup.string()
    .required('La dirección es obligatoria'),
  streetLine2: Yup.string(),
  city: Yup.string()
    .required('La ciudad es obligatoria'),
});

export default function EditContactInfoScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [kycProfile, setKycProfile] = useState<any>(null);
  const [address, setAddress] = useState<any>(null);
  const [selectedCountry, setSelectedCountry] = useState<Country>(
    countries.find(c => c.code === 'BO') || countries[0]
  );
  const iconColor = useThemeColor({}, 'icon');
  const borderColor = useThemeColor({}, 'border');
  const backgroundColor = useThemeColor({}, 'background');

  // Load contact data
  const loadContactData = useCallback(async () => {
    if (!user?.id) return;

    setInitialLoading(true);
    try {
      // Fetch KYC profile
      const { data: kycData } = await supabase
        .from('kyc_profiles')
        .select('*')
        .eq('profile_id', user.id)
        .single();

      if (kycData) {
        setKycProfile(kycData);

        // Fetch address if kyc profile exists
        const { data: addressData } = await supabase
          .from('addresses')
          .select('*')
          .eq('kyc_profile_id', kycData.id)
          .single();

        if (addressData) {
          setAddress(addressData);

          // Set selected country if available
          if (addressData.country) {
            const country = countries.find(c => c.code === addressData.country);
            if (country) {
              setSelectedCountry(country);
            }
          }
        }
      }
    } catch (error) {
      console.error('Error loading contact data:', error);
    } finally {
      setInitialLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadContactData();
  }, [loadContactData]);

  // Redirect if user is not available
  useEffect(() => {
    if (!user) {
      router.replace('/(private)/profile');
    }
  }, [user, router]);

  const handleSaveContactInfo = async (values: {
    phone: string;
    streetLine1: string;
    streetLine2: string;
    city: string;
  }) => {
    if (!user) return;

    setIsLoading(true);
    try {
      // Update or create KYC profile
      let kycProfileId = kycProfile?.id;

      if (!kycProfile) {
        // Create new KYC profile
        const { data: newKycProfile, error: kycError } = await supabase
          .from('kyc_profiles')
          .insert({
            profile_id: user.id,
            phone: values.phone,
          })
          .select()
          .single();

        if (kycError) throw kycError;
        kycProfileId = newKycProfile.id;
      } else {
        // Update existing KYC profile
        const { error: kycError } = await supabase
          .from('kyc_profiles')
          .update({
            phone: values.phone,
          })
          .eq('id', kycProfile.id);

        if (kycError) throw kycError;
      }

      // Update or create address
      if (!address) {
        // Create new address
        const { error: addressError } = await supabase
          .from('addresses')
          .insert({
            kyc_profile_id: kycProfileId,
            street_line_1: values.streetLine1,
            street_line_2: values.streetLine2 || null,
            city: values.city,
            country: selectedCountry.code,
          });

        if (addressError) throw addressError;
      } else {
        // Update existing address
        const { error: addressError } = await supabase
          .from('addresses')
          .update({
            street_line_1: values.streetLine1,
            street_line_2: values.streetLine2 || null,
            city: values.city,
            country: selectedCountry.code,
          })
          .eq('id', address.id);

        if (addressError) throw addressError;
      }

      Alert.alert('Éxito', 'Información de contacto actualizada correctamente');
      router.push('/(private)/profile/personal-data');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error al actualizar la información de contacto';
      Alert.alert('Error', errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  // If still loading, show loading state
  if (initialLoading) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <View style={[styles.header, { borderBottomColor: borderColor }]}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.push('/(private)/profile/personal-data')}
            >
              <Ionicons name="arrow-back" size={24} color={iconColor} />
            </TouchableOpacity>
            <ThemedText style={styles.headerTitle}>Información de Contacto</ThemedText>
            <View style={styles.headerSpacer} />
          </View>
          <View style={styles.loadingContainer}>
            <ThemedText>Cargando...</ThemedText>
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  const initialValues = {
    phone: kycProfile?.phone || '',
    streetLine1: address?.street_line_1 || '',
    streetLine2: address?.street_line_2 || '',
    city: address?.city || '',
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: borderColor }]}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.push('/(private)/profile/personal-data')}
          >
            <Ionicons name="arrow-back" size={24} color={iconColor} />
          </TouchableOpacity>
          <ThemedText style={styles.headerTitle}>Información de Contacto</ThemedText>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Formik
            initialValues={initialValues}
            validationSchema={ContactInfoSchema}
            onSubmit={handleSaveContactInfo}
            enableReinitialize
          >
            {(formikProps) => {
              const hasChanges =
                JSON.stringify(initialValues) !== JSON.stringify(formikProps.values) ||
                selectedCountry.code !== (address?.country || 'BO');

              return (
                <View style={styles.formContainer}>
                  <FormField
                    label="Teléfono"
                    formikKey="phone"
                    formikProps={formikProps}
                    placeholder="Ingresa tu teléfono"
                    leftIcon={<Ionicons name="call-outline" size={20} color={iconColor} />}
                    editable={!isLoading}
                    keyboardType="phone-pad"
                  />

                  <FormField
                    label="Dirección"
                    formikKey="streetLine1"
                    formikProps={formikProps}
                    placeholder="Calle y número"
                    leftIcon={<Ionicons name="location-outline" size={20} color={iconColor} />}
                    editable={!isLoading}
                  />

                  <FormField
                    label="Dirección (Línea 2)"
                    formikKey="streetLine2"
                    formikProps={formikProps}
                    placeholder="Departamento, piso, etc. (opcional)"
                    leftIcon={<Ionicons name="location-outline" size={20} color={iconColor} />}
                    editable={!isLoading}
                  />

                  <FormField
                    label="Ciudad"
                    formikKey="city"
                    formikProps={formikProps}
                    placeholder="Ingresa tu ciudad"
                    leftIcon={<Ionicons name="business-outline" size={20} color={iconColor} />}
                    editable={!isLoading}
                  />

                  <View style={styles.fieldContainer}>
                    <ThemedText style={styles.fieldLabel}>País</ThemedText>
                    <CountrySelector
                      selectedCountry={selectedCountry}
                      onSelectCountry={setSelectedCountry}
                    />
                  </View>

                  <View style={styles.buttonsContainer}>
                    <ThemedButton
                      title="Cancelar"
                      onPress={() => router.push('/(private)/profile/personal-data')}
                      type="outline"
                      style={styles.button}
                      disabled={isLoading}
                    />

                    <ThemedButton
                      title="Guardar Cambios"
                      onPress={() => formikProps.handleSubmit()}
                      type="primary"
                      style={styles.button}
                      loading={isLoading}
                      disabled={isLoading || !hasChanges || !formikProps.isValid}
                    />
                  </View>
                </View>
              );
            }}
          </Formik>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 0.5,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: -8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  headerSpacer: {
    width: 32,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  formContainer: {
    width: '100%',
  },
  fieldContainer: {
    marginBottom: 20,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  buttonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 30,
  },
  button: {
    flex: 1,
    marginHorizontal: 8,
  },
});
