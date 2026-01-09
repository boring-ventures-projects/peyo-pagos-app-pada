import { ThemedButton } from '@/app/components/ThemedButton';
import { ThemedText } from '@/app/components/ThemedText';
import { useThemedAsset } from '@/app/hooks/useThemedAsset';
import { supabaseAdmin } from '@/app/services/supabaseAdmin';
import { useAuthStore } from '@/app/store/authStore';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface RejectionReason {
  id: string;
  reason: string;
  description: string;
  category: string;
}

export default function KycRejectedScreen() {
  const router = useRouter();
  const logo = useThemedAsset(
    require('@/assets/images/icon-light.png'),
    require('@/assets/images/icon-dark.png')
  );

  const { user, profile, logout } = useAuthStore();
  const [rejectionReasons, setRejectionReasons] = useState<RejectionReason[]>([]);
  const [requirementsDue, setRequirementsDue] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadRejectionData();
  }, []);

  const loadRejectionData = async () => {
    try {
      setIsLoading(true);
      
      // Primero obtener el profile ID del usuario
      const { data: userProfile, error: profileError } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('userId', user?.id)
        .single();

      if (profileError || !userProfile) {
        console.error('❌ Error obteniendo profile:', profileError);
        return;
      }

      // Obtener datos de rechazo desde la base de datos
      const { data: kycProfile, error } = await supabaseAdmin
        .from('kyc_profiles')
        .select('kyc_rejection_reason, requirements_due, bridge_raw_response')
        .eq('profile_id', userProfile.id)
        .single();

      if (error) {
        console.error('❌ Error loading rejection data:', error);
        return;
      }

      // Parsear rejection reasons desde bridge_raw_response
      if (kycProfile?.bridge_raw_response) {
        const bridgeData = kycProfile.bridge_raw_response;
        const reasons = bridgeData.rejection_reasons || [];
        
        const mappedReasons: RejectionReason[] = reasons.map((reason: any, index: number) => ({
          id: `reason-${index}`,
          reason: reason.reason || 'Rechazo general',
          description: reason.description || 'No se proporcionó descripción específica',
          category: reason.category || 'general'
        }));
        
        setRejectionReasons(mappedReasons);
      }

      // Parsear requirements due
      if (kycProfile?.requirements_due) {
        setRequirementsDue(kycProfile.requirements_due);
      }

    } catch (error) {
      console.error('❌ Error loading rejection data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleContactSupport = () => {
    Alert.alert(
      'Contactar Soporte',
      '¿Deseas contactar al equipo de soporte para revisar tu caso?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'Contactar', 
          onPress: () => {
            // Aquí podrías abrir un enlace de soporte o mostrar información de contacto
            Alert.alert(
              'Información de Contacto',
              'Email: soporte@peyo.com\nTeléfono: +1-800-PEYO\nHorario: Lunes a Viernes 9AM-6PM'
            );
          }
        }
      ]
    );
  };

  const handleLogout = async () => {
    Alert.alert(
      'Cerrar Sesión',
      '¿Estás seguro de que deseas cerrar sesión?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'Cerrar Sesión', 
          style: 'destructive',
          onPress: async () => {
            await logout();
            router.replace('/(public)/get-started');
          }
        }
      ]
    );
  };

  const getRejectionIcon = (category: string) => {
    switch (category) {
      case 'document':
        return 'document-outline';
      case 'identity':
        return 'person-outline';
      case 'address':
        return 'location-outline';
      case 'financial':
        return 'card-outline';
      default:
        return 'warning-outline';
    }
  };

  const getRequirementIcon = (requirement: string) => {
    switch (requirement) {
      case 'external_account':
        return 'card-outline';
      case 'identity_verification':
        return 'person-outline';
      case 'address_verification':
        return 'location-outline';
      case 'document_verification':
        return 'document-outline';
      default:
        return 'checkmark-circle-outline';
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ThemedText style={styles.loadingText}>Cargando información...</ThemedText>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <Image source={logo} style={styles.logo} />
          <View style={styles.iconContainer}>
            <Ionicons name="information-circle" size={64} color="#EF4444" />
          </View>
          <ThemedText style={styles.title}>Verificación No Completada</ThemedText>
          <ThemedText style={styles.subtitle}>
            Tu solicitud de verificación necesita revisión adicional
          </ThemedText>
        </View>

        {/* Status Card */}
        <View style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <Ionicons name="alert-circle" size={24} color="#F59E0B" />
            <ThemedText style={styles.statusTitle}>Revisión Requerida</ThemedText>
          </View>
          <ThemedText style={styles.statusDescription}>
            Algunos datos necesitan ser verificados nuevamente. Nuestro equipo de soporte puede ayudarte con el proceso.
          </ThemedText>
        </View>

        {/* Rejection Reasons */}
        {rejectionReasons.length > 0 && (
          <View style={styles.section}>
            <ThemedText style={styles.sectionTitle}>Puntos a Revisar</ThemedText>
            <ThemedText style={styles.sectionSubtitle}>
              Estos son los aspectos que necesitan atención:
            </ThemedText>
            {rejectionReasons.map((reason) => (
              <View key={reason.id} style={styles.reasonCard}>
                <View style={styles.reasonHeader}>
                  <Ionicons 
                    name={getRejectionIcon(reason.category) as any} 
                    size={20} 
                    color="#F59E0B" 
                  />
                  <ThemedText style={styles.reasonTitle}>{reason.reason}</ThemedText>
                </View>
                <ThemedText style={styles.reasonDescription}>
                  {reason.description}
                </ThemedText>
              </View>
            ))}
          </View>
        )}

        {/* Requirements Due */}
        {requirementsDue.length > 0 && (
          <View style={styles.section}>
            <ThemedText style={styles.sectionTitle}>Próximos Pasos</ThemedText>
            <ThemedText style={styles.sectionSubtitle}>
              Estos elementos ayudarán a completar tu verificación:
            </ThemedText>
            {requirementsDue.map((requirement, index) => (
              <View key={index} style={styles.requirementCard}>
                <View style={styles.requirementHeader}>
                  <Ionicons 
                    name={getRequirementIcon(requirement) as any} 
                    size={20} 
                    color="#3B82F6" 
                  />
                  <ThemedText style={styles.requirementTitle}>
                    {requirement === 'external_account' ? 'Cuenta Bancaria Externa' : requirement}
                  </ThemedText>
                </View>
                <ThemedText style={styles.requirementDescription}>
                  {requirement === 'external_account' 
                    ? 'Agregar una cuenta bancaria ayudará a completar el proceso de verificación.'
                    : 'Este elemento es importante para el proceso de verificación.'
                  }
                </ThemedText>
              </View>
            ))}
          </View>
        )}

        {/* Action Buttons */}
        <View style={styles.actionsContainer}>
          <ThemedButton
            title="💬 Hablar con Soporte"
            onPress={handleContactSupport}
            type="primary"
            style={styles.primaryButton}
          />
          
          <ThemedButton
            title="Intentar Más Tarde"
            onPress={handleLogout}
            type="secondary"
            style={styles.secondaryButton}
          />
        </View>

        {/* Help Text */}
        <View style={styles.helpContainer}>
          <Ionicons name="shield-checkmark" size={20} color="#10B981" />
          <ThemedText style={styles.helpText}>
            Estamos aquí para ayudarte. Nuestro equipo revisará tu caso y te guiará en los próximos pasos.
          </ThemedText>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    padding: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    textAlign: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logo: {
    width: 100,
    height: 20,
    marginBottom: 24,
    resizeMode: 'contain',
  },
  iconContainer: {
    marginBottom: 24,
    padding: 20,
    backgroundColor: '#FEF2F2',
    borderRadius: 50,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 12,
    color: '#1F2937',
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    opacity: 0.7,
    lineHeight: 22,
    paddingHorizontal: 20,
  },
  statusCard: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FED7AA',
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
    marginBottom: 28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 8,
    color: '#D97706',
  },
  statusDescription: {
    fontSize: 15,
    color: '#92400E',
    lineHeight: 22,
  },
  section: {
    marginBottom: 28,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#1F2937',
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 16,
    lineHeight: 20,
  },
  reasonCard: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FED7AA',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  reasonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  reasonTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 12,
    color: '#D97706',
  },
  reasonDescription: {
    fontSize: 14,
    color: '#92400E',
    marginLeft: 32,
    lineHeight: 20,
  },
  requirementCard: {
    backgroundColor: '#EBF4FF',
    borderColor: '#BFDBFE',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  requirementHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  requirementTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 12,
    color: '#1E40AF',
  },
  requirementDescription: {
    fontSize: 14,
    color: '#1E3A8A',
    marginLeft: 32,
    lineHeight: 20,
  },
  actionsContainer: {
    marginTop: 32,
    gap: 16,
  },
  primaryButton: {
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    padding: 16,
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderColor: '#D1D5DB',
    borderWidth: 1,
    borderRadius: 12,
  },
  helpContainer: {
    marginTop: 28,
    padding: 20,
    backgroundColor: '#F0FDF4',
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderColor: '#BBF7D0',
    borderWidth: 1,
  },
  helpText: {
    fontSize: 14,
    marginLeft: 12,
    flex: 1,
    color: '#047857',
    lineHeight: 20,
  },
}); 