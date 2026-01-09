import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import { readAsStringAsync } from "expo-file-system/legacy";
import * as ImageManipulator from "expo-image-manipulator";
import { useFocusEffect, useRouter, useLocalSearchParams } from "expo-router";
import { launchImageLibrary } from "react-native-image-picker";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    Alert,
    Animated,
    Dimensions,
    Linking,
    Modal,
    Platform,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

const { width: screenWidth, height: screenHeight } = Dimensions.get("window");
const SCAN_FRAME_SIZE = Math.min(screenWidth, screenHeight) * 0.6;

interface PeyoQRData {
  peyo_wallet_id: string;  // PW-XXXXXX format
  wallet_name: string;
  owner_first_name: string;
  owner_last_name: string;
}

export default function QRScannerScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const fromWithdrawal = params.fromWithdrawal === 'true';
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [cameraType] = useState<"front" | "back">("back");
  const [showTagInput, setShowTagInput] = useState(false);
  const [tagInput, setTagInput] = useState("");
  const [cameraError, setCameraError] = useState(false);
  const [cameraKey, setCameraKey] = useState(0); // Key para forzar re-renderizado
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [shouldRenderCamera, setShouldRenderCamera] = useState(false);
  const [qrProcessingHtml, setQrProcessingHtml] = useState<string | null>(null);
  const qrProcessingResolve = useRef<((value: string | null) => void) | null>(null);
  
  // Logs: component lifecycle
  useEffect(() => {
    console.log('🟢 QRScannerScreen mounted');
    return () => console.log('🔴 QRScannerScreen unmounted');
  }, []);

  // Animation values
  const scanLineAnim = useRef(new Animated.Value(0)).current;
  const cornerAnim = useRef(new Animated.Value(0)).current;

  const backgroundColor = useThemeColor({}, "background");
  const tintColor = useThemeColor({}, "tint") || "#007AFF";
  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const cardColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");

  // Request camera permission on mount
  useEffect(() => {
    console.log('🔎 Camera permission state:', {
      hasPermissionObject: !!permission,
      granted: !!permission?.granted,
      canAskAgain: permission?.canAskAgain,
    });
    
    // Only request permission if we have permission object but no grant
    if (permission && !permission.granted && permission.canAskAgain) {
      console.log('📋 Requesting camera permission...');
      requestPermission().then((res) => {
        console.log('✅ Permission request result:', res);
      }).catch((e) => console.warn('⚠️ Permission request error:', e));
    }
  }, [permission?.granted, permission?.canAskAgain]); // Simplified dependencies

  // Control camera rendering based on permissions and focus
  useEffect(() => {
    if (permission?.granted) {
      console.log('✅ Permission granted, enabling camera render');
      setShouldRenderCamera(true);
    } else {
      console.log('❌ Permission not granted, disabling camera render');
      setShouldRenderCamera(false);
    }
  }, [permission?.granted]);

  // Reset scanned state when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      console.log('🔄 QR Scanner screen focused');
      
      if (permission?.granted) {
        setShouldRenderCamera(true);
        // Small delay to ensure the screen is fully focused before initializing camera
        const timer = setTimeout(() => {
          handleRefreshCamera();
        }, 200);
        
        return () => {
          console.log('🚪 QR Scanner screen unfocused');
          clearTimeout(timer);
          stopAnimations();
          setIsCameraReady(false);
          setCameraError(false);
          setScanned(false);
          setShouldRenderCamera(false);
        };
      }
      
      return () => {
        console.log('🚪 QR Scanner screen unfocused (no permission)');
        stopAnimations();
        setIsCameraReady(false);
        setCameraError(false);
        setScanned(false);
        setShouldRenderCamera(false);
      };
    }, [permission?.granted])
  );

  // Store animation references to control them
  const animationRefs = useRef<{
    scanLineAnimation?: any;
    cornerAnimation?: any;
  }>({});

  const startAnimations = useCallback(() => {
    if (cameraError || scanned || !isCameraReady) {
      return;
    }
    
    console.log('▶️ Starting QR scanner animations');
    
    // Stop existing animations first
    if (animationRefs.current.scanLineAnimation) {
      animationRefs.current.scanLineAnimation.stop();
    }
    if (animationRefs.current.cornerAnimation) {
      animationRefs.current.cornerAnimation.stop();
    }

    // Reset animation values
    scanLineAnim.setValue(0);
    cornerAnim.setValue(0);
    
    // Start scanning line animation
    animationRefs.current.scanLineAnimation = Animated.loop(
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
    );

    // Start corner animation
    animationRefs.current.cornerAnimation = Animated.loop(
      Animated.timing(cornerAnim, {
        toValue: 1,
        duration: 1500,
        useNativeDriver: false,
      })
    );

    animationRefs.current.scanLineAnimation.start();
    animationRefs.current.cornerAnimation.start();
  }, [scanLineAnim, cornerAnim, cameraError, scanned, isCameraReady]);

  const stopAnimations = useCallback(() => {
    console.log('🛑 Stopping QR scanner animations');
    if (animationRefs.current.scanLineAnimation) {
      animationRefs.current.scanLineAnimation.stop();
    }
    if (animationRefs.current.cornerAnimation) {
      animationRefs.current.cornerAnimation.stop();
    }
    scanLineAnim.setValue(0);
    cornerAnim.setValue(0);
  }, [scanLineAnim, cornerAnim]);

  // Start animations when camera is ready
  useEffect(() => {
    if (isCameraReady && permission?.granted && !scanned && !cameraError) {
      console.log('📷 Camera ready, starting animations');
      setTimeout(() => startAnimations(), 500);
    } else if (!isCameraReady || cameraError || scanned) {
      stopAnimations();
    }
  }, [isCameraReady, permission?.granted, scanned, cameraError, startAnimations, stopAnimations]);

  // Monitor camera key changes and reset state appropriately
  useEffect(() => {
    if (cameraKey > 0) {
      console.log(`📷 Camera key changed to ${cameraKey}, resetting state`);
      // Reset state when camera is being re-initialized
      setIsCameraReady(false);
      setCameraError(false);
    }
  }, [cameraKey]);

  const handleBarCodeScanned = ({
    data,
  }: {
    type: string;
    data: string;
  }) => {
    console.log('📨 onBarcodeScanned called. Data length:', data?.length ?? 0);
    if (scanned) {
      console.log('⏭️ Ignoring scan because already processed');
      return;
    }
    setScanned(true);
    
    try {
      // Parse QR data
      const qrData: PeyoQRData = JSON.parse(data);
      
      // Validate it's a Peyo Pagos wallet QR
      if (qrData.peyo_wallet_id && qrData.wallet_name) {
        // Navigate to transfer screen with wallet data
        router.push({
          pathname: "/(private)/transfer-qr" as any,
          params: {
            recipientWalletId: qrData.peyo_wallet_id,
            recipientWalletName: qrData.wallet_name,
            recipientOwnerName: `${qrData.owner_first_name} ${qrData.owner_last_name}`,
          },
        });
      } else {
        Alert.alert(
          "QR no válido",
          "Este código QR no pertenece a Peyo Pagos",
          [
            {
              text: "OK",
              onPress: () => setScanned(false),
            },
          ]
        );
      }
    } catch (error) {
      Alert.alert(
        "QR no válido",
        "No se pudo leer el código QR. Por favor intenta de nuevo.",
        [
          {
            text: "OK",
            onPress: () => setScanned(false),
          },
        ]
      );
    }
  };

  const handleMyQR = () => {
    router.push("/(private)/my-qr" as any);
  };

  const handleWriteTag = () => {
    setShowTagInput(true);
  };

  const handleWalletIdSubmit = () => {
    if (tagInput.trim()) {
      // Navigate to transfer screen with Wallet ID
      router.push({
        pathname: "/(private)/transfer-qr" as any,
        params: {
          recipientWalletId: tagInput.trim(),
          findByWalletId: "true",
        },
      });
      setTagInput("");
      setShowTagInput(false);
    }
  };

  const handleQrWebViewMessage = (event: any) => {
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
  };

  const processImageForQR = async (imageUri: string): Promise<string | null> => {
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
  };

  const handleUpload = async () => {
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
              // Successfully decoded QR code
              console.log('✅ QR code successfully decoded from image');
              handleBarCodeScanned({ type: 'qr', data: qrData });
            } else {
              // Could not decode QR code
              Alert.alert(
                "No se encontró código QR",
                "No se pudo detectar un código QR válido en la imagen seleccionada. Por favor, intenta con otra imagen o usa el escáner de cámara.",
                [
                  {
                    text: "OK",
                    style: "cancel",
                  },
                  {
                    text: "Usar cámara",
                    onPress: () => handleRefreshCamera(),
                  },
                ]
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
  };

  const openSettings = () => {
    if (Platform.OS === "ios") {
      Linking.openURL("app-settings:");
    } else {
      Linking.openSettings();
    }
  };

  const handleRefreshCamera = () => {
    console.log('🔄 Manual camera refresh');
    stopAnimations();
    setScanned(false);
    setCameraError(false);
    setIsCameraReady(false);
    
    // Temporarily disable camera rendering, then re-enable with new key
    setShouldRenderCamera(false);
    
    setTimeout(() => {
      setCameraKey(prev => prev + 1);
      setShouldRenderCamera(true);
    }, 100);
  };

  const handleCameraReady = () => {
    console.log('📷 Camera ready callback');
    setIsCameraReady(true);
    setCameraError(false);
  };

  const handleCameraError = (error: any) => {
    console.error('📷 Camera error:', error);
    setCameraError(true);
    setIsCameraReady(false);
  };

  // Add callback for when camera mount fails
  const handleCameraMountError = (error: any) => {
    console.error('📷 Camera mount error:', error);
    setCameraError(true);
    setIsCameraReady(false);
    
    // Try to recover after a short delay
    setTimeout(() => {
      console.log('🔄 Attempting camera recovery...');
      setCameraKey(prev => prev + 1);
    }, 1000);
  };

  if (!permission) {
    console.log('⏳ Waiting for camera permission object...');
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.permissionContainer}>
            <Ionicons name="camera-outline" size={80} color={tintColor} />
            <ThemedText style={styles.permissionTitle}>
              Cargando permisos...
            </ThemedText>
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  if (!permission.granted) {
    console.log('🚫 Camera permission not granted');
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.permissionContainer}>
            <Ionicons name="camera-outline" size={80} color={tintColor} />
            <ThemedText style={styles.permissionTitle}>
              Permisos de cámara requeridos
            </ThemedText>
            <ThemedText style={styles.permissionText}>
              Para escanear códigos QR, necesitamos acceso a tu cámara.
            </ThemedText>
            <TouchableOpacity
              style={[styles.permissionButton, { backgroundColor: tintColor }]}
              onPress={requestPermission}
            >
              <ThemedText style={styles.permissionButtonText}>
                Permitir acceso a la cámara
              </ThemedText>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.settingsButton}
              onPress={openSettings}
            >
              <ThemedText style={styles.settingsButtonText}>
                Abrir configuración
              </ThemedText>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        {/* Camera View */}
        <View style={styles.camera}>
          {shouldRenderCamera && permission?.granted && (
            <CameraView
              key={`camera-${cameraKey}`} // Unique key based on cameraKey
              style={StyleSheet.absoluteFillObject}
              facing={cameraType}
              onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
              onCameraReady={handleCameraReady}
              onMountError={handleCameraMountError}
              barcodeScannerSettings={{
                barcodeTypes: ["qr"],
              }}
            />
          )}
          {/* Dark Overlay */}
          <View style={styles.overlay}>
            {/* Header */}
            <View style={styles.header}>
              {/* Back Button - Only show when coming from withdrawal */}
              {fromWithdrawal ? (
                <TouchableOpacity
                  style={[styles.headerActionButton, { backgroundColor: "rgba(255, 255, 255, 0.2)" }]}
                  onPress={() => router.push('/(private)/withdraw/withdrawal-method' as any)}
                  activeOpacity={0.85}
                >
                  <Ionicons name="arrow-back" size={20} color="#fff" />
                </TouchableOpacity>
              ) : (
                <View style={{ width: 40 }} />
              )}

              <ThemedText style={styles.headerTitle}>Escanear QR</ThemedText>
              <View style={styles.headerActions}>
                {/* Reset Scanner Button */}
                <TouchableOpacity
                  style={[styles.headerActionButton, { backgroundColor: "rgba(255, 255, 255, 0.2)" }]}
                  onPress={handleRefreshCamera}
                  activeOpacity={0.85}
                >
                  <Ionicons name="refresh-outline" size={20} color="#fff" />
                </TouchableOpacity>

                {/* My QR Button */}
                <TouchableOpacity
                  style={[styles.headerActionButton, { backgroundColor: tintColor }]}
                  onPress={handleMyQR}
                  activeOpacity={0.85}
                >
                  <Ionicons name="qr-code-outline" size={20} color="#fff" />
                </TouchableOpacity>
              </View>
            </View>

            {/* Scanning Frame */}
            <View style={styles.scanFrameContainer}>
              <View style={[
                styles.scanFrame,
                scanned && styles.scanFramePaused,
                cameraError && styles.scanFrameError
              ]}>
                {/* Corner Indicators */}
                <View style={[styles.corner, styles.cornerTopLeft]} />
                <View style={[styles.corner, styles.cornerTopRight]} />
                <View style={[styles.corner, styles.cornerBottomLeft]} />
                <View style={[styles.corner, styles.cornerBottomRight]} />

                {/* Animated Scanning Line - only show when not scanned and camera is ready */}
                {!scanned && isCameraReady && !cameraError && (
                  <Animated.View
                    style={[
                      styles.scanLine,
                      {
                        transform: [
                          {
                            translateY: scanLineAnim.interpolate({
                              inputRange: [0, 1],
                              outputRange: [0, SCAN_FRAME_SIZE - 2],
                            }),
                          },
                        ],
                      },
                    ]}
                  />
                )}

                {/* Pause indicator when scanned */}
                {scanned && (
                  <View style={styles.pauseIndicator}>
                    <Ionicons name="pause-circle" size={40} color="#FF6B6B" />
                    <ThemedText style={styles.pauseText}>Pausado</ThemedText>
                  </View>
                )}

                {/* Error indicator when camera error */}
                {cameraError && (
                  <View style={styles.errorIndicator}>
                    <Ionicons name="warning" size={40} color="#FFA500" />
                    <ThemedText style={styles.errorText}>Error de cámara</ThemedText>
                  </View>
                )}

                {/* Loading indicator when camera not ready */}
                {!isCameraReady && !cameraError && (
                  <View style={styles.loadingIndicator}>
                    <Ionicons name="camera-outline" size={40} color="#007AFF" />
                    <ThemedText style={styles.loadingText}>Inicializando cámara...</ThemedText>
                  </View>
                )}
              </View>
            </View>

            {/* Instruction Text */}
            <View style={styles.instructionContainer}>
              <ThemedText style={styles.instructionText}>
                {cameraError 
                  ? "Error de cámara. Toca el botón de refrescar para reintentar."
                  : !isCameraReady
                    ? "Inicializando cámara..."
                    : scanned 
                      ? "Scanner pausado. Toca el botón de refrescar para continuar escaneando."
                      : "Coloca el código QR dentro del marco"
                }
              </ThemedText>
              {(scanned || cameraError || !isCameraReady) && (
                <View style={styles.scannerStatus}>
                  <View style={[styles.statusDot, { 
                    backgroundColor: cameraError ? "#FFA500" : !isCameraReady ? "#007AFF" : "#FF6B6B" 
                  }]} />
                  <ThemedText style={styles.statusText}>
                    {cameraError ? "Error de cámara" : !isCameraReady ? "Inicializando" : "Scanner pausado"}
                  </ThemedText>
                </View>
              )}
            </View>

            {/* Bottom Action Buttons */}
            <View style={styles.bottomContainer}>
              {/* Upload Button */}
              <TouchableOpacity
                style={styles.actionButton}
                onPress={handleUpload}
                activeOpacity={0.8}
              >
                <Ionicons name="image-outline" size={24} color="white" />
                <ThemedText style={styles.actionButtonText}>Subir código QR</ThemedText>
              </TouchableOpacity>

              {/* Write Wallet ID Button */}
              <TouchableOpacity
                style={styles.actionButton}
                onPress={handleWriteTag}
                activeOpacity={0.8}
              >
                <Ionicons name="keypad-outline" size={24} color="white" />
                <ThemedText style={styles.actionButtonText}>Escribir Wallet ID</ThemedText>
              </TouchableOpacity>
            </View>

            {/* Scanner Info */}
            <View style={styles.scannerInfo}>
              <ThemedText style={styles.scannerInfoText}>
                💡 El scanner se pausa automáticamente después de detectar un código QR. 
                Usa el botón de refrescar para continuar escaneando.
              </ThemedText>
            </View>
          </View>
        </View>
      </SafeAreaView>

      {/* Modal for entering Peyo ID */}
      <Modal
        visible={showTagInput}
        transparent
        animationType="slide"
        onRequestClose={() => setShowTagInput(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: cardColor }]}>
            <View style={styles.modalHeader}>
              <ThemedText style={styles.modalTitle}>Escribir Wallet ID</ThemedText>
              <TouchableOpacity onPress={() => setShowTagInput(false)}>
                <Ionicons name="close" size={24} color={textColor} />
              </TouchableOpacity>
            </View>
            <ThemedText style={styles.modalDescription}>
              Ingresa el Wallet ID del destinatario
            </ThemedText>
            <TextInput
              style={[
                styles.tagInput,
                { backgroundColor: backgroundColor, color: textColor, borderColor },
              ]}
              placeholder="Ej: PW-ABC123"
              placeholderTextColor={subtextColor}
              value={tagInput}
              onChangeText={setTagInput}
              autoCapitalize="characters"
              autoCorrect={false}
            />
            <TouchableOpacity
              style={[
                styles.submitButton,
                { backgroundColor: tagInput.trim() ? tintColor : borderColor },
              ]}
              onPress={handleWalletIdSubmit}
              disabled={!tagInput.trim()}
            >
              <ThemedText style={styles.submitButtonText}>Continuar</ThemedText>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Hidden WebView for QR Processing */}
      {qrProcessingHtml && (
        <View style={{ position: 'absolute', width: 0, height: 0, opacity: 0 }}>
          <WebView
            source={{ html: qrProcessingHtml }}
            onMessage={handleQrWebViewMessage}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            style={{ width: 1, height: 1 }}
          />
        </View>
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
  camera: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0, 0, 0, 0.3)",
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "white",
  },
  headerSpacer: {
    width: 40,
  },
  headerActions: {
    flexDirection: "row",
    gap: 10,
  },
  headerActionButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  scanFrameContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  scanFrame: {
    width: SCAN_FRAME_SIZE,
    height: SCAN_FRAME_SIZE,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "transparent",
    position: "relative",
  },
  scanFramePaused: {
    borderColor: "rgba(255, 107, 107, 0.3)", // Red border when paused
  },
  scanFrameError: {
    borderColor: "rgba(255, 165, 0, 0.3)", // Orange border when error
  },
  corner: {
    position: "absolute",
    width: 20,
    height: 20,
    borderColor: "#007AFF",
    borderWidth: 3,
  },
  cornerTopLeft: {
    top: -2,
    left: -2,
    borderBottomWidth: 0,
    borderRightWidth: 0,
    borderTopLeftRadius: 20,
  },
  cornerTopRight: {
    top: -2,
    right: -2,
    borderBottomWidth: 0,
    borderLeftWidth: 0,
    borderTopRightRadius: 20,
  },
  cornerBottomLeft: {
    bottom: -2,
    left: -2,
    borderTopWidth: 0,
    borderRightWidth: 0,
    borderBottomLeftRadius: 20,
  },
  cornerBottomRight: {
    bottom: -2,
    right: -2,
    borderTopWidth: 0,
    borderLeftWidth: 0,
    borderBottomRightRadius: 20,
  },
  scanLine: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: "#007AFF",
    borderRadius: 1,
  },
  instructionContainer: {
    alignItems: "center",
    paddingHorizontal: 40,
    marginBottom: 60,
  },
  instructionText: {
    fontSize: 16,
    color: "white",
    textAlign: "center",
    lineHeight: 22,
  },
  bottomContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 40,
    paddingBottom: 40,
    gap: 16,
  },
  actionButton: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.3)",
    backgroundColor: "rgba(0, 0, 0, 0.3)",
    minWidth: 120,
  },
  actionButtonText: {
    color: "white",
    fontSize: 12,
    fontWeight: "500",
    marginTop: 8,
  },
  permissionContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  permissionTitle: {
    fontSize: 24,
    fontWeight: "bold",
    marginTop: 20,
    marginBottom: 10,
    textAlign: "center",
  },
  permissionText: {
    fontSize: 16,
    textAlign: "center",
    marginBottom: 30,
    opacity: 0.8,
  },
  permissionButton: {
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 10,
    marginBottom: 15,
  },
  permissionButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
  settingsButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  settingsButtonText: {
    fontSize: 14,
    opacity: 0.7,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
  },
  modalDescription: {
    fontSize: 14,
    opacity: 0.7,
    marginBottom: 20,
  },
  tagInput: {
    height: 50,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 15,
    fontSize: 16,
    marginBottom: 20,
  },
  submitButton: {
    height: 50,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  submitButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
  },
  scannerStatus: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
    paddingHorizontal: 20,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  statusText: {
    fontSize: 14,
    color: "white",
    opacity: 0.7,
  },
  pauseIndicator: {
    position: "absolute",
    top: "50%",
    left: "50%",
    transform: [{ translateX: -50 }, { translateY: -50 }],
    alignItems: "center",
    justifyContent: "center",
  },
  pauseText: {
    color: "white",
    fontSize: 16,
    marginTop: 10,
  },
  errorIndicator: {
    position: "absolute",
    top: "50%",
    left: "50%",
    transform: [{ translateX: -50 }, { translateY: -50 }],
    alignItems: "center",
    justifyContent: "center",
  },
  errorText: {
    color: "white",
    fontSize: 16,
    marginTop: 10,
  },
  loadingIndicator: {
    position: "absolute",
    top: "50%",
    left: "50%",
    transform: [{ translateX: -50 }, { translateY: -50 }],
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    color: "white",
    fontSize: 16,
    marginTop: 10,
  },
  scannerInfo: {
    paddingHorizontal: 40,
    paddingBottom: 40,
  },
  scannerInfoText: {
    fontSize: 14,
    color: "white",
    opacity: 0.7,
    textAlign: "center",
  },
});
