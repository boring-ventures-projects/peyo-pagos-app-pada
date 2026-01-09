import DocumentCamera from '@/app/components/kyc/DocumentCamera';
import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { useKycStore } from '@/app/store';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, TouchableOpacity, View, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemedButton } from '@/app/components/ThemedButton';

export default function SelfieCaptureScreen() {
  const router = useRouter();
  const { uploadDocument } = useKycStore();
  const [showRecommendationsModal, setShowRecommendationsModal] = useState(true);

  const handlePictureTaken = async (base64: string) => {
    console.log("📷 Handling selfie picture...");
    try {
      // Wait for selfie upload to complete
      await uploadDocument({ type: 'selfie', file: base64 });
      console.log("✅ Selfie uploaded successfully");
      // Navigate to document-review, which will handle the final KYC completion
      router.push('./document-review');
    } catch (error) {
      console.error("❌ Error uploading selfie:", error);
      // Could show error alert here
    }
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={["top"]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <ThemedText style={styles.headerTitle}>Selfie</ThemedText>
        </View>
        <ThemedText style={styles.subtitle}>
          Centra tu rostro en el óvalo y asegúrate de que haya buena iluminación.
        </ThemedText>
      </SafeAreaView>
      <View style={styles.cameraContainer}>
        <DocumentCamera onPictureTaken={handlePictureTaken} overlayType="face" />
      </View>

      {/* Recommendations Modal */}
      <Modal
        visible={showRecommendationsModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowRecommendationsModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalIconContainer}>
              <Ionicons name="information-circle" size={48} color="#007AFF" />
            </View>

            <ThemedText style={styles.modalTitle}>Recomendaciones para tu selfie</ThemedText>

            <View style={styles.recommendationsList}>
              <View style={styles.recommendationItem}>
                <Ionicons name="glasses-outline" size={24} color="#FF3B30" style={styles.recommendationIcon} />
                <ThemedText style={styles.recommendationText}>
                  No uses gafas, lentes de sol o accesorios que cubran tu rostro
                </ThemedText>
              </View>

              <View style={styles.recommendationItem}>
                <Ionicons name="sunny-outline" size={24} color="#007AFF" style={styles.recommendationIcon} />
                <ThemedText style={styles.recommendationText}>
                  Asegúrate de tener buena iluminación en tu rostro
                </ThemedText>
              </View>

              <View style={styles.recommendationItem}>
                <Ionicons name="person-outline" size={24} color="#007AFF" style={styles.recommendationIcon} />
                <ThemedText style={styles.recommendationText}>
                  Centra tu rostro en el óvalo y mantén una expresión neutral
                </ThemedText>
              </View>

              <View style={styles.recommendationItem}>
                <Ionicons name="remove-circle-outline" size={24} color="#FF3B30" style={styles.recommendationIcon} />
                <ThemedText style={styles.recommendationText}>
                  No uses gorros, sombreros o cualquier otro accesorio en la cabeza
                </ThemedText>
              </View>
            </View>

            <ThemedButton
              title="Entendido"
              onPress={() => setShowRecommendationsModal(false)}
              style={styles.modalButton}
            />
          </View>
        </View>
      </Modal>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    paddingHorizontal: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginLeft: 5,
  },
  subtitle: {
    textAlign: 'left',
    marginBottom: 16,
    paddingHorizontal: 10,
  },
  cameraContainer: {
    flex: 1,
    borderRadius: 15,
    overflow: 'hidden',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
  },
  modalIconContainer: {
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 20,
    color: '#000',
  },
  recommendationsList: {
    width: '100%',
    marginBottom: 24,
  },
  recommendationItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
    paddingHorizontal: 8,
  },
  recommendationIcon: {
    marginRight: 12,
    marginTop: 2,
  },
  recommendationText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 22,
    color: '#333',
  },
  modalButton: {
    width: '100%',
    marginTop: 8,
  },
}); 