import { useRouter } from "expo-router";
import { Formik } from "formik";
import React, { useMemo } from "react";
import {
  ScrollView,
  StyleSheet,
  View,
  useColorScheme,
  Alert,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Yup from "yup";
import { Ionicons } from "@expo/vector-icons";

import FormField from "@/app/components/FormField";
import { countries } from "@/app/components/shared/CountrySelector";
import DatePickerField from "@/app/components/shared/DatePickerField";
import DropdownSelector from "@/app/components/shared/DropdownSelector";
import { ThemedButton } from "@/app/components/ThemedButton";
import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { kycService } from "@/app/services/kycService";
import { useKycStore } from "@/app/store";
import { useAuthStore } from "@/app/store/authStore";

// Calculate minimum date for 18+ years old
const getMaxBirthDate = () => {
  const today = new Date();
  const maxDate = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate());
  return maxDate;
};

const PersonalInfoSchema = Yup.object().shape({
  firstName: Yup.string().required("El nombre es requerido"),
  lastName: Yup.string().required("El apellido es requerido"),
  nationality: Yup.string().required("La nacionalidad es requerida"),
  identityCardNumber: Yup.string().required("El número de carnet es requerido"),
  dateOfBirth: Yup.date()
    .required("La fecha de nacimiento es requerida")
    .max(getMaxBirthDate(), "Debes ser mayor de 18 años para usar esta aplicación")
    .test('is-adult', 'Debes ser mayor de 18 años para usar esta aplicación', function(value) {
      if (!value) return false;

      const birthDate = new Date(value);

      // Check if date is valid to prevent NaN errors
      if (isNaN(birthDate.getTime())) {
        return this.createError({
          message: 'Fecha de nacimiento inválida'
        });
      }

      const today = new Date();
      const age = today.getFullYear() - birthDate.getFullYear();
      const monthDiff = today.getMonth() - birthDate.getMonth();

      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        return age - 1 >= 18;
      }
      return age >= 18;
    }),
});

export default function PersonalInfoScreen() {
  const router = useRouter();
  const { personalInfo, updatePersonalInfo } = useKycStore();
  const { logout } = useAuthStore();
  const colorScheme = useColorScheme();
  const cardBg = colorScheme === "dark" ? "#1A2B42" : "#FFFFFF";

  // Generate nationality options from all countries except USA - memoized to prevent re-computation
  const nationalityOptions = useMemo(() =>
    countries
      .filter(country => country.code !== 'US') // Exclude United States
      .map(country => ({
        label: country.name,
        value: country.code
      }))
      .sort((a, b) => a.label.localeCompare(b.label)), // Sort alphabetically
    [] // Empty deps - only compute once
  );

  const handleLogout = () => {
    Alert.alert(
      "Cerrar sesión",
      "¿Estás seguro de que deseas cerrar sesión? Deberás completar el proceso de registro nuevamente.",
      [
        {
          text: "Cancelar",
          style: "cancel"
        },
        {
          text: "Cerrar sesión",
          style: "destructive",
          onPress: async () => {
            try {
              await logout();
              router.replace("/(public)/login");
            } catch (error) {
              console.error("Error during logout:", error);
              // Even if logout fails, redirect to login
              router.replace("/(public)/login");
            }
          }
        }
      ]
    );
  };

  const handleContinue = (values: any) => {
    updatePersonalInfo(values);
    kycService.advanceToNextStep("personal_info");
    router.push("./address-info");
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ThemedView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
            <Ionicons name="log-out-outline" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
        <KeyboardAvoidingView
          style={styles.keyboardAvoidingView}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        >
          <View style={styles.cardSheetWrapper}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
            >
            <View style={[styles.cardSheet, { backgroundColor: cardBg }]}>
              <ThemedText type="title" style={styles.title}>
                Información personal
              </ThemedText>
              <ThemedText style={styles.subtitle}>
                Llena tus datos personales para continuar.
              </ThemedText>
            <Formik
              initialValues={{
                firstName: personalInfo.firstName || "",
                lastName: personalInfo.lastName || "",
                nationality: personalInfo.nationality || "",
                identityCardNumber: personalInfo.identityCardNumber || "",
                dateOfBirth: personalInfo.dateOfBirth || "",
              }}
              validationSchema={PersonalInfoSchema}
              onSubmit={handleContinue}
            >
              {(formikProps) => (
                <View>
                  <FormField
                    formikKey="firstName"
                    formikProps={formikProps}
                    label="Nombre(s)"
                    placeholder="Ingresa tu nombre"
                  />
                  <FormField
                    formikKey="lastName"
                    formikProps={formikProps}
                    label="Apellidos"
                    placeholder="Ingresa tus apellidos"
                  />
                  <DropdownSelector
                    items={nationalityOptions}
                    selectedValue={formikProps.values.nationality}
                    onValueChange={(value) => formikProps.setFieldValue('nationality', value)}
                    label="Nacionalidad"
                  />
                  <FormField
                    formikKey="identityCardNumber"
                    formikProps={formikProps}
                    label="Carnet de Identidad"
                    placeholder="Ingresa tu número de carnet"
                    keyboardType="default"
                  />
                  <DatePickerField
                    name="dateOfBirth"
                    label="Fecha de Nacimiento"
                    maximumDate={getMaxBirthDate()}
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
            </ScrollView>
          </View>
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
    paddingTop: 50,
    paddingHorizontal: 20,
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  logoutButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  cardSheetWrapper: {
    flex: 1,
    justifyContent: "center",
    alignItems: "stretch",
    paddingTop: 150,
    paddingHorizontal: 10,
  },
  cardSheet: {
    alignSelf: 'stretch',
    padding: 24,
    borderRadius: 24,
    alignItems: "stretch",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,

    // borderWidth: 1,
    // borderColor: "red",
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "flex-start",
    alignItems: "stretch",
    paddingBottom: 24,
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
});
