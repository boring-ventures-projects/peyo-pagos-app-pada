import {
    BackButton,
    CardDisplay,
    CardError,
    CardLoading,
    InvoiceDetailsModal,
} from "@/app/components/cards";
import { ThemedButton } from "@/app/components/ThemedButton";
import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { useAuthStore } from "@/app/store/authStore";
import { useCardStore } from "@/app/store/cardStore";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
    RefreshControl,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function CardsScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const {
    cards,
    isLoadingCards,
    error,
    loadUserCards,
    refreshCards,
    clearError,
  } = useCardStore();

  // Modal states
  const [showInvoiceDetailsModal, setShowInvoiceDetailsModal] = useState(false);
  const [invoiceDetails, setInvoiceDetails] = useState<{
    invoiceId: string;
    address: string;
    amount: number;
    currency: string;
    blockchain: string;
    usdAmount: string;
    cryptoAmount: string;
    expirationTime?: number;
  } | null>(null);

  const backgroundColor = useThemeColor({}, "background");
  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const tintColor = useThemeColor({}, "tint");

  // Load cards when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      if (user) {
        loadUserCards(user.id);
      }
    }, [user, loadUserCards])
  );

  const handleRefresh = useCallback(async () => {
    if (user) {
      await refreshCards(user.id);
    }
  }, [user, refreshCards]);

  const handleCardPress = (cardId: string) => {
    router.push(`/(private)/cards/${cardId}` as any);
  };

  const handleCreateCard = () => {
    // Go directly to card creation with Moon reloadable prepaid Visa card
    router.push("/(private)/cards/create" as any);
  };

  const handleCardCreated = (cardId: string) => {
    router.push(`/(private)/cards/${cardId}` as any);
  };



  const activeCards = cards.filter(
    (card) => card.is_active && !card.terminated
  );

  if (isLoadingCards && cards.length === 0) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <BackButton style={styles.backButton} />
          <View style={styles.loadingContainer}>
            <CardLoading message="Cargando tus tarjetas..." />
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  if (error && cards.length === 0) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <BackButton style={styles.backButton} />
          <View style={styles.errorContainer}>
            <CardError
              error={error}
              onRetry={() => {
                clearError();
                if (user) loadUserCards(user.id, true);
              }}
            />
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isLoadingCards}
            onRefresh={handleRefresh}
            tintColor={tintColor}
          />
        }
      >
        {/* Back Button */}
        <BackButton style={styles.backButton} />

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTextContainer}>
            <ThemedText style={[styles.headerTitle, { color: textColor }]}>
              Mis Tarjetas
            </ThemedText>
            <ThemedText
              style={[styles.headerSubtitle, { color: subtextColor }]}
            >
              {activeCards.length > 0
                ? `${activeCards.length} tarjeta${
                    activeCards.length > 1 ? "s" : ""
                  } activa${activeCards.length > 1 ? "s" : ""}`
                : "No tienes tarjetas activas"}
            </ThemedText>
          </View>

          <View style={styles.headerActions}>
            {activeCards.length > 0 && (
              <TouchableOpacity
                style={[styles.actionButton, { borderColor: tintColor }]}
                onPress={handleCreateCard}
              >
                <Ionicons name="add-outline" size={20} color={tintColor} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Cards List */}
        <View style={styles.cardsContainer}>
          {activeCards.length > 0 ? (
            activeCards.map((card, index) => (
              <CardDisplay
                key={card.id}
                card={card}
                onPress={() => handleCardPress(card.id)}
                showFullPAN={false}
                size="large"
                showVirtualIdentifier={true}
                showArrow={true}
                style={index > 0 ? styles.cardSpacing : undefined}
              />
            ))
          ) : (
            <View style={styles.emptyStateContainer}>
              <View style={[styles.emptyIconContainer, { backgroundColor: `${tintColor}20` }]}>
                <Ionicons name="card-outline" size={40} color={tintColor} />
              </View>
              
              <ThemedText style={[styles.emptyTitle, { color: textColor }]}>
                No tienes tarjetas aún
              </ThemedText>
              
              <ThemedText style={[styles.emptyDescription, { color: subtextColor }]}>
                Crea tu primera tarjeta de débito virtual y comienza a usarla para compras en línea.
              </ThemedText>

              <View style={styles.emptyStateActions}>
                <ThemedButton
                  title="Crear mi primera tarjeta"
                  type="primary"
                  onPress={handleCreateCard}
                  style={styles.emptyStateButton}
                />
              </View>
            </View>
          )}
        </View>


        {/* Info Section */}
        {activeCards.length > 0 && (
          <View style={styles.infoSection}>
            <View style={styles.infoCard}>
              <View
                style={[
                  styles.infoIconContainer,
                  { backgroundColor: `${tintColor}20` },
                ]}
              >
                <Ionicons
                  name="information-circle-outline"
                  size={24}
                  color={tintColor}
                />
              </View>
              <View style={styles.infoContent}>
                <ThemedText style={[styles.infoTitle, { color: textColor }]}>
                  Usa tu tarjeta de débito
                </ThemedText>
                <ThemedText
                  style={[styles.infoDescription, { color: subtextColor }]}
                >
                  Realiza compras en línea, retira efectivo en cajeros
                  automáticos y controla tu tarjeta directamente desde la app.
                </ThemedText>
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Modals */}
      {invoiceDetails && (
        <InvoiceDetailsModal
          visible={showInvoiceDetailsModal}
          onClose={() => {
            setShowInvoiceDetailsModal(false);
            setInvoiceDetails(null);
          }}
          {...invoiceDetails}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 32,
  },
  backButton: {
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  headerTextContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    fontWeight: "500",
  },
  headerActions: {
    flexDirection: "row",
    gap: 12,
  },
  actionButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  cardsContainer: {
    paddingHorizontal: 0,
  },
  cardSpacing: {
    marginTop: 16,
  },
  infoSection: {
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  infoCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 16,
    padding: 20,
    backgroundColor: "rgba(0,0,0,0.02)",
    borderRadius: 16,
  },
  infoIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  infoContent: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 4,
  },
  infoDescription: {
    fontSize: 14,
    lineHeight: 20,
  },
  emptyStateContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  emptyIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 10,
  },
  emptyDescription: {
    fontSize: 16,
    textAlign: "center",
    marginBottom: 30,
    lineHeight: 22,
  },
  emptyStateActions: {
    width: "100%",
    gap: 12,
  },
  emptyStateButton: {
    width: "100%",
    paddingVertical: 15,
  },
});
