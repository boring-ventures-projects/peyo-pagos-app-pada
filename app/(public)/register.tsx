import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Formik } from "formik";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";
import * as Yup from "yup";

import { TermsAndConditionsCheckbox } from "@/app/components/auth/TermsAndConditionsCheckbox";
import { useAuth } from "@/app/components/AuthContext";
import { FormField } from "@/app/components/FormField";
import CountrySelector, {
  Country,
  countries,
} from "@/app/components/shared/CountrySelector";
import { ThemedButton } from "@/app/components/ThemedButton";
import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { Strings } from "@/app/constants/Strings";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { authService } from "@/app/services/authService";

// Phone number validation regex (international format)
const phoneRegex = /^[+]?[1-9]\d{1,14}$/;

// Validation schema with Yup
const RegisterSchema = Yup.object().shape({
  email: Yup.string()
    .email(Strings.auth.validation.emailInvalid)
    .required(Strings.auth.validation.emailRequired),
  phone: Yup.string()
    .matches(phoneRegex, Strings.auth.validation.phoneInvalid)
    .required(Strings.auth.validation.phoneRequired),
  password: Yup.string()
    .min(6, Strings.auth.validation.passwordMin)
    .required(Strings.auth.validation.passwordRequired),
  confirmPassword: Yup.string()
    .oneOf([Yup.ref("password")], "Passwords must match")
    .required("Password confirmation is required"),
  acceptTerms: Yup.boolean()
    .oneOf([true], "You must accept the terms and conditions")
    .required("You must accept the terms and conditions"),
});

export default function RegisterScreen() {
  const router = useRouter();
  const { register } = useAuth();
  const iconColor = useThemeColor({}, "icon");
  const backgroundColor = useThemeColor({}, "background");
  const tintColor = useThemeColor({}, "tint");
  const textSecondaryColor = useThemeColor({}, "textSecondary");
  const borderColor = useThemeColor({}, "border");
  const errorColor = useThemeColor({}, "error");
  const cardColor = useThemeColor({}, "card");
  const [isLoading, setIsLoading] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState<Country>(
    countries.find(country => country.code === 'BO') || countries[0]
  );
  const scrollViewRef = useRef<ScrollView>(null);
  const confirmPasswordRef = useRef<TextInput>(null);
  const [activeInputRef, setActiveInputRef] = useState<React.RefObject<TextInput | null> | null>(null);
  const [manualErrors, setManualErrors] = useState<Record<string, string>>({});

  // Add keyboard event listeners to debug form submission
  useEffect(() => {
    const keyboardWillHideListener = Keyboard.addListener(
      'keyboardWillHide',
      () => {
        console.log("⌨️ Keyboard will hide");
      }
    );
    
    const keyboardDidHideListener = Keyboard.addListener(
      'keyboardDidHide',
      () => {
        console.log("⌨️ Keyboard did hide");
      }
    );

    return () => {
      keyboardWillHideListener.remove();
      keyboardDidHideListener.remove();
    };
  }, []);

  const scrollToBottomInput = () => {
    if (scrollViewRef.current) {
      // For the confirm password input (bottom input), scroll to the end
      // Add different behavior for Android vs iOS
      setTimeout(() => {
        if (Platform.OS === 'ios') {
          scrollViewRef.current?.scrollToEnd({ animated: true });
        } else {
          // For Android, use a more aggressive scroll to ensure visibility
          scrollViewRef.current?.scrollTo({
            y: 1000, // Scroll far enough to show the bottom
            animated: true,
          });
        }
      }, Platform.OS === 'ios' ? 300 : 200);
    }
  };

  const handleConfirmPasswordFocus = () => {
    setActiveInputRef(confirmPasswordRef);
    scrollToBottomInput();
  };

  const handleRegister = async (values: {
    email: string;
    phone: string;
    password: string;
    confirmPassword: string;
    acceptTerms: boolean;
  }) => {
    console.log("🔥 FORM SUBMISSION TRIGGERED!");
    console.log("📊 Call stack:", new Error().stack);
    setIsLoading(true);

    try {
      // Format phone number to E.164 format using selected country
      const formattedPhone = authService.formatPhoneToE164(
        values.phone,
        selectedCountry.dial_code
      );

      console.log("📧 Creating user with signUp - email confirmation required");

      // Use signUp() which sends "Confirm Signup" email with OTP
      // Now that email confirmations are enabled, user will be unconfirmed
      const { user, error: signUpError } = await authService.signUp(
        values.email,
        values.password,
        {
          email: values.email,
          first_name: "", // Will be filled during KYC
          last_name: "",  // Will be filled during KYC
          phone: formattedPhone,
        }
      );

      if (signUpError) {
        console.error("❌ Error creating user:", signUpError);
        throw new Error(signUpError.message);
      }

      if (!user) {
        throw new Error('User creation failed');
      }

      console.log("✅ User created, confirmation email sent to:", values.email);
      console.log("📧 User ID:", user.id);

      // Navigate to OTP verification
      router.push({
        pathname: "/(public)/otp-verification" as const,
        params: {
          email: values.email,
          password: values.password,
          phone: formattedPhone,
          purpose: 'signup',
          userId: user.id,
        },
      });
    } catch (error) {
      console.error("Register error:", error);
      const errorMessage = error instanceof Error ? error.message : Strings.auth.errors.registerFailed;
      Alert.alert(Strings.common.error, errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignup = () => {
    // TODO: Implement Google OAuth
    Alert.alert("Google Signup", "Google authentication coming soon.");
  };

  const handleLogin = () => {
    router.push("/(public)/login");
  };

  const handleTermsPress = async () => {
    await WebBrowser.openBrowserAsync("https://www.peyopagos.com/condiciones-del-servicio");
  };

  const handlePrivacyPress = async () => {
    await WebBrowser.openBrowserAsync("https://www.peyopagos.com/condiciones-del-servicio");
  };

  const handleBack = () => {
    router.back();
  };

  return (
    <ThemedView style={[styles.container, { backgroundColor: "#1A2B42" }]}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView
          style={styles.keyboardAvoidingView}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
        >
          <ScrollView
            ref={scrollViewRef}
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            bounces={true}
            scrollEventThrottle={16}
            scrollEnabled={true}
          >
          <View style={[styles.card, { backgroundColor: cardColor }]}>
            <ThemedText type="title" style={styles.title}>
              {Strings.auth.register.title}
            </ThemedText>

            <ThemedText style={styles.subtitle}>
              {Strings.auth.register.subtitle}
            </ThemedText>

            <Formik
              initialValues={{
                email: "",
                phone: "",
                password: "",
                confirmPassword: "",
                acceptTerms: false,
              }}
              validationSchema={RegisterSchema}
              onSubmit={(values, formikHelpers) => {
                console.log("🚨 Formik onSubmit called");
                console.log("📊 Call stack:", new Error().stack);
                console.log("🔍 Form values:", values);
                // Debug removed - FormikHelpers doesn't have errors property
                handleRegister(values);
              }}
              validateOnBlur={false}
              validateOnChange={false}
              validateOnMount={false}
            >
              {(formikProps) => {
                // Override handleSubmit to prevent ANY unwanted calls
                const controlledHandleSubmit = () => {
                  console.log("🛑 BLOCKED: Unexpected handleSubmit call");
                  console.log("📊 Call stack:", new Error().stack);
                  // Don't call the original unless it's from our button
                };

                // Create a safe version only for the button
                const safeButtonSubmit = () => {
                  console.log("✅ SAFE: Button submit called");
                  formikProps.submitForm(); // Use submitForm instead of handleSubmit
                };

                return (
                <View style={styles.formContainer}>
                  <FormField
                    label="Email"
                    formikKey="email"
                    formikProps={{
                      ...formikProps,
                      errors: { ...formikProps.errors, ...manualErrors },
                      touched: formikProps.touched
                    }}
                    placeholder={Strings.auth.register.emailPlaceholder}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    textContentType="emailAddress"
                    leftIcon={
                      <Ionicons
                        name="mail-outline"
                        size={20}
                        color={iconColor}
                      />
                    }
                    editable={!isLoading}
                  />

                  <View style={styles.phoneInputContainer}>
                    <View style={styles.countrySelector}>
                      <CountrySelector
                        selectedCountry={selectedCountry}
                        onSelectCountry={setSelectedCountry}
                      />
                    </View>
                    <View style={styles.phoneInput}>
                      <FormField
                        label=""
                        formikKey="phone"
                        formikProps={{
                          ...formikProps,
                          errors: { ...formikProps.errors, ...manualErrors },
                          touched: formikProps.touched
                        }}
                        placeholder={Strings.auth.register.phonePlaceholder}
                        keyboardType="phone-pad"
                        autoComplete="tel"
                        textContentType="telephoneNumber"
                        leftIcon={
                          <Ionicons
                            name="call-outline"
                            size={20}
                            color={iconColor}
                          />
                        }
                        editable={!isLoading}
                      />
                    </View>
                  </View>

                  <FormField
                    label="Password"
                    formikKey="password"
                    formikProps={{
                      ...formikProps,
                      errors: { ...formikProps.errors, ...manualErrors },
                      touched: formikProps.touched
                    }}
                    placeholder={Strings.auth.register.passwordPlaceholder}
                    secureTextEntry={true}
                    autoComplete="new-password"
                    textContentType="newPassword"
                    passwordRules="minlength: 6;"
                    leftIcon={
                      <Ionicons
                        name="lock-closed-outline"
                        size={20}
                        color={iconColor}
                      />
                    }
                    editable={!isLoading}
                  />

                  <FormField
                    ref={confirmPasswordRef}
                    label="Confirm Password"
                    formikKey="confirmPassword"
                    formikProps={{
                      ...formikProps,
                      errors: { ...formikProps.errors, ...manualErrors },
                      touched: formikProps.touched
                    }}
                    placeholder={
                      Strings.auth.register.confirmPasswordPlaceholder
                    }
                    secureTextEntry={true}
                    autoComplete="new-password"
                    textContentType="newPassword"
                    passwordRules="minlength: 6;"
                    leftIcon={
                      <Ionicons
                        name="lock-closed-outline"
                        size={20}
                        color={iconColor}
                      />
                    }
                    editable={!isLoading}
                    onFocus={handleConfirmPasswordFocus}
                  />

                  <TermsAndConditionsCheckbox
                    formikProps={formikProps}
                    formikKey="acceptTerms"
                  />

                  <ThemedButton
                    title={Strings.auth.register.registerButton}
                    onPress={async () => {
                      console.log("🔘 Button pressed - validating form");
                      
                      // Manual validation
                      const errors: Record<string, string> = {};
                      const values = formikProps.values;
                      
                      try {
                        await RegisterSchema.validate(values, { abortEarly: false });
                      } catch (error: unknown) {
                        if (error && typeof error === 'object' && 'inner' in error && Array.isArray((error as any).inner)) {
                          (error as any).inner.forEach((err: any) => {
                            errors[err.path] = err.message;
                          });
                        }
                      }
                      
                      setManualErrors(errors);
                      
                      // Show specific error alerts for better user experience
                      if (Object.keys(errors).length > 0) {
                        const errorMessages = Object.values(errors);
                        let alertMessage = errorMessages[0]; // Show first error
                        
                        // Provide more specific messages for common errors
                        if (errors.password && values.password.length < 6) {
                          alertMessage = "La contraseña debe tener al menos 6 caracteres";
                        } else if (errors.email) {
                          alertMessage = "Por favor ingresa un email válido";
                        } else if (errors.phone) {
                          alertMessage = "Por favor ingresa un número de teléfono válido";
                        } else if (errors.confirmPassword) {
                          alertMessage = "Las contraseñas no coinciden";
                        } else if (errors.acceptTerms) {
                          alertMessage = "Debes aceptar los términos y condiciones";
                        }
                        
                        Alert.alert("Error de validación", alertMessage);
                        console.log("❌ Validation failed:", errors);
                        return;
                      }
                      
                      // Only submit if no validation errors
                      console.log("✅ Validation passed - calling safe submit");
                      safeButtonSubmit();
                    }}
                    loading={isLoading}
                    // disabled={isLoading || formikProps.isSubmitting}
                    style={styles.registerButton}
                    size="large"
                  />
                </View>
                );
              }}
            </Formik>

            <View style={styles.loginContainer}>
              <ThemedText style={{ color: textSecondaryColor }}>
                {Strings.auth.register.hasAccount}
              </ThemedText>
              <TouchableOpacity onPress={handleLogin} disabled={isLoading}>
                <ThemedText style={[styles.loginLink, { color: tintColor }]}>
                  {Strings.auth.register.loginAction}
                </ThemedText>
              </TouchableOpacity>
            </View>
          </View>
          </ScrollView>
        </KeyboardAvoidingView>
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
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingTop: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 60,
    paddingHorizontal: 24,
  },
  card: {
    borderRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  title: {
    textAlign: "center",
    marginBottom: 8,
    fontSize: 24,
    fontWeight: "600",
  },
  subtitle: {
    textAlign: "center",
    marginBottom: 24,
  },
  formContainer: {
    width: "100%",
    marginBottom: 24,
  },
  phoneInputContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  countrySelector: {
    flex: 2,
  },
  phoneInput: {
    flex: 3,
  },
  registerButton: {
    marginBottom: 16,
    width: "100%",
  },
  googleButton: {
    marginBottom: 24,
  },
  loginContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  loginLink: {
    fontSize: 16,
    fontWeight: "500",
    marginLeft: 4,
  },
});
