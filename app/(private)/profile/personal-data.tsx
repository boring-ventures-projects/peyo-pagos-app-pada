import { ProfileInfoRow } from "@/app/components/ProfileInfoRow";
import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { ThemedButton } from "@/app/components/ThemedButton";
import { UserAvatar } from "@/app/components/UserAvatar";
import { useAuthStore } from "@/app/store/authStore";
import { useRouter, useFocusEffect } from "expo-router";
import React, { useState, useCallback } from "react";
import { ScrollView, StyleSheet, TouchableOpacity, View, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { supabase } from "@/app/services/supabaseClient";

export default function PersonalDataScreen() {
  const router = useRouter();
  const { user, profile } = useAuthStore();
  const scrollRef = React.useRef<ScrollView>(null);
  const [kycProfile, setKycProfile] = useState<any>(null);
  const [address, setAddress] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Theme colors
  const backgroundColor = useThemeColor({}, "background");
  const cardBackgroundColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");
  const iconColor = useThemeColor({}, "icon");

  // Load KYC profile and address data
  const loadUserData = useCallback(async () => {
    if (!user?.id) return;

    setLoading(true);
    try {
      // Fetch KYC profile
      const { data: kycData } = await supabase
        .from('kyc_profiles')
        .select('*')
        .eq('profile_id', user.id)
        .single();

      if (kycData) {
        setKycProfile(kycData);

        // Fetch address if kyc profile exists
        const { data: addressData } = await supabase
          .from('addresses')
          .select('*')
          .eq('kyc_profile_id', kycData.id)
          .single();

        if (addressData) {
          setAddress(addressData);
        }
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  // Scroll to top and load data when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: false });
      loadUserData();
    }, [loadUserData])
  );

  const getDisplayName = () => {
    const firstName = profile?.first_name || "";
    const lastName = profile?.last_name || "";
    const fullName = `${firstName} ${lastName}`.trim();
    return fullName || "Usuario";
  };

  const getUserEmail = () => {
    return user?.email || "No especificado";
  };

  const getCountryName = (code: string | null | undefined) => {
    if (!code) return "No especificado";

    const countries: { [key: string]: string } = {
      'BO': 'Bolivia',
      'AR': 'Argentina',
      'BR': 'Brasil',
      'CL': 'Chile',
      'CO': 'Colombia',
      'EC': 'Ecuador',
      'PE': 'Perú',
      'PY': 'Paraguay',
      'UY': 'Uruguay',
      'VE': 'Venezuela',
      'MX': 'México',
      'US': 'Estados Unidos',
      // Agregar más países según sea necesario
    };

    return countries[code.toUpperCase()] || code;
  };

  return (
    <ThemedView style={[styles.container, { backgroundColor }]}>
      <SafeAreaView style={styles.safeArea}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: borderColor }]}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.push({ pathname: '/(private)/profile', params: { noAnimation: 'true' } })}
          >
            <Ionicons name="arrow-back" size={24} color={iconColor} />
          </TouchableOpacity>
          <ThemedText style={styles.headerTitle}>Datos Personales</ThemedText>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* User Avatar Section */}
          <View style={styles.avatarSection}>
            <UserAvatar imageUrl={profile?.avatar_url} size={100} />
            <ThemedText style={styles.displayName}>
              {getDisplayName()}
            </ThemedText>
          </View>

          {/* Personal Information */}
          <View style={styles.section}>
            <ThemedText style={styles.sectionTitle}>Información Personal</ThemedText>
            <View style={[styles.infoCard, { backgroundColor: cardBackgroundColor, borderColor }]}>
              <ProfileInfoRow
                label="Nombre"
                value={profile?.first_name || "No especificado"}
                icon="person-outline"
              />
              <View style={[styles.divider, { backgroundColor: borderColor }]} />
              <ProfileInfoRow
                label="Apellido"
                value={profile?.last_name || "No especificado"}
                icon="people-outline"
              />
              <View style={[styles.divider, { backgroundColor: borderColor }]} />
              <ProfileInfoRow
                label="Email"
                value={getUserEmail()}
                icon="mail-outline"
              />
            </View>
          </View>

          {/* Contact Information */}
          <View style={styles.section}>
            <ThemedText style={styles.sectionTitle}>Información de Contacto</ThemedText>
            <View style={[styles.infoCard, { backgroundColor: cardBackgroundColor, borderColor }]}>
              <ProfileInfoRow
                label="Teléfono"
                value={kycProfile?.phone || "No especificado"}
                icon="call-outline"
              />
              <View style={[styles.divider, { backgroundColor: borderColor }]} />
              <ProfileInfoRow
                label="Dirección"
                value={address ? `${address.street_line_1}${address.street_line_2 ? ', ' + address.street_line_2 : ''}` : "No especificado"}
                icon="location-outline"
              />
              <View style={[styles.divider, { backgroundColor: borderColor }]} />
              <ProfileInfoRow
                label="Ciudad"
                value={address?.city || "No especificado"}
                icon="location-outline"
              />
              <View style={[styles.divider, { backgroundColor: borderColor }]} />
              <ProfileInfoRow
                label="País"
                value={getCountryName(address?.country)}
                icon="flag-outline"
              />
            </View>
          </View>

          {/* Edit Buttons */}
          <View style={styles.editButtonsContainer}>
            <ThemedButton
              title="Editar Información Personal"
              type="primary"
              onPress={() => router.push("/(private)/edit-profile")}
              style={styles.editButton}
            />

            <ThemedButton
              title="Editar Información de Contacto"
              type="outline"
              onPress={() => router.push("/(private)/profile/edit-contact-info")}
              style={styles.editButton}
            />
          </View>

          <View style={styles.bottomSpacer} />
        </ScrollView>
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
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 0.5,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: -8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
  },
  headerSpacer: {
    width: 32,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 20,
  },
  avatarSection: {
    alignItems: "center",
    marginBottom: 32,
    paddingHorizontal: 20,
  },
  displayName: {
    fontSize: 24,
    fontWeight: "700",
    marginTop: 16,
    marginBottom: 20,
    textAlign: "center",
  },
  section: {
    marginBottom: 32,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  infoCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  divider: {
    height: 1,
    marginHorizontal: 16,
    opacity: 0.3,
  },
  editButtonsContainer: {
    paddingHorizontal: 20,
    marginBottom: 20,
    gap: 12,
  },
  editButton: {
    width: "100%",
  },
  bottomSpacer: {
    height: 40,
  },
});