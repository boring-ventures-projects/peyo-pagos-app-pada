import { ThemedButton } from "@/app/components/ThemedButton";
import { ThemedText } from "@/app/components/ThemedText";
import { getCurrencyConfig } from "@/app/config/currencyConfig";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { useWithdrawNavigation } from "@/app/hooks/useWithdrawNavigation";
import { VirtualAccount } from "@/app/types/BridgeTypes";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import React, { useState } from "react";
import {
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const formatPaymentRail = (rail: string): string => {
  const railMap: Record<string, string> = {
    ach_push: "ACH",
    wire: "Wire Transfer",
    polygon: "Polygon",
    ethereum: "Ethereum",
    solana: "Solana",
    stellar: "Stellar",
    avalanche: "Avalanche",
    optimism: "Optimism",
    arbitrum: "Arbitrum",
    base: "Base",
  };
  return railMap[rail?.toLowerCase()] || rail;
};

interface VirtualAccountDetailsModalProps {
  visible: boolean;
  account: VirtualAccount | null;
  onClose: () => void;
  onViewActivities?: (account: VirtualAccount) => void;
}

export const VirtualAccountDetailsModal: React.FC<
  VirtualAccountDetailsModalProps
> = ({ visible, account, onClose, onViewActivities }) => {
  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const backgroundColor = useThemeColor({}, "background");
  const cardColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");
  const successColor = useThemeColor({}, "success");
  const errorColor = useThemeColor({}, "error");
  const tintColor = useThemeColor({}, "tint");
  const { navigateToAddBankAccount } = useWithdrawNavigation();

  // Copy feedback states
  const [copyAllFeedback, setCopyAllFeedback] = useState(false);
  const [copiedFields, setCopiedFields] = useState<Set<string>>(new Set());
  console.log(
    "🏠 VirtualAccountDetailsModal - visible:",
    visible,
    "account:",
    account
  );

  // Helper to compute display fields based on source deposit instructions currency
  const getDisplayFields = (acct: VirtualAccount) => {
    const src: any = acct.metadata?.source_deposit_instructions;
    if (!src) return [] as Array<{ label: string; value?: string }>;

    switch (src.currency?.toLowerCase()) {
      case "usd":
        return [
          { label: "Banco", value: src.bank_name },
          { label: "Routing Number", value: src.bank_routing_number },
          { label: "Número de cuenta", value: src.bank_account_number },
          { label: "Beneficiario", value: src.bank_beneficiary_name },
          { label: "Dirección del banco", value: src.bank_address },
          {
            label: "Dirección del beneficiario",
            value: src.bank_beneficiary_address,
          },
        ];
      case "eur":
        return [
          { label: "Banco", value: src.bank_name },
          { label: "IBAN", value: src.iban },
          { label: "BIC", value: src.bic },
          { label: "Titular", value: src.account_holder_name },
          { label: "Dirección del banco", value: src.bank_address },
        ];
      case "mxn":
        return [
          { label: "Banco", value: "SPEI" },
          { label: "CLABE", value: src.clabe },
          { label: "Titular", value: src.account_holder_name },
        ];
      default:
        return [
          { label: "Banco", value: src.bank_name },
          { label: "Número de cuenta", value: src.bank_account_number },
        ];
    }
  };

  // Don't return null immediately - let the modal show even without account data
  if (!visible) return null;

  const cfg = account
    ? getCurrencyConfig((account.currency || "usd") as any)
    : null;
  const countryMap: Record<string, string> = {
    us: "Estados Unidos",
    eu: "Europa",
    mx: "México",
  };
  const countryDisplay =
    cfg && account
      ? countryMap[cfg.region] || account.country || "Internacional"
      : "Cargando...";

  const copyAllDetails = async () => {
    if (!account) return;

    const src = account.metadata?.source_deposit_instructions as any;

    const details = [
      "--- DATOS BANCARIOS ---",
      ...getDisplayFields(account).map((f) => `${f.label}: ${f.value}`),
      "",
      src?.payment_rail
        ? `Tipo de transferencia: ${formatPaymentRail(src.payment_rail)}`
        : null,
      src?.payment_rails?.length
        ? `Métodos disponibles: ${src.payment_rails
            .map((r: string) => formatPaymentRail(r))
            .join(", ")}`
        : null,
    ]
      .filter(Boolean)
      .join("\n");

    await Clipboard.setStringAsync(details);

    // Show copy feedback
    setCopyAllFeedback(true);

    // Reset after 2 seconds
    setTimeout(() => {
      setCopyAllFeedback(false);
    }, 2000);
  };

  const copyField = async (label: string, value?: string) => {
    if (!value) return;
    await Clipboard.setStringAsync(value);

    // Show copy feedback for this field
    const newCopiedFields = new Set(copiedFields);
    newCopiedFields.add(label);
    setCopiedFields(newCopiedFields);

    // Reset after 2 seconds
    setTimeout(() => {
      setCopiedFields((prev) => {
        const updated = new Set(prev);
        updated.delete(label);
        return updated;
      });
    }, 2000);
  };

  // Map virtual account data to form fields for add-bank-account screen
  const mapToFormFields = (acct: VirtualAccount): Record<string, any> => {
    const src: any = acct.metadata?.source_deposit_instructions;
    if (!src) return {};

    const currency = src.currency?.toLowerCase();
    const prefilledData: Record<string, any> = {};

    switch (currency) {
      case "usd":
        prefilledData.accountHolderNameUS = src.bank_beneficiary_name || "";
        prefilledData.bankNameUS = src.bank_name || "";
        prefilledData.accountNumberUS = src.bank_account_number || "";
        prefilledData.routingNumberUS = src.bank_routing_number || "";
        // Note: Address fields would need parsing - leaving empty for user to fill
        break;
      case "eur":
        // Split account_holder_name into first and last name if possible
        const fullName = src.account_holder_name || "";
        const nameParts = fullName.trim().split(/\s+/);
        prefilledData.firstNameEU = nameParts[0] || "";
        prefilledData.lastNameEU = nameParts.slice(1).join(" ") || "";
        prefilledData.bankNameEU = src.bank_name || "";
        prefilledData.accountNameEU = ""; // User needs to fill this
        prefilledData.iban = src.iban || "";
        prefilledData.bic = src.bic || "";
        prefilledData.accountOwnerTypeEU = "individual";
        break;
      case "mxn":
        prefilledData.accountOwnerNameMX = src.account_holder_name || "";
        prefilledData.bankNameMX = "SPEI"; // Default for MX
        prefilledData.accountNameMX = ""; // User needs to fill this
        prefilledData.clabe = src.clabe || "";
        break;
    }

    return prefilledData;
  };

  const handleUseTheseData = () => {
    if (!account) return;

    const src: any = account.metadata?.source_deposit_instructions;
    if (!src || !src.currency) return;

    const currency = src.currency.toLowerCase();
    let destination = "us";
    let destinationName = "Estados Unidos";
    let method = "bank";
    let methodName = "Transferencia bancaria";

    // Determine destination based on currency
    switch (currency) {
      case "usd":
        destination = "us";
        destinationName = "Estados Unidos";
        break;
      case "eur":
        destination = "eu";
        destinationName = "Europa";
        break;
      case "mxn":
        destination = "mx";
        destinationName = "México";
        break;
    }

    const prefilledData = mapToFormFields(account);

    // Close modal first
    onClose();

    // Navigate with prefilled data
    navigateToAddBankAccount(
      method,
      methodName,
      destination,
      destinationName,
      "my-account",
      prefilledData
    );
  };

  const StatusPill = () => {
    if (!account) return null;
    const bg =
      account.status === "active" ? successColor + "20" : errorColor + "20";
    const fg = account.status === "active" ? successColor : errorColor;
    return (
      <View style={[styles.statusPill, { backgroundColor: bg }]}>
        <Text style={[styles.statusPillText, { color: fg }]}>
          {account.status === "active" ? "Activa" : "Inactiva"}
        </Text>
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      transparent={false}
      onRequestClose={onClose}
    >
      <SafeAreaView style={[styles.container, { backgroundColor, flex: 1 }]}>
        <View style={[styles.header, { borderBottomColor: borderColor }]}>
          <View style={styles.headerInfo}>
            <ThemedText style={[styles.title, { color: textColor }]}>
              Detalles de la cuenta
            </ThemedText>
            <ThemedText style={[styles.subtitle, { color: subtextColor }]}>
              Cuenta en {countryDisplay}
            </ThemedText>
          </View>
          <TouchableOpacity
            style={[styles.closeButton, { borderColor }]}
            onPress={onClose}
          >
            <Ionicons name="close" size={22} color={textColor} />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={[styles.content, { flex: 1 }]}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {!account ? (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: cardColor,
                  borderColor,
                  justifyContent: "center",
                  alignItems: "center",
                  paddingVertical: 40,
                },
              ]}
            >
              <ThemedText style={[{ color: textColor, fontSize: 16 }]}>
                Cargando detalles de la cuenta...
              </ThemedText>
            </View>
          ) : (
            <>
              {/* Resumen */}
              <View
                style={[
                  styles.card,
                  { backgroundColor: cardColor, borderColor },
                ]}
              >
                <View style={styles.rowBetween}>
                  <View style={styles.rowCenter}>
                    <Text style={styles.flag}>{cfg?.flag || "💳"}</Text>
                    <ThemedText
                      style={[styles.countryText, { color: textColor }]}
                    >
                      Cuenta en {countryDisplay}
                    </ThemedText>
                  </View>
                  <StatusPill />
                </View>
              </View>

              {/* Datos bancarios */}
              <View
                style={[
                  styles.card,
                  { backgroundColor: cardColor, borderColor },
                ]}
              >
                <View style={styles.sectionHeader}>
                  <ThemedText
                    style={[styles.sectionTitle, { color: textColor }]}
                  >
                    Datos bancarios
                  </ThemedText>
                  <TouchableOpacity
                    style={[
                      styles.copyAllButton,
                      {
                        backgroundColor: copyAllFeedback
                          ? `${successColor}15`
                          : `${tintColor}15`,
                        borderColor: copyAllFeedback ? successColor : tintColor,
                      },
                    ]}
                    onPress={copyAllDetails}
                  >
                    <Ionicons
                      name={copyAllFeedback ? "checkmark" : "copy-outline"}
                      size={16}
                      color={copyAllFeedback ? successColor : tintColor}
                    />
                    <ThemedText
                      style={[
                        styles.copyAllButtonText,
                        { color: copyAllFeedback ? successColor : tintColor },
                      ]}
                    >
                      {copyAllFeedback ? "Copiado" : "Copiar todo"}
                    </ThemedText>
                  </TouchableOpacity>
                </View>
                {getDisplayFields(account).map(({ label, value }) => {
                  if (!value) return null;

                  // Use vertical layout for ALL fields to allow long values to wrap
                  return (
                    <TouchableOpacity
                      key={label}
                      style={styles.detailRowVertical}
                      onPress={() => copyField(label, value)}
                    >
                      <View style={styles.detailRowVerticalHeader}>
                        <ThemedText
                          style={[styles.detailLabel, { color: subtextColor, marginBottom: 4 }]}
                        >
                          {label}
                        </ThemedText>
                        <Ionicons
                          name={
                            copiedFields.has(label) ? "checkmark" : "copy-outline"
                          }
                          size={16}
                          color={
                            copiedFields.has(label) ? successColor : subtextColor
                          }
                          style={styles.copyIcon}
                        />
                      </View>
                      <ThemedText
                        style={[styles.detailValueLink, { color: tintColor }]}
                      >
                        {value}
                      </ThemedText>
                    </TouchableOpacity>
                  );
                })}

                {/* Button to use these data in add-bank-account */}
                {/* COMMENTED OUT: Feature disabled temporarily
                {account.metadata?.source_deposit_instructions && (
                  <View style={styles.useDataButtonContainer}>
                    <TouchableOpacity
                      style={[styles.useDataButton, { backgroundColor: tintColor }]}
                      onPress={handleUseTheseData}
                    >
                      <Ionicons name="arrow-forward" size={18} color="white" />
                      <ThemedText style={styles.useDataButtonText}>
                        Usar estos datos para agregar cuenta bancaria
                      </ThemedText>
                    </TouchableOpacity>
                  </View>
                )}
                */}
              </View>

              {/* Información adicional */}
              {(account.metadata?.source_deposit_instructions?.payment_rail ||
                account.metadata?.source_deposit_instructions?.payment_rails
                  ?.length ||
                account.metadata?.destination) && (
                <View
                  style={[
                    styles.card,
                    { backgroundColor: cardColor, borderColor },
                  ]}
                >
                  <ThemedText
                    style={[styles.sectionTitle, { color: textColor }]}
                  >
                    Información adicional
                  </ThemedText>

                  {/* Payment Rails */}
                  {account.metadata?.source_deposit_instructions
                    ?.payment_rail && (
                    <View style={styles.detailRow}>
                      <ThemedText
                        style={[styles.detailLabel, { color: subtextColor }]}
                      >
                        Tipo de transferencia
                      </ThemedText>
                      <ThemedText
                        style={[styles.detailValue, { color: textColor }]}
                      >
                        {formatPaymentRail(
                          account.metadata.source_deposit_instructions
                            .payment_rail
                        )}
                      </ThemedText>
                    </View>
                  )}

                  {/* Multiple Payment Rails */}
                  {account.metadata?.source_deposit_instructions?.payment_rails
                    ?.length > 0 && (
                    <View style={styles.detailRow}>
                      <ThemedText
                        style={[styles.detailLabel, { color: subtextColor }]}
                      >
                        Métodos disponibles
                      </ThemedText>
                      <ThemedText
                        style={[styles.detailValue, { color: textColor }]}
                        numberOfLines={2}
                        ellipsizeMode="tail"
                      >
                        {account.metadata.source_deposit_instructions.payment_rails
                          .map((rail: string) => formatPaymentRail(rail))
                          .join(", ")}
                      </ThemedText>
                    </View>
                  )}

                  {account.metadata?.destination?.currency && (
                    <View style={styles.detailRow}>
                      <ThemedText
                        style={[styles.detailLabel, { color: subtextColor }]}
                      >
                        Moneda destino
                      </ThemedText>
                      <ThemedText
                        style={[styles.detailValue, { color: textColor }]}
                      >
                        {account.metadata.destination.currency?.toUpperCase()}
                      </ThemedText>
                    </View>
                  )}

                  {account.metadata?.destination?.payment_rail && (
                    <View style={styles.detailRow}>
                      <ThemedText
                        style={[styles.detailLabel, { color: subtextColor }]}
                      >
                        Red de destino
                      </ThemedText>
                      <ThemedText
                        style={[styles.detailValue, { color: textColor }]}
                      >
                        {formatPaymentRail(
                          account.metadata.destination.payment_rail
                        )}
                      </ThemedText>
                    </View>
                  )}

                  {account.metadata?.destination?.address && (
                    <TouchableOpacity
                      style={styles.detailRowVertical}
                      onPress={() =>
                        copyField(
                          "Dirección de destino",
                          account.metadata?.destination?.address
                        )
                      }
                    >
                      <View style={styles.detailRowVerticalHeader}>
                        <ThemedText
                          style={[
                            styles.detailLabel,
                            { color: subtextColor, marginBottom: 4 },
                          ]}
                        >
                          Dirección de destino
                        </ThemedText>
                        <Ionicons
                          name={
                            copiedFields.has("Dirección de destino")
                              ? "checkmark"
                              : "copy-outline"
                          }
                          size={16}
                          color={
                            copiedFields.has("Dirección de destino")
                              ? successColor
                              : subtextColor
                          }
                          style={styles.copyIcon}
                        />
                      </View>
                      <ThemedText
                        numberOfLines={2}
                        ellipsizeMode="tail"
                        style={[styles.detailValueLink, { color: tintColor }]}
                      >
                        {account.metadata.destination.address}
                      </ThemedText>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </>
          )}
        </ScrollView>

        {/* Acciones - Comentadas por ahora */}
        {/* <View style={[styles.footerActions, { borderTopColor: borderColor }]}>
          <ThemedButton
            title="Ver actividad"
            onPress={() =>
              account && onViewActivities && onViewActivities(account)
            }
            type="secondary"
            style={styles.footerButton}
            disabled={!account}
          />

          <ThemedButton
            title="Cerrar"
            onPress={onClose}
            style={styles.footerButton}
          />
        </View> */}
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerInfo: { flex: 1, marginRight: 12 },
  title: { fontSize: 20, fontWeight: "700" },
  subtitle: { fontSize: 14, marginTop: 2 },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 12,
  },
  content: { flex: 1 },
  scrollContent: { padding: 20, paddingBottom: 24, flexGrow: 1 },
  card: { borderRadius: 12, borderWidth: 1, padding: 16, marginBottom: 12 },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  rowCenter: { flexDirection: "row", alignItems: "center", gap: 8 },
  flag: { fontSize: 28, marginRight: 8 },
  countryText: { fontSize: 16, fontWeight: "700" },
  statusPill: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  statusPillText: { fontSize: 12, fontWeight: "700" },
  balanceBlock: { marginTop: 12 },
  balanceLabel: { fontSize: 12, marginBottom: 4 },
  balanceValue: { fontSize: 24, fontWeight: "700" },
  pendingText: { fontSize: 12, marginTop: 2 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  sectionTitle: { fontSize: 16, fontWeight: "700" },
  copyAllButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    gap: 6,
  },
  copyAllButtonText: {
    fontSize: 12,
    fontWeight: "600",
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  detailRowVertical: {
    flexDirection: "column",
    marginBottom: 12,
  },
  detailRowVerticalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  detailLabel: { fontSize: 14 },
  detailValue: {
    fontSize: 14,
    fontWeight: "600",
    flex: 1,
    textAlign: "right",
    marginLeft: 10,
  },
  detailValueLink: { fontSize: 14, fontWeight: "600" },
  detailValueContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
    justifyContent: "flex-end",
  },
  copyIcon: {
    opacity: 0.7,
  },
  footerActions: {
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  footerButton: { marginVertical: 4 },
  useDataButtonContainer: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "rgba(0,0,0,0.1)",
  },
  useDataButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 8,
  },
  useDataButtonText: {
    color: "white",
    fontSize: 14,
    fontWeight: "600",
  },
});

export default VirtualAccountDetailsModal;
