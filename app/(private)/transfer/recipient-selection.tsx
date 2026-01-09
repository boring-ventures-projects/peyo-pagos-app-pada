import AddAddressModal from "@/app/components/address-book/AddAddressModal";
import AddressBookModal from "@/app/components/address-book/AddressBookModal";
import Shimmer from "@/app/components/shared/Shimmer";
import { ThemedButton } from "@/app/components/ThemedButton";
import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { useTransferNavigation } from "@/app/hooks/useTransferNavigation";
import {
  AddressBookEntry,
  AddressBookNetwork,
  addressBookService
} from "@/app/services/addressBookService";
import { cryptoTransferService } from "@/app/services/cryptoTransferService";
import { useAuthStore } from "@/app/store/authStore";
import { useTransferStore } from "@/app/store/transferStore";
import {
  BridgePaymentRail,
  TransferRecipient,
} from "@/app/types/TransferTypes";
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import { readAsStringAsync } from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import { useLocalSearchParams, useRouter } from "expo-router";
import { launchImageLibrary } from 'react-native-image-picker';
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { WebView } from 'react-native-webview';
import { SafeAreaView } from "react-native-safe-area-context";

interface QRScanResult {
  address: string;
  memo?: string;
  chain?: string;
}

export default function RecipientSelectionScreen() {
  const params = useLocalSearchParams();
  const [searchQuery, setSearchQuery] = useState("");
  const [showExternalAddress, setShowExternalAddress] = useState(true);
  const [externalAddress, setExternalAddress] = useState("");
  const [memo, setMemo] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [showQRScanner, setShowQRScanner] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<{
    valid: boolean;
    errors?: string[];
  } | null>(null);

  // Address Book states
  const [addressBookEntries, setAddressBookEntries] = useState<AddressBookEntry[]>([]);
  const [loadingAddressBook, setLoadingAddressBook] = useState(false);
  const [showAddAddressModal, setShowAddAddressModal] = useState(false);
  const [showAddressBookModal, setShowAddressBookModal] = useState(false);

  // QR Scanner setup
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [scanMode, setScanMode] = useState<'address' | 'memo'>('address');
  const scanLineAnim = useRef(new Animated.Value(0)).current;

  // QR Processing from Gallery
  const [qrProcessingHtml, setQrProcessingHtml] = useState<string | null>(null);
  const qrProcessingResolve = useRef<((value: string | null) => void) | null>(null);

  const { navigateToTransferAmount } = useTransferNavigation();
  const router = useRouter();
  const { user } = useAuthStore();
  const [profileId, setProfileId] = useState<string | null>(null);
  const {
    savedRecipients,
    recentRecipients,
    isLoadingRecipients,
    loadSavedRecipients,
    validateAddress,
    clearAddressValidation,
  } = useTransferStore();

  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const cardColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");
  const tintColor = useThemeColor({}, "tint");
  const backgroundColor = useThemeColor({}, "background");
  const successColor = useThemeColor({}, "success");
  const errorColor = useThemeColor({}, "error");

  // Get selected blockchain from params (passed from withdrawal method)
  // Default to Stellar if no params provided (for direct navigation)
  const selectedPaymentRail: BridgePaymentRail = (params.selectedPaymentRail as BridgePaymentRail) || "stellar";
  const methodTitle = params.methodTitle as string;
  const fromWithdrawal = params.fromWithdrawal === 'true';

  // Map payment rail to address book network (only for supported networks)
  const paymentRailToNetwork: Partial<Record<BridgePaymentRail, AddressBookNetwork>> = {
    stellar: 'stellar',
    polygon: 'polygon',
    ethereum: 'ethereum',
    arbitrum: 'arbitrum',
    base: 'base',
  };
  const selectedNetwork = paymentRailToNetwork[selectedPaymentRail];

  // Network display helpers
  const getNetworkIcon = (network: AddressBookNetwork): string => {
    const icons: Record<AddressBookNetwork, string> = {
      stellar: '✦',
      polygon: '⬟',
      ethereum: 'Ξ',
      arbitrum: '⟠',
      base: '🔵',
    };
    return icons[network];
  };

  const getNetworkColor = (network: AddressBookNetwork): string => {
    const colors: Record<AddressBookNetwork, string> = {
      stellar: '#14C6FF',
      polygon: '#8247E5',
      ethereum: '#627EEA',
      arbitrum: '#28A0F0',
      base: '#0052FF',
    };
    return colors[network];
  };

  // Get supported payment rails
  const supportedRails = cryptoTransferService.getSupportedPaymentRails();
  const selectedRailInfo = supportedRails.find(
    (rail) => rail.rail === selectedPaymentRail
  );
  // Memo only supported for Stellar chain
  const memoSupported = selectedPaymentRail === 'stellar';

  // Load profile ID
  useEffect(() => {
    const loadProfileId = async () => {
      if (user?.id && !profileId) {
        try {
          const { supabaseAdmin } = await import('@/app/services/supabaseAdmin');
          const { data: profileData, error } = await supabaseAdmin
            .from('profiles')
            .select('id')
            .eq('userId', user.id)
            .single();
          
          if (profileData && !error) {
            setProfileId(profileData.id);
          }
        } catch (error) {
          console.error('Error loading profile ID:', error);
        }
      }
    };
    
    loadProfileId();
  }, [user?.id, profileId]);

  // Load recipients on mount
  useEffect(() => {
    loadSavedRecipients();
  }, [loadSavedRecipients]);

  // Load address book entries for selected network
  const loadAddressBook = useCallback(async () => {
    if (!profileId || !selectedNetwork) return;

    setLoadingAddressBook(true);
    try {
      const result = await addressBookService.getAddressBook(profileId, {
        network: selectedNetwork,
      });
      
      if (result.success) {
        setAddressBookEntries(result.data || []);
      } else {
        console.error('Error loading address book:', result.error);
      }
    } catch (error) {
      console.error('Error loading address book:', error);
    } finally {
      setLoadingAddressBook(false);
    }
  }, [profileId, selectedNetwork]);

  useEffect(() => {
    loadAddressBook();
  }, [loadAddressBook]);

  // QR Scanner animation
  useEffect(() => {
    if (showQRScanner) {
      // Reset animation value when modal opens
      scanLineAnim.setValue(0);
      
      const startScanLineAnimation = () => {
        Animated.loop(
          Animated.sequence([
            Animated.timing(scanLineAnim, {
              toValue: 1,
              duration: 2000,
              useNativeDriver: false,
            }),
            Animated.timing(scanLineAnim, {
              toValue: 0,
              duration: 2000,
              useNativeDriver: false,
            }),
          ])
        ).start();
      };
      startScanLineAnimation();
    } else {
      // Stop animation when modal closes
      scanLineAnim.stopAnimation();
      scanLineAnim.setValue(0);
    }
  }, [showQRScanner, scanLineAnim]);

  // Filter recipients based on search query
  const filteredSavedRecipients = savedRecipients.filter(
    (recipient) =>
      recipient.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      recipient.address?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredRecentRecipients = recentRecipients.filter(
    (recipient) =>
      recipient.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      recipient.address?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Handle refresh
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        loadSavedRecipients(),
        loadAddressBook()
      ]);
    } catch (error) {
      console.error("Error refreshing recipients:", error);
    } finally {
      setRefreshing(false);
    }
  }, [loadSavedRecipients, loadAddressBook]);

  // Handle recipient selection
  const handleRecipientSelect = useCallback(
    (recipient: TransferRecipient) => {
      navigateToTransferAmount(recipient);
    },
    [navigateToTransferAmount]
  );

  // Handle address book entry selection
  const handleAddressBookEntrySelect = useCallback(
    async (entry: AddressBookEntry) => {
      // Convert address book entry to transfer recipient
      const recipient: TransferRecipient = {
        id: entry.id,
        name: entry.name,
        type: 'external_address',
        address: entry.address,
        memo: entry.memo || undefined,
        paymentRail: selectedPaymentRail,
        isVerified: entry.is_verified,
      };

      // Increment usage count
      await addressBookService.incrementUsage(entry.id);
      
      navigateToTransferAmount(recipient);
    },
    [navigateToTransferAmount]
  );

  // Debounced validation
  const validateAddressDebounced = useCallback(
    async (address: string) => {
      if (!address.trim() || address.length < 5) {
        setValidationResult(null);
        return;
      }

      setIsValidating(true);
      try {
        const isValid = await validateAddress(
          address.trim(),
          selectedPaymentRail
        );
        setValidationResult(
          isValid
            ? { valid: true }
            : { valid: false, errors: ["Dirección inválida"] }
        );
      } catch (error) {
        setValidationResult({
          valid: false,
          errors: ["Error validando dirección"],
        });
      } finally {
        setIsValidating(false);
      }
    },
    [validateAddress, selectedPaymentRail]
  );

  // Address input with debounced validation
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      validateAddressDebounced(externalAddress);
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [externalAddress, validateAddressDebounced]);

  // Handle QR code scan
  const handleQRScan = useCallback(
    (data: string) => {
      if (scanned) return;

      setScanned(true);
      console.log("QR Scanned:", data);

      // Handle memo scanning separately
      if (scanMode === 'memo') {
        setMemo(data.trim());
        setShowQRScanner(false);
        Alert.alert(
          "Memo Escaneado",
          `Memo detectado: ${data.trim()}`,
          [{ text: "OK" }]
        );
        return;
      }

      // Parse QR data for address - could be just an address or contain additional info
      let parsedData: QRScanResult;

      try {
        // Try to parse as JSON first (for complex QR codes)
        const jsonData = JSON.parse(data);
        parsedData = {
          address: jsonData.address || jsonData.to || data,
          memo: jsonData.memo || jsonData.tag,
          chain: jsonData.chain || jsonData.network,
        };
      } catch {
        // If not JSON, treat as plain address
        parsedData = { address: data.trim() };
      }

      // Set the parsed data
      setExternalAddress(parsedData.address);
      if (parsedData.memo && memoSupported) {
        setMemo(parsedData.memo);
      }

      // Close scanner
      setShowQRScanner(false);
      setShowExternalAddress(true);

      Alert.alert(
        "QR Escaneado",
        `Dirección detectada: ${parsedData.address.slice(0, 12)}...`,
        [{ text: "OK" }]
      );
    },
    [scanned, memoSupported, scanMode]
  );

  // Handle QR WebView message from image processing
  const handleQrWebViewMessage = useCallback((event: any) => {
    try {
      const message = JSON.parse(event.nativeEvent.data);
      console.log('📨 QR WebView message:', message);

      if (qrProcessingResolve.current) {
        if (message.success) {
          qrProcessingResolve.current(message.data);
        } else {
          qrProcessingResolve.current(null);
        }
        qrProcessingResolve.current = null;
      }

      // Clean up WebView
      setQrProcessingHtml(null);
    } catch (error) {
      console.error('Error handling QR WebView message:', error);
      if (qrProcessingResolve.current) {
        qrProcessingResolve.current(null);
        qrProcessingResolve.current = null;
      }
      setQrProcessingHtml(null);
    }
  }, []);

  // Process image to extract QR code
  const processImageForQR = useCallback(async (imageUri: string): Promise<string | null> => {
    try {
      console.log('📸 Processing image for QR code:', imageUri);

      // Optimize image size for better QR detection
      const manipulatedImage = await ImageManipulator.manipulateAsync(
        imageUri,
        [{ resize: { width: 1000 } }], // Resize to reasonable size
        { compress: 1, format: ImageManipulator.SaveFormat.PNG }
      );

      // Read image as base64
      const base64 = await readAsStringAsync(manipulatedImage.uri, {
        encoding: 'base64',
      });

      // Use WebView-based approach to decode QR (works on all platforms)
      return new Promise((resolve) => {
        qrProcessingResolve.current = resolve;

        const html = `
          <!DOCTYPE html>
          <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <script src="https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js"></script>
          </head>
          <body>
            <canvas id="canvas" style="display:none;"></canvas>
            <script>
              (function() {
                try {
                  const img = new Image();

                  img.onload = function() {
                    try {
                      const canvas = document.getElementById('canvas');
                      canvas.width = img.width;
                      canvas.height = img.height;
                      const ctx = canvas.getContext('2d');
                      ctx.drawImage(img, 0, 0);

                      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                      const code = jsQR(imageData.data, imageData.width, imageData.height);

                      if (code && code.data) {
                        window.ReactNativeWebView.postMessage(JSON.stringify({
                          success: true,
                          data: code.data
                        }));
                      } else {
                        window.ReactNativeWebView.postMessage(JSON.stringify({
                          success: false
                        }));
                      }
                    } catch (err) {
                      window.ReactNativeWebView.postMessage(JSON.stringify({
                        success: false,
                        error: err.message
                      }));
                    }
                  };

                  img.onerror = function(err) {
                    window.ReactNativeWebView.postMessage(JSON.stringify({
                      success: false,
                      error: 'Image load error'
                    }));
                  };

                  img.src = 'data:image/png;base64,${base64}';
                } catch (err) {
                  window.ReactNativeWebView.postMessage(JSON.stringify({
                    success: false,
                    error: err.message
                  }));
                }
              })();
            </script>
          </body>
          </html>
        `;

        setQrProcessingHtml(html);

        // Timeout after 10 seconds
        setTimeout(() => {
          if (qrProcessingResolve.current) {
            console.log('⏱️ QR processing timeout');
            qrProcessingResolve.current(null);
            qrProcessingResolve.current = null;
            setQrProcessingHtml(null);
          }
        }, 10000);
      });
    } catch (error) {
      console.error('Error processing image for QR:', error);
      return null;
    }
  }, []);

  // Handle upload from gallery
  const handleUploadFromGallery = useCallback(async () => {
    try {
      // Use Android Photo Picker (no permissions required on Android 13+)
      launchImageLibrary(
        {
          mediaType: 'photo',
          quality: 1,
          includeBase64: false,
          selectionLimit: 1,
        },
        async (response) => {
          if (response.didCancel) {
            return;
          }

          if (response.errorCode) {
            if (response.errorCode === 'permission') {
              Alert.alert(
                "Permiso requerido",
                "Necesitamos acceso a tu galería para cargar imágenes con códigos QR."
              );
            } else {
              Alert.alert(
                "Error",
                "No se pudo seleccionar la imagen. Por favor, intenta nuevamente."
              );
            }
            return;
          }

          if (!response.assets || !response.assets[0]) {
            return;
          }

          const imageUri = response.assets[0].uri || '';
          console.log('📸 Image selected:', imageUri);

          try {
            // Process the image to extract QR code
            const qrData = await processImageForQR(imageUri);

            if (qrData) {
              // Successfully decoded QR code - pass to handleQRScan
              console.log('✅ QR code successfully decoded from image');
              setScanned(false); // Reset scanned state
              handleQRScan(qrData);
            } else {
              // Could not decode QR code
              Alert.alert(
                "No se encontró código QR",
                "No se pudo detectar un código QR válido en la imagen seleccionada. Por favor, intenta con otra imagen o usa el escáner de cámara.",
                [{ text: "OK" }]
              );
            }
          } catch (error) {
            console.error("Error al procesar imagen:", error);
            Alert.alert(
              "Error",
              "Ocurrió un error al procesar la imagen. Por favor, intenta nuevamente."
            );
          }
        }
      );
    } catch (error) {
      console.error("Error al abrir selector de imágenes:", error);
      Alert.alert(
        "Error",
        "Ocurrió un error al abrir el selector de imágenes. Por favor, intenta nuevamente."
      );
    }
  }, [processImageForQR, handleQRScan]);

  // Handle external address validation and continue
  const handleContinueWithExternal = useCallback(() => {
    if (!externalAddress.trim()) {
      Alert.alert("Error", "Por favor ingrese una dirección");
      return;
    }

    if (!validationResult?.valid) {
      Alert.alert("Error", "La dirección ingresada no es válida");
      return;
    }

    // Create external recipient
    const externalRecipient: TransferRecipient = {
      id: externalAddress.trim(),
      name: `Wallet Externa (${externalAddress.slice(0, 8)}...)`,
      type: "external_address",
      address: externalAddress.trim(),
      paymentRail: selectedPaymentRail,
      memo: memo.trim() || undefined,
      isVerified: false,
      lastUsed: new Date().toISOString(),
    };

    navigateToTransferAmount(externalRecipient);
  }, [
    externalAddress,
    validationResult,
    memo,
    selectedPaymentRail,
    navigateToTransferAmount,
  ]);

  // Loading skeleton
  const RecipientSkeleton = () => (
    <Shimmer>
      <View
        style={[
          styles.recipientItem,
          { backgroundColor: cardColor, borderColor },
        ]}
      >
        <View style={[styles.skeletonIcon, { backgroundColor: borderColor }]} />
        <View style={styles.recipientInfo}>
          <View
            style={[
              styles.skeletonText,
              styles.skeletonTextLarge,
              { backgroundColor: borderColor },
            ]}
          />
          <View
            style={[
              styles.skeletonText,
              styles.skeletonTextSmall,
              { backgroundColor: borderColor },
            ]}
          />
        </View>
      </View>
    </Shimmer>
  );

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        {/* Custom Header */}
        <View
          style={[styles.headerContainer, { borderBottomColor: borderColor }]}
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => {
              if (fromWithdrawal) {
                router.push('/(private)/withdraw/withdrawal-method' as any);
              } else {
                router.back();
              }
            }}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={24} color={textColor} />
          </TouchableOpacity>
          <View style={styles.headerContent}>
            <ThemedText style={styles.headerTitle}>
              Seleccionar destinatario
            </ThemedText>
            <ThemedText
              style={[styles.headerSubtitle, { color: subtextColor }]}
            >
              Enviar {methodTitle || selectedRailInfo?.name || "crypto"}
            </ThemedText>
          </View>
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={tintColor}
            />
          }
        >
          {/* Enhanced External Address Card */}
          <View
            style={[
              styles.externalAddressCard,
              { backgroundColor: cardColor, borderColor },
            ]}
          >
            <TouchableOpacity
              style={styles.externalAddressHeader}
              onPress={() => setShowExternalAddress(!showExternalAddress)}
              activeOpacity={0.7}
            >
              <View
                style={[
                  styles.externalAddressIcon,
                  { backgroundColor: tintColor + "15" },
                ]}
              >
                <Ionicons name="wallet-outline" size={24} color={tintColor} />
              </View>
              <View style={styles.externalAddressContent}>
                <ThemedText style={styles.externalAddressTitle}>
                  Enviar a dirección externa
                </ThemedText>
                <ThemedText
                  style={[
                    styles.externalAddressSubtitle,
                    { color: subtextColor },
                  ]}
                >
                  {methodTitle || `Blockchain ${selectedRailInfo?.name || "wallet"}`}
                </ThemedText>
              </View>
              <Ionicons
                name={showExternalAddress ? "chevron-up" : "chevron-down"}
                size={20}
                color={subtextColor}
              />
            </TouchableOpacity>

            {/* External Address Form */}
            {showExternalAddress && (
              <View style={styles.externalAddressForm}>
                {/* Address Input with QR Scanner */}
                <View style={styles.fieldContainer}>
                  <View style={styles.fieldHeader}>
                    <ThemedText style={styles.fieldLabel}>
                      Dirección de destino
                    </ThemedText>
                    <TouchableOpacity
                      style={[
                        styles.qrButton,
                        {
                          borderColor: tintColor,
                          backgroundColor: tintColor + "10",
                        },
                      ]}
                      onPress={() => {
                        setScanMode('address');
                        setShowQRScanner(true);
                        setScanned(false); // Reset scanned state when opening modal
                      }}
                    >
                      <Ionicons
                        name="qr-code-outline"
                        size={16}
                        color={tintColor}
                      />
                      <ThemedText
                        style={[styles.qrButtonText, { color: tintColor }]}
                      >
                        Escanear
                      </ThemedText>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.addressInputContainer}>
                    <TextInput
                      style={[
                        styles.addressInput,
                        {
                          color: textColor,
                          borderColor: validationResult?.valid
                            ? successColor
                            : validationResult?.valid === false
                            ? errorColor
                            : borderColor,
                        },
                      ]}
                      placeholder={
                        selectedRailInfo?.addressFormat?.example ||
                        "Dirección de wallet..."
                      }
                      placeholderTextColor={subtextColor}
                      value={externalAddress}
                      onChangeText={setExternalAddress}
                      autoCapitalize="none"
                      autoCorrect={false}
                      multiline
                    />

                    {/* Validation indicator */}
                    <View style={styles.validationIndicator}>
                      {isValidating ? (
                        <Ionicons
                          name="hourglass-outline"
                          size={16}
                          color={subtextColor}
                        />
                      ) : validationResult?.valid === true ? (
                        <Ionicons
                          name="checkmark-circle"
                          size={16}
                          color={successColor}
                        />
                      ) : validationResult?.valid === false ? (
                        <Ionicons
                          name="close-circle"
                          size={16}
                          color={errorColor}
                        />
                      ) : null}
                    </View>

                    {externalAddress && !isValidating && (
                      <TouchableOpacity
                        style={styles.clearButton}
                        onPress={() => {
                          setExternalAddress("");
                          setValidationResult(null);
                        }}
                      >
                        <Ionicons
                          name="close-circle"
                          size={20}
                          color={subtextColor}
                        />
                      </TouchableOpacity>
                    )}
                  </View>

                  {selectedRailInfo?.addressFormat && (
                    <ThemedText
                      style={[styles.fieldHint, { color: subtextColor }]}
                    >
                      {selectedRailInfo.addressFormat.description}
                    </ThemedText>
                  )}
                </View>

                {/* Memo Input (if supported) */}
                {memoSupported && (
                  <View style={styles.fieldContainer}>
                    <View style={styles.fieldHeader}>
                      <ThemedText style={styles.fieldLabel}>
                        Memo{" "}
                        {selectedRailInfo?.memoRequired
                          ? "(Requerido)"
                          : "(Opcional)"}
                      </ThemedText>
                      <TouchableOpacity
                        style={[
                          styles.qrButton,
                          {
                            borderColor: tintColor,
                            backgroundColor: tintColor + "10",
                          },
                        ]}
                        onPress={() => {
                          setScanMode('memo');
                          setShowQRScanner(true);
                          setScanned(false);
                        }}
                      >
                        <Ionicons
                          name="qr-code-outline"
                          size={16}
                          color={tintColor}
                        />
                        <ThemedText
                          style={[styles.qrButtonText, { color: tintColor }]}
                        >
                          Escanear
                        </ThemedText>
                      </TouchableOpacity>
                    </View>
                    <TextInput
                      style={[
                        styles.memoInput,
                        { color: textColor, borderColor },
                      ]}
                      placeholder="Memo para la transacción (opcional)"
                      placeholderTextColor={subtextColor}
                      value={memo}
                      onChangeText={setMemo}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    <ThemedText
                      style={[styles.fieldHint, { color: subtextColor }]}
                    >
                      Algunas wallets requieren memo para identificar el
                      depósito
                    </ThemedText>
                  </View>
                )}

                {/* Validation Status */}
                {validationResult && !isValidating && (
                  <View style={styles.validationContainer}>
                    {validationResult.valid ? (
                      <View style={styles.validationSuccess}>
                        <Ionicons
                          name="checkmark-circle"
                          size={16}
                          color={successColor}
                        />
                        <ThemedText
                          style={[
                            styles.validationText,
                            { color: successColor },
                          ]}
                        >
                          Dirección válida
                        </ThemedText>
                      </View>
                    ) : (
                      <View style={styles.validationError}>
                        <Ionicons
                          name="alert-circle"
                          size={16}
                          color={errorColor}
                        />
                        <ThemedText
                          style={[styles.validationText, { color: errorColor }]}
                        >
                          {validationResult.errors?.join(", ") ||
                            "Dirección inválida"}
                        </ThemedText>
                      </View>
                    )}
                  </View>
                )}

                <ThemedButton
                  title="Continuar"
                  onPress={handleContinueWithExternal}
                  disabled={
                    !externalAddress.trim() ||
                    isValidating ||
                    !validationResult?.valid
                  }
                  style={styles.continueButton}
                />
              </View>
            )}
          </View>

          {/* Search */}
          {filteredRecentRecipients.length > 0 ||
            (filteredSavedRecipients.length > 0 && (
              <View
                style={[
                  styles.searchContainer,
                  { backgroundColor: cardColor, borderColor },
                ]}
              >
                <Ionicons
                  name="search"
                  size={20}
                  color={subtextColor}
                  style={styles.searchIcon}
                />
                <TextInput
                  style={[styles.searchInput, { color: textColor }]}
                  placeholder="Buscar destinatarios..."
                  placeholderTextColor={subtextColor}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                {searchQuery && (
                  <TouchableOpacity onPress={() => setSearchQuery("")}>
                    <Ionicons
                      name="close-circle"
                      size={20}
                      color={subtextColor}
                    />
                  </TouchableOpacity>
                )}
              </View>
            ))}

          {/* Address Book */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <ThemedText style={styles.sectionTitle}>Libro de Direcciones</ThemedText>
              <TouchableOpacity
                style={styles.viewAllButton}
                onPress={() => setShowAddressBookModal(true)}
              >
                <ThemedText style={[styles.viewAllText, { color: tintColor }]}>
                  Ver todas
                </ThemedText>
              </TouchableOpacity>
            </View>

            {loadingAddressBook ? (
              <>
                {[1, 2, 3].map((i) => (
                  <RecipientSkeleton key={i} />
                ))}
              </>
            ) : addressBookEntries.length > 0 ? (
              <>
                {addressBookEntries.slice(0, 3).map((entry) => (
                  <TouchableOpacity
                    key={entry.id}
                    style={[
                      styles.recipientItem,
                      { backgroundColor: cardColor, borderColor },
                    ]}
                    onPress={() => handleAddressBookEntrySelect(entry)}
                    activeOpacity={0.7}
                  >
                    <View
                      style={[
                        styles.recipientIcon,
                        { backgroundColor: getNetworkColor(entry.network) + "15" },
                      ]}
                    >
                      <ThemedText style={[
                        styles.networkIconText, 
                        { color: getNetworkColor(entry.network) }
                      ]}>
                        {getNetworkIcon(entry.network)}
                      </ThemedText>
                    </View>
                    <View style={styles.recipientInfo}>
                      <View style={styles.recipientNameRow}>
                        <ThemedText style={styles.recipientName}>
                          {entry.name}
                        </ThemedText>
                        {entry.is_favorite && (
                          <Ionicons name="heart" size={14} color={errorColor} />
                        )}
                      </View>
                      <ThemedText
                        style={[styles.recipientDetail, { color: subtextColor }]}
                      >
                        {entry.address.slice(0, 8)}...{entry.address.slice(-8)}
                      </ThemedText>
                      {(entry.tag || entry.memo) && (
                        <View style={styles.addressTags}>
                          {entry.tag && (
                            <View style={[styles.addressTag, { backgroundColor: tintColor + '15' }]}>
                              <ThemedText style={[styles.addressTagText, { color: tintColor }]}>
                                {entry.tag}
                              </ThemedText>
                            </View>
                          )}
                          {entry.memo && (
                            <View style={[styles.addressTag, { backgroundColor: getNetworkColor(entry.network) + '15' }]}>
                              <ThemedText style={[styles.addressTagText, { color: getNetworkColor(entry.network) }]}>
                                Memo
                              </ThemedText>
                            </View>
                          )}
                        </View>
                      )}
                    </View>
                    <Ionicons
                      name="chevron-forward"
                      size={20}
                      color={subtextColor}
                    />
                  </TouchableOpacity>
                ))}
                
                {addressBookEntries.length > 3 && (
                  <TouchableOpacity
                    style={[
                      styles.showMoreButton,
                      { backgroundColor: cardColor, borderColor }
                    ]}
                    onPress={() => setShowAddressBookModal(true)}
                  >
                    <ThemedText style={[styles.showMoreText, { color: tintColor }]}>
                      Ver {addressBookEntries.length - 3} direcciones más
                    </ThemedText>
                    <Ionicons name="chevron-forward" size={16} color={tintColor} />
                  </TouchableOpacity>
                )}
              </>
            ) : (
              <View style={styles.emptyAddressBook}>
                <Ionicons name="wallet-outline" size={32} color={subtextColor} />
                <ThemedText style={[styles.emptyText, { color: subtextColor }]}>
                  No tienes direcciones guardadas para {selectedRailInfo?.name}
                </ThemedText>
                <TouchableOpacity
                  style={[styles.addAddressButton, { backgroundColor: tintColor + '15' }]}
                  onPress={() => setShowAddAddressModal(true)}
                >
                  <Ionicons name="add" size={16} color={tintColor} />
                  <ThemedText style={[styles.addAddressText, { color: tintColor }]}>
                    Agregar dirección
                  </ThemedText>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Saved Recipients */}
          {isLoadingRecipients ? (
            <View style={styles.section}>
              <ThemedText style={styles.sectionTitle}>Guardados</ThemedText>
              {[1, 2].map((i) => (
                <RecipientSkeleton key={i} />
              ))}
            </View>
          ) : filteredSavedRecipients.length > 0 ? (
            <View style={styles.section}>
              <ThemedText style={styles.sectionTitle}>Guardados</ThemedText>
              {filteredSavedRecipients.map((recipient) => (
                <TouchableOpacity
                  key={recipient.id}
                  style={[
                    styles.recipientItem,
                    { backgroundColor: cardColor, borderColor },
                  ]}
                  onPress={() => handleRecipientSelect(recipient)}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.recipientIcon,
                      { backgroundColor: tintColor + "15" },
                    ]}
                  >
                    <Ionicons
                      name={
                        recipient.type === "internal_user" ? "person" : "wallet"
                      }
                      size={24}
                      color={tintColor}
                    />
                  </View>
                  <View style={styles.recipientInfo}>
                    <ThemedText style={styles.recipientName}>
                      {recipient.name}
                    </ThemedText>
                    <ThemedText
                      style={[styles.recipientDetail, { color: subtextColor }]}
                    >
                      {recipient.type === "internal_user"
                        ? "Usuario Peyo Pagos"
                        : `${
                            recipient.paymentRail || "ethereum"
                          } • ${recipient.address?.slice(0, 12)}...`}
                    </ThemedText>
                  </View>
                  {recipient.isVerified && (
                    <Ionicons
                      name="checkmark-circle"
                      size={16}
                      color={successColor}
                    />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          {/* Empty State */}
          {!isLoadingRecipients &&
            filteredRecentRecipients.length === 0 &&
            filteredSavedRecipients.length === 0 &&
            searchQuery && (
              <View style={styles.emptyState}>
                <Ionicons name="search" size={48} color={subtextColor} />
                <ThemedText
                  style={[styles.emptyStateTitle, { color: subtextColor }]}
                >
                  No se encontraron destinatarios
                </ThemedText>
                <ThemedText
                  style={[styles.emptyStateSubtitle, { color: subtextColor }]}
                >
                  Prueba con otro término de búsqueda o usa una dirección
                  externa
                </ThemedText>
              </View>
            )}

          {/* Initial Empty State */}
          {/* {!isLoadingRecipients &&
            filteredRecentRecipients.length === 0 &&
            filteredSavedRecipients.length === 0 &&
            !searchQuery && (
              <View style={styles.emptyState}>
                <Ionicons
                  name="people-outline"
                  size={48}
                  color={subtextColor}
                />
                <ThemedText
                  style={[styles.emptyStateTitle, { color: subtextColor }]}
                >
                  No tienes destinatarios guardados
                </ThemedText>
                <ThemedText
                  style={[styles.emptyStateSubtitle, { color: subtextColor }]}
                >
                  Los destinatarios aparecerán aquí después de realizar
                  transferencias
                </ThemedText>
              </View>
            )} */}
        </ScrollView>
      </SafeAreaView>

      {/* QR Scanner Modal */}
      <Modal
        visible={showQRScanner}
        animationType="slide"
        presentationStyle="fullScreen"
      >
        <View style={styles.qrModalContainer}>
          {permission?.granted ? (
            <>
              <CameraView
                style={styles.camera}
                facing="back"
                onBarcodeScanned={({ data }) => handleQRScan(data)}
                barcodeScannerSettings={{
                  barcodeTypes: ["qr"],
                }}
              />

              {/* QR Scanner Overlay */}
              <View style={styles.qrOverlay}>
                <View style={styles.qrHeader}>
                  <TouchableOpacity
                    style={styles.qrCloseButton}
                    onPress={() => {
                      setShowQRScanner(false);
                      setScanned(false);
                    }}
                  >
                    <Ionicons name="close" size={24} color="white" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.qrGalleryButton}
                    onPress={handleUploadFromGallery}
                  >
                    <Ionicons name="image-outline" size={24} color="white" />
                  </TouchableOpacity>
                </View>

                <View style={styles.qrScanArea}>
                  <View style={styles.qrFrame}>
                    {/* Corner indicators */}
                    <View style={[styles.qrCorner, styles.qrCornerTopLeft]} />
                    <View style={[styles.qrCorner, styles.qrCornerTopRight]} />
                    <View
                      style={[styles.qrCorner, styles.qrCornerBottomLeft]}
                    />
                    <View
                      style={[styles.qrCorner, styles.qrCornerBottomRight]}
                    />

                    {/* Animated scan line */}
                    <Animated.View
                      style={[
                        styles.qrScanLine,
                        {
                          top: scanLineAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, 240], // Adjust based on frame size
                          }),
                        },
                      ]}
                    />
                  </View>

                  <ThemedText style={styles.qrInstructions}>
                    Apunta la cámara hacia el código QR de la wallet
                  </ThemedText>
                </View>
              </View>
            </>
          ) : (
            <View style={styles.qrPermissionContainer}>
              <Ionicons name="camera-outline" size={64} color={subtextColor} />
              <ThemedText
                style={[styles.qrPermissionTitle, { color: textColor }]}
              >
                Permiso de cámara requerido
              </ThemedText>
              <ThemedText
                style={[styles.qrPermissionText, { color: subtextColor }]}
              >
                Necesitamos acceso a la cámara para escanear códigos QR
              </ThemedText>
              <View style={styles.qrPermissionButtons}>
                <ThemedButton
                  title="Solicitar permiso"
                  onPress={requestPermission}
                  style={styles.qrPermissionButton}
                />
                <ThemedButton
                  title="Cancelar"
                  type="outline"
                  onPress={() => setShowQRScanner(false)}
                  style={styles.qrPermissionButton}
                />
              </View>
            </View>
          )}
        </View>
      </Modal>

      {/* Address Book Modals */}
      <AddAddressModal
        visible={showAddAddressModal}
        onClose={() => setShowAddAddressModal(false)}
        onAddressAdded={() => {
          setShowAddAddressModal(false);
          loadAddressBook();
        }}
        profileId={profileId || ''}
        prefilledNetwork={selectedNetwork}
      />

      <AddressBookModal
        visible={showAddressBookModal}
        onClose={() => setShowAddressBookModal(false)}
        profileId={profileId || ''}
        onSelectAddress={handleAddressBookEntrySelect}
        selectionMode={true}
      />

      {/* Hidden WebView for QR processing from gallery */}
      {qrProcessingHtml && (
        <WebView
          source={{ html: qrProcessingHtml }}
          onMessage={handleQrWebViewMessage}
          style={{ height: 0, width: 0, opacity: 0 }}
          javaScriptEnabled
        />
      )}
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
  // Custom Header Styles
  headerContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    minHeight: 60,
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
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 2,
  },
  headerSubtitle: {
    fontSize: 14,
    fontWeight: "500",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: 32,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
  },
  // Enhanced External Address Styles
  externalAddressCard: {
    borderWidth: 1,
    borderRadius: 20,
    marginBottom: 24,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  externalAddressHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
  },
  externalAddressIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  externalAddressContent: {
    flex: 1,
  },
  externalAddressTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 4,
  },
  externalAddressSubtitle: {
    fontSize: 14,
    fontWeight: "500",
  },
  externalAddressForm: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderTopWidth: 1,
    borderTopColor: "rgba(0,0,0,0.05)",
  },
  fieldContainer: {
    marginBottom: 20,
  },
  fieldHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 16,
    fontWeight: "600",
  },
  qrButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 20,
    gap: 6,
  },
  qrButtonText: {
    fontSize: 14,
    fontWeight: "600",
  },
  addressInputContainer: {
    position: "relative",
  },
  addressInput: {
    borderWidth: 2,
    borderRadius: 16,
    padding: 16,
    fontSize: 16,
    minHeight: 60,
    textAlignVertical: "top",
    paddingRight: 80,
  },
  validationIndicator: {
    position: "absolute",
    right: 50,
    top: 20,
    padding: 4,
  },
  clearButton: {
    position: "absolute",
    right: 16,
    top: 18,
    padding: 4,
  },
  memoInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    minHeight: 48,
  },
  fieldHint: {
    fontSize: 13,
    marginTop: 8,
    lineHeight: 18,
  },
  validationContainer: {
    marginBottom: 16,
  },
  validationSuccess: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  validationError: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  validationText: {
    fontSize: 14,
    fontWeight: "500",
    flex: 1,
  },
  continueButton: {
    marginTop: 8,
  },
  section: {
    marginBottom: 28,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 16,
  },
  recipientItem: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  recipientIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  recipientInfo: {
    flex: 1,
  },
  recipientName: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 4,
  },
  recipientDetail: {
    fontSize: 14,
    lineHeight: 18,
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 64,
    paddingHorizontal: 32,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginTop: 20,
    marginBottom: 12,
    textAlign: "center",
  },
  emptyStateSubtitle: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
  },
  // Skeleton styles
  skeletonIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 16,
  },
  skeletonText: {
    borderRadius: 4,
    marginBottom: 6,
  },
  skeletonTextLarge: {
    height: 16,
    width: "70%",
  },
  skeletonTextSmall: {
    height: 14,
    width: "50%",
  },
  // QR Scanner Modal Styles
  qrModalContainer: {
    flex: 1,
    backgroundColor: "black",
  },
  camera: {
    flex: 1,
  },
  qrOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  qrHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
  },
  qrCloseButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  qrGalleryButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  qrScanArea: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  qrFrame: {
    width: 250,
    height: 250,
    position: "relative",
  },
  qrCorner: {
    position: "absolute",
    width: 30,
    height: 30,
    borderColor: "white",
  },
  qrCornerTopLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 3,
    borderLeftWidth: 3,
  },
  qrCornerTopRight: {
    top: 0,
    right: 0,
    borderTopWidth: 3,
    borderRightWidth: 3,
  },
  qrCornerBottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
  },
  qrCornerBottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
  },
  qrScanLine: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: "white",
    opacity: 0.8,
  },
  qrInstructions: {
    color: "white",
    fontSize: 16,
    textAlign: "center",
    marginTop: 40,
    paddingHorizontal: 20,
    lineHeight: 22,
  },
  qrPermissionContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  qrPermissionTitle: {
    fontSize: 20,
    fontWeight: "600",
    marginTop: 20,
    marginBottom: 12,
    textAlign: "center",
  },
  qrPermissionText: {
    fontSize: 16,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 30,
  },
  qrPermissionButtons: {
    width: "100%",
    gap: 12,
  },
  qrPermissionButton: {
    width: "100%",
  },
  // Address Book Styles
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  viewAllButton: {
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  viewAllText: {
    fontSize: 14,
    fontWeight: '600',
  },
  networkIconText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  recipientNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  addressTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  addressTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  addressTagText: {
    fontSize: 10,
    fontWeight: '500',
  },
  showMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginTop: 8,
  },
  showMoreText: {
    fontSize: 14,
    fontWeight: '500',
  },
  emptyAddressBook: {
    alignItems: 'center',
    paddingVertical: 32,
    gap: 12,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 8,
  },
  addAddressButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 6,
  },
  addAddressText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
