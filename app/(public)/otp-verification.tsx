import { NumericKeypad } from "@/app/components/NumericKeypad";
import { OTPInput } from "@/app/components/OTPInput";
import { ThemedButton } from "@/app/components/ThemedButton";
import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { authService } from "@/app/services/authService";
import { navigationHelper } from "@/app/services/navigationHelper";
import { supabase } from "@/app/services/supabaseClient";
import { useAuthStore } from "@/app/store/authStore";
import { AuthError } from "@supabase/supabase-js";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  SafeAreaView,
  StyleSheet,
  TouchableOpacity,
  View,
  useColorScheme,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

const OTP_LENGTH = 6;
const RESEND_COUNTDOWN = 30; // seconds per design

export default function OTPVerificationScreen() {
  const router = useRouter();
  const { initialize } = useAuthStore();
  const { phone, email, password, purpose, userId } = useLocalSearchParams<{
    phone?: string; // Phone is optional now - used for storage only
    email: string; // Email is required for OTP verification
    password?: string;
    purpose?: "signup" | "passwordReset";
    userId?: string;
  }>();
  const [otp, setOtp] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [countdown, setCountdown] = useState(RESEND_COUNTDOWN);
  const [canResend, setCanResend] = useState(false);

  const colorScheme = useColorScheme();
  const linkColor = useThemeColor({}, "tint");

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
            await authService.signOut();
            router.replace("/(public)/login");
          }
        }
      ]
    );
  };

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    } else {
      setCanResend(true);
    }
  }, [countdown]);

  const handleKeyPress = useCallback((key: string) => {
    setOtp((prev) => (prev.length < OTP_LENGTH ? prev + key : prev));
  }, []);

  const handleDelete = useCallback(() => {
    setOtp((prev) => prev.slice(0, -1));
  }, []);

  const handleVerifyOTP = async () => {
    if (otp.length !== OTP_LENGTH) {
      Alert.alert(
        "Código incompleto",
        "Por favor ingresa el código completo de 6 dígitos."
      );
      return;
    }

    setIsLoading(true);

    try {
      if (purpose === "signup" && email) {
        // Email OTP verification flow for signup
        console.log("📧 Verifying email OTP for signup");

        let user, session, otpError;

        // TESTING: Bypass code for development
        if (otp === "999999" && password && userId) {
          console.log("🧪 [TESTING] Using bypass code 999999");
          console.log("🧪 [TESTING] User ID:", userId);

          // Step 1: Confirm the email in Supabase using admin client
          const confirmResult = await authService.confirmEmailForTesting(userId);
          if (confirmResult.error) {
            console.error("❌ [TESTING] Failed to confirm email:", confirmResult.error);
            otpError = confirmResult.error;
            user = null;
            session = null;
          } else {
            console.log("✅ [TESTING] Email confirmed, now signing in...");

            // Step 2: Now sign in with the confirmed email
            const loginResult = await authService.signIn(email, password);
            user = loginResult.user;
            session = loginResult.session;
            otpError = loginResult.error;

            if (!otpError && user) {
              console.log("✅ [TESTING] Bypass verification successful");
            }
          }
        } else {
          // Normal email OTP verification
          const verifyResult = await authService.verifyOTP(
            email,
            otp,
            "signup"
          );
          user = verifyResult.user;
          session = verifyResult.session;
          otpError = verifyResult.error;
          console.log("verifyResult", verifyResult);
        }

        if (otpError || !user) {
          console.error("❌ Email OTP verification failed:", otpError);
          throw new Error(
            otpError?.message || "Error de verificación. Intenta nuevamente."
          );
        }

        console.log("✅ Email OTP verified successfully for user:", user.id);
        console.log("✅ Password and phone already set during signUp");

        // Update auth store with verified user info
        await initialize();

        console.log(
          "✅ Registration completed successfully, determining navigation..."
        );

        // Use navigation helper to determine where to go
        const navigationDecision =
          await navigationHelper.determinePostOTPNavigation(user.id);
        console.log("🧭 Navigation decision:", navigationDecision);

        router.replace(navigationDecision.route as any);
      } else if (purpose === "passwordReset") {
        // For password reset, use email OTP
        const { user, session, error } = await authService.verifyOTP(
          email,
          otp,
          "recovery"
        );

        if (error) {
          throw new Error(error.message);
        }

        router.push({
          pathname: "/(public)/reset-password",
          params: { email },
        });
      } else {
        // Default signup flow
        const { user, session, error } = await authService.verifyOTP(
          email,
          otp,
          "signup"
        );

        if (error) {
          throw new Error(error.message);
        }

        // Use navigation helper to determine where to go for default signup
        if (!user) {
          throw new Error("Usuario no encontrado después de la verificación");
        }
        const navigationDecision =
          await navigationHelper.determinePostOTPNavigation(user.id);
        console.log(
          "🧭 Default signup navigation decision:",
          navigationDecision
        );

        router.replace(navigationDecision.route as any);
      }
    } catch (error) {
      console.error("OTP verification error:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Código incorrecto";
      Alert.alert("Código incorrecto", errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (!canResend) return;

    setIsLoading(true);
    try {
      console.log('resendOTP', email, purpose);
      // Resend email OTP
      const { error } = await authService.resendOTP(
        email,
        purpose === "passwordReset" ? "recovery" : "signup"
      );
      console.log('resendOTP error', error);
      if (error) {
        throw new Error(error.message);
      }

      setCountdown(RESEND_COUNTDOWN);
      setCanResend(false);
      setOtp("");
      Alert.alert(
        "Código reenviado",
        `Se envió un nuevo código a tu correo electrónico ${email}`
      );
    } catch (error) {
      console.error("Resend error:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Error al reenviar código";
      Alert.alert("Error", errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const formatCountdown = (seconds: number) =>
    `00:${seconds.toString().padStart(2, "0")}`;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
            <Ionicons name="log-out-outline" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
        <View
          style={[
            styles.cardSheet,
            { backgroundColor: colorScheme === "dark" ? "#1A2B42" : "#FFFFFF" },
          ]}
        >
          <View style={styles.content}>
            <View style={styles.topSection}>
              <ThemedText type="title" style={styles.title}>
                Verifica tu cuenta
              </ThemedText>
              <ThemedText style={styles.subtitle}>
                Por favor ingresa el código de {OTP_LENGTH} dígitos que se envió
                a tu correo electrónico
                {email ? `\n${email}` : ""}
              </ThemedText>
              <OTPInput
                value={otp}
                length={OTP_LENGTH}
                width={45}
                height={45}
              />
              <View style={styles.resendSection}>
                <TouchableOpacity
                  onPress={handleResendCode}
                  disabled={!canResend || isLoading}
                >
                  <ThemedText
                    style={[
                      styles.resendText,
                      { opacity: !canResend || isLoading ? 0.5 : 1 },
                    ]}
                  >
                    {canResend
                      ? "Reenviar código"
                      : `Reenviar código en ${formatCountdown(countdown)}`}
                  </ThemedText>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.bottomSection}>
              <NumericKeypad
                onKeyPress={handleKeyPress}
                onDelete={handleDelete}
              />
              <ThemedButton
                title="Continuar"
                type="primary"
                size="large"
                onPress={handleVerifyOTP}
                loading={isLoading}
                disabled={isLoading || otp.length !== OTP_LENGTH}
                style={styles.continueButton}
              />
            </View>
          </View>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0F172A",
  },
  safeArea: {
    flex: 1,
  },
  header: {
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 10,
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
  cardSheet: {
    flex: 1,
    backgroundColor: "#1A2B42",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 32,
  },
  content: {
    flex: 1,
    justifyContent: "space-between",
  },
  topSection: {
    alignItems: "center",
    paddingTop: 20,
  },
  bottomSection: {
    justifyContent: "flex-end",
    paddingBottom: 24,
  },
  title: {
    marginBottom: 12,
    textAlign: "center",
  },
  subtitle: {
    textAlign: "center",
    marginBottom: 32,
    opacity: 0.8,
    paddingHorizontal: "5%",
  },
  resendSection: {
    alignItems: "center",
    marginBottom: 20,
    marginTop: 10,
  },
  resendText: {
    textAlign: "center",
    opacity: 0.8,
  },
  continueButton: {
    marginTop: 16,
    alignSelf: "stretch",
  },
});
