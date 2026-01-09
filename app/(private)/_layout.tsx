import { useAuth } from "@/app/components/AuthContext";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { useAuthNavigationStore } from "@/app/hooks/useAuthNavigation";
// import { sessionService } from "@/app/services/sessionService"; // Disabled to prevent conflicts with appAuthenticationService
import { useAuthStore } from "@/app/store/authStore";
import { useGeoStore } from "@/app/store/geoStore";
import useSettingsStore from "@/app/store/settingsStore";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, Tabs, usePathname, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function PrivateLayout() {
  const { isAuthenticated } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { pinEnabled } = useSettingsStore();
  const { init: initGeo } = useGeoStore();
  const [pinCheckCompleted, setPinCheckCompleted] = useState(false);
  const tabIconColor = useThemeColor({}, "tabIconDefault");
  const tabIconSelectedColor = useThemeColor({}, "tabIconSelected");
  const backgroundColor = useThemeColor({}, "background");
  const borderTopColor = useThemeColor({}, "border");
  const safeAreaInsets = useSafeAreaInsets();
  // Si no está autenticado, redirigir al onboarding
  if (!isAuthenticated) {
    return <Redirect href="/(public)/onboarding/welcome" />;
  }

  // Check for newly registered users (no profile in database) and redirect to KYC
  const { profile, kycStatus, user } = useAuthStore();

  if (isAuthenticated && user && (!profile || !profile.email)) {
    console.log(
      "🔐 PrivateLayout: No profile found, redirecting to KYC flow for newly registered user",
      {
        userId: user.id,
        hasProfile: !!profile,
        profileEmail: profile?.email,
      }
    );
    return <Redirect href="/(auth)/personal-info" />;
  }

  // Also check KYC status and redirect if needed
  if (
    isAuthenticated &&
    (kycStatus === "pending" || kycStatus === "in_progress")
  ) {
    console.log(
      "🔐 PrivateLayout: KYC not completed, redirecting to KYC flow",
      { kycStatus }
    );
    return <Redirect href="/(auth)/personal-info" />;
  }

  // 🔐 FIX #3: Verificación de PIN simplificada
  // Este useEffect solo verifica EXISTENCIA de PIN y estado de KYC
  // La VERIFICACIÓN de PIN (pedir al usuario que ingrese) se maneja en:
  // - app/_layout.tsx: Al abrir la app (FIX #1)
  // - appAuthenticationService: Al volver de background o por timeout
  useEffect(() => {
    const checkPinRequired = async () => {
      try {
        // Allow PIN setup routes to bypass PIN check
        if (
          pathname?.includes("/change-pin") ||
          pathname?.includes("/enter-pin")
        ) {
          console.log(
            "🔐 PrivateLayout: Allowing PIN-related route to bypass check:",
            pathname
          );
          setPinCheckCompleted(true);
          return;
        }

        // Check if PIN should be required based on KYC completion status
        const { appAuthenticationService } = await import(
          "@/app/services/appAuthenticationService"
        );
        const shouldRequirePin =
          await appAuthenticationService.shouldRequirePinBasedOnKycStatus();

        if (!shouldRequirePin) {
          console.log(
            "🔐 PrivateLayout: PIN requirement disabled during KYC flow"
          );
          setPinCheckCompleted(true);
          return;
        }

        // Check Bridge status and verify user can access private areas
        const { bridgeStatusService } = await import(
          "@/app/services/bridgeStatusService"
        );
        const { useAuthStore } = await import("@/app/store/authStore");

        const { user } = useAuthStore.getState();
        if (user?.id) {
          console.log("🌉 PrivateLayout: Checking Bridge status for access...");

          const accessResult = await bridgeStatusService.canUserAccessHome(
            user.id
          );

          if (!accessResult.canAccess) {
            console.log(
              `🚫 PrivateLayout: User cannot access private areas - ${accessResult.reason}`
            );

            if (accessResult.shouldRedirectToRejected) {
              console.log("🔄 PrivateLayout: Redirecting to rejected screen");
              router.replace("/(auth)/kyc-rejected");
              return;
            } else {
              console.log("🔄 PrivateLayout: Redirecting to document review");
              router.replace("/(auth)/document-review");
              return;
            }
          }

          // Check if user has created a wallet
          if (!accessResult.hasActiveWallet) {
            console.log(
              "💳 PrivateLayout: User has no wallet, redirecting to wallet customization"
            );
            router.replace("/(auth)/wallet-customization");
            return;
          }

          console.log(
            "✅ PrivateLayout: Bridge status check passed with active wallet"
          );
        }

        console.log(
          "🔐 PrivateLayout: Checking PIN requirement for private routes...",
          { pathname }
        );
        const SecureStore = await import("expo-secure-store");
        const [storedPin, legacyPin] = await Promise.all([
          SecureStore.getItemAsync("user_pin"),
          SecureStore.getItemAsync("security-pin"),
        ]);

        const pinExists =
          (storedPin && storedPin.length > 0) ||
          (legacyPin && legacyPin.length > 0);

        console.log("🔐 PrivateLayout: PIN check result:", {
          storedPin: storedPin ? `EXISTS (${storedPin.length})` : "NULL",
          legacyPin: legacyPin ? `EXISTS (${legacyPin.length})` : "NULL",
          pinExists,
          pinEnabled,
          pathname,
        });

        if (!pinExists) {
          console.log(
            "🔐 PrivateLayout: ❌ No PIN found - REDIRECTING TO PIN SETUP"
          );

          // Instead of logging out, redirect to PIN setup
          router.replace("/(private)/change-pin?setup=true&required=true");
          return;
        }

        console.log("🔐 PrivateLayout: ✅ PIN check passed");
        setPinCheckCompleted(true);
      } catch (error) {
        console.error("🔐 PrivateLayout: Error during PIN check:", error);
        // Force logout on error for security
        setTimeout(async () => {
          try {
            const { default: useAuthStore } = await import(
              "@/app/store/authStore"
            );
            await useAuthStore.getState().logout();
            router.replace("/(public)/get-started");
          } catch (logoutError) {
            console.error(
              "🔐 PrivateLayout: Error logout failed:",
              logoutError
            );
            router.replace("/(public)/get-started");
          }
        }, 1000);
      }
    };

    checkPinRequired();
  }, [isAuthenticated, pathname]);

  // Setup geo service and initial sync
  useEffect(() => {
    // Initialize geo on app start
    initGeo();

    // Start initial transaction sync on app start
    const startInitialSync = async () => {
      try {
        const { syncService } = await import("@/app/services/syncService");
        const { useAuthStore } = await import("@/app/store/authStore");
        const { useBridgeStore } = await import("@/app/store/bridgeStore");

        const { user } = useAuthStore.getState();
        const { bridgeCustomerId } = useBridgeStore.getState();

        if (user?.id && bridgeCustomerId) {
          console.log(
            "🔄 PrivateLayout: Starting initial transaction sync on app start"
          );
          // Start sync without waiting (fire and forget)
          syncService.syncAllTransactions(user.id, false).then((result) => {
            if (result.success) {
              console.log(
                "✅ PrivateLayout: Initial sync completed:",
                result.stats
              );
            } else {
              console.error(
                "❌ PrivateLayout: Initial sync failed:",
                result.error
              );
            }
          });
        } else {
          console.log(
            "⚠️ PrivateLayout: Skipping initial sync - missing user or bridgeCustomerId"
          );
        }
      } catch (error) {
        console.error("❌ PrivateLayout: Error starting initial sync:", error);
      }
    };

    // Wait a bit for auth and bridge data to be available
    setTimeout(startInitialSync, 1000);

    // NOTE: Session service is disabled since appAuthenticationService
    // handles authentication flow more comprehensively
    // sessionService is commented out to prevent conflicts
  }, []);

  // 🔐 FIX #2: Listener para navegación de autenticación desde servicios
  const { shouldNavigateToPin, navigationReason, clearPinNavigation } =
    useAuthNavigationStore();

  useEffect(() => {
    if (shouldNavigateToPin) {
      console.log(
        "🔐 PrivateLayout: Navigating to PIN screen (triggered by service)"
      );
      console.log("📝 Reason:", navigationReason);

      // Navegar a la pantalla de PIN
      router.push("/(private)/enter-pin");

      // Limpiar el estado después de navegar
      clearPinNavigation();
    }
  }, [shouldNavigateToPin, navigationReason, clearPinNavigation, router]);

  // Don't render private layout until PIN check is complete
  if (!pinCheckCompleted) {
    console.log("🔐 PrivateLayout: PIN check not completed yet, waiting...");
    return null; // or a loading screen
  }

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: tabIconSelectedColor,
        tabBarInactiveTintColor: tabIconColor,
        tabBarStyle: {
          backgroundColor,
          borderTopColor,
          borderTopWidth: 0.5,
          height: 70,
          paddingTop: 8,
          marginBottom: safeAreaInsets.bottom,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "500",
          marginTop: 4,
        },
        headerStyle: {
          backgroundColor,
          borderBottomColor: borderTopColor,
          borderBottomWidth: 0.5,
        },
        headerTintColor: tabIconSelectedColor,
        headerTitleStyle: {
          fontWeight: "600",
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Billetera",
          headerShown: false,
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? "wallet" : "wallet-outline"}
              size={28}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="qr"
        options={{
          title: "QR",
          headerShown: false,
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? "qr-code" : "qr-code-outline"}
              size={28}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="p2p"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Perfil",
          headerShown: false,
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? "person" : "person-outline"}
              size={26}
              color={color}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="edit-profile"
        options={{
          headerTitle: "Editar Perfil",
          href: null,
          headerShown: true,
          tabBarStyle: { display: "none" },
          headerStyle: {
            backgroundColor,
            borderBottomColor: borderTopColor,
            borderBottomWidth: 0.5,
          },
          headerTintColor: tabIconSelectedColor,
          headerTitleStyle: {
            fontWeight: "600",
          },
        }}
      />
      <Tabs.Screen
        name="change-pin"
        options={{
          headerTitle: "Cambiar PIN",
          href: null,
          headerShown: true,
          tabBarStyle: { display: "none" },
          headerStyle: {
            backgroundColor,
            borderBottomColor: borderTopColor,
            borderBottomWidth: 0.5,
          },
          headerTintColor: tabIconSelectedColor,
          headerTitleStyle: {
            fontWeight: "600",
          },
        }}
      />
      <Tabs.Screen
        name="enter-pin"
        options={{
          headerTitle: "",
          href: null,
          headerShown: false,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="bridge-debug"
        options={{
          headerTitle: "",
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="deposit/currency-selection"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="deposit/bolivianos-form"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="deposit/qr-display"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="deposit/crypto-selection"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="deposit/network-selection"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="deposit/crypto-details"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="cards"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="virtual-accounts/index"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="virtual-accounts/[virtualAccountId]/activities"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />

      <Tabs.Screen
        name="withdraw"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />

      {/* Transfer Routes */}
      <Tabs.Screen
        name="transfer"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />

      <Tabs.Screen
        name="qr-payments"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />

      <Tabs.Screen
        name="my-qr"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />

      <Tabs.Screen
        name="transfer-qr"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />

      <Tabs.Screen
        name="transactions"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />

      {/* Profile sub-pages */}
      <Tabs.Screen
        name="profile/security"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="profile/personal-data"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="profile/edit-contact-info"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="profile/preferences"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="profile/change-password"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />

      <Tabs.Screen
        name="_screens/help"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="_screens/notifications"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="_screens/profile-old"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="profile/delete-account/index"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="profile/delete-account/status"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="wallet-details"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />

      <Tabs.Screen
        name="wallet-history"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />

      {/* Support Routes */}
      <Tabs.Screen
        name="support/index"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="support/faqs/index"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="support/tickets/index"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
      <Tabs.Screen
        name="support/tickets/[id]"
        options={{
          headerTitle: "",
          headerShown: false,
          href: null,
          tabBarStyle: { display: "none" },
        }}
      />
    </Tabs>
  );
}
