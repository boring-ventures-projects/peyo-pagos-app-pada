import { useRouter } from "expo-router";
import { Formik } from "formik";
import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useColorScheme,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Yup from "yup";
// Comment to force linter refresh
import FormField from "@/app/components/FormField";
import CountrySelector, { Country, countries } from "@/app/components/shared/CountrySelector";
import { ThemedButton } from "@/app/components/ThemedButton";
import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { kycService } from "@/app/services/kycService";
import { useKycStore } from "@/app/store";
import { Ionicons } from "@expo/vector-icons";

const AddressInfoSchema = Yup.object().shape({
  country: Yup.string().required("El país es requerido"),
  state: Yup.string().required("La provincia/estado es requerida"),
  randomField1: Yup.string().required("La ciudad es requerida"),
  randomField2: Yup.string().required("La dirección es requerida"),
  postalCode: Yup.string(),
});

export default function AddressInfoScreen() {
  const router = useRouter();
  const { addressInfo, updateAddressInfo } = useKycStore();
  const colorScheme = useColorScheme();
  const cardBg = colorScheme === "dark" ? "#1A2B42" : "#FFFFFF";

  // Find the country object based on the stored country code
  const [selectedCountry, setSelectedCountry] = useState<Country>(
    countries.find(c => c.code === (addressInfo.country || 'BO')) || countries.find(c => c.code === 'BO')!
  );

  const handleCountryChange = (country: Country, setFieldValue: Function) => {
    setSelectedCountry(country);
    setFieldValue("country", country.code);
    setFieldValue("state", ""); // Reset state on country change

    // Auto-complete zip code for Bolivia
    if (country.code === "BO") {
      setFieldValue("postalCode", "0000");
    } else {
      setFieldValue("postalCode", ""); // Reset zip code for other countries
    }
  };

  const handleContinue = (values: any) => {
    // Map the random field names back to expected names
    const addressData = {
      country: values.country,
      state: values.state,
      city: values.randomField1,
      address: values.randomField2,
      postalCode: values.postalCode,
    };
    updateAddressInfo(addressData);
    kycService.advanceToNextStep("address");
    router.push("./economic-activity");
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ThemedView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
        </View>
        <KeyboardAvoidingView
          style={styles.keyboardAvoidingView}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        >
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.cardSheetWrapper}>
              <View style={[styles.cardSheet, { backgroundColor: cardBg }]}>
                <ThemedText type="title" style={styles.title}>
                  Tu dirección de residencia
                </ThemedText>
                <ThemedText style={styles.subtitle}>
                  La dirección donde resides actualmente.
                </ThemedText>

                <Formik
                  initialValues={{
                    country: addressInfo.country || "",
                    state: addressInfo.state || "",
                    randomField1: addressInfo.city || "",
                    randomField2: addressInfo.address || "",
                    postalCode: addressInfo.postalCode || "",
                  }}
                  validationSchema={AddressInfoSchema}
                  onSubmit={handleContinue}
                >
                  {(formikProps) => (
                    <View>
                      <ThemedText style={styles.label}>País</ThemedText>
                      <CountrySelector
                        selectedCountry={selectedCountry}
                        onSelectCountry={(country) => handleCountryChange(country, formikProps.setFieldValue)}
                      />
                      {formikProps.touched.country && formikProps.errors.country && (
                        <ThemedText style={styles.errorText}>{formikProps.errors.country}</ThemedText>
                      )}

                      <FormField
                        stylesLabel={{
                          marginTop: 15,
                        }}
                        formikKey="state"
                        formikProps={formikProps}
                        label="Provincia / Estado"
                        placeholder="Ej. Santa Cruz"
                        autoComplete="off"
                        textContentType="none"
                        autoCapitalize="words"
                        returnKeyType="next"
                        importantForAutofill="no"
                        autoCorrect={false}
                        spellCheck={false}
                        clearButtonMode="never"
                        {...(Platform.OS === 'ios' && {
                          keyboardType: 'default',
                          passwordRules: 'minlength: 0; maxlength: 999;',
                          secureTextEntry: false,
                          dataDetectorTypes: 'none',
                        })}
                      />
                      <FormField
                        formikKey="randomField1"
                        formikProps={formikProps}
                        label="Ciudad"
                        placeholder="Ej. Santa Cruz de la Sierra"
                        autoComplete="off"
                        textContentType="none"
                        autoCapitalize="words"
                        returnKeyType="next"
                        importantForAutofill="no"
                        autoCorrect={false}
                        spellCheck={false}
                        clearButtonMode="never"
                        {...(Platform.OS === 'ios' && {
                          keyboardType: 'default',
                          passwordRules: 'minlength: 0; maxlength: 999;',
                          secureTextEntry: false,
                          dataDetectorTypes: 'none',
                        })}
                      />
                      <FormField
                        formikKey="randomField2"
                        formikProps={formikProps}
                        label="Dirección"
                        placeholder="Ej. Av. Principal #123"
                        autoComplete="off"
                        textContentType="none"
                        autoCapitalize="words"
                        returnKeyType="next"
                        importantForAutofill="no"
                        autoCorrect={false}
                        spellCheck={false}
                        clearButtonMode="never"
                        {...(Platform.OS === 'ios' && {
                          keyboardType: 'default',
                          passwordRules: 'minlength: 0; maxlength: 999;',
                          secureTextEntry: false,
                          dataDetectorTypes: 'none',
                        })}
                      />
                      <FormField
                        formikKey="postalCode"
                        formikProps={formikProps}
                        label="Código Postal (Opcional)"
                        placeholder="Ej. 0000"
                        keyboardType="numeric"
                        autoComplete="off"
                        textContentType="none"
                        importantForAutofill="no"
                      />

                      <ThemedButton
                        onPress={() => formikProps.handleSubmit()}
                        title="Continuar"
                        disabled={!formikProps.isValid}
                        style={styles.button}
                      />
                    </View>
                  )}
                </Formik>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </ThemedView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0F172A",
  },
  header: {
    paddingHorizontal: 20,
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#1E293B",
    justifyContent: "center",
    alignItems: "center",
  },
  keyboardAvoidingView: {
    flex: 1,
    paddingTop: 60,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 10,
    paddingBottom: 40,
  },
  cardSheetWrapper: {
    flex: 1,
    justifyContent: "center",
    alignItems: "stretch",
    minHeight: 600,
  },
  cardSheet: {
    alignSelf: "stretch",
    borderRadius: 24,
    padding: 24,
    alignItems: "stretch",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    marginBottom: 24,
  },
  button: {
    marginTop: 24,
  },
  label: {
    fontSize: 16,
    marginBottom: 8,
    fontWeight: '500',
    marginTop: 16,
  },
  errorText: {
    color: '#FF3B30',
    fontSize: 12,
    marginTop: 4,
    marginBottom: 8,
  },
});
