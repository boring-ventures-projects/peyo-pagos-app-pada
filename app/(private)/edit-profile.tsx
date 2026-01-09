import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Formik } from 'formik';
import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import * as Yup from 'yup';

import { FormField } from '@/app/components/FormField';
import { ThemedButton } from '@/app/components/ThemedButton';
import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { authService } from '@/app/services/authService';
import { useAuthStore } from '@/app/store/authStore';

// Validation schema
const ProfileSchema = Yup.object().shape({
  firstName: Yup.string()
    .required('El nombre es obligatorio'),
  lastName: Yup.string()
    .required('El apellido es obligatorio'),
});

export default function EditProfileScreen() {
  const router = useRouter();
  const { user, profile } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);
  const iconColor = useThemeColor({}, 'icon');

  // Redirect if user or profile is not available
  useEffect(() => {
    if (!user || !profile) {
      router.replace('/(private)/profile');
    }
  }, [user, profile, router]);

  const handleSaveProfile = async (values: { firstName: string; lastName: string }) => {
    if (!user) return;

    setIsLoading(true);
    try {
      // Update profile in database
      const { error } = await authService.updateProfile(user.id, {
        first_name: values.firstName,
        last_name: values.lastName,
      });

      if (error) {
        throw new Error(error.message);
      }

      // Update profile in store
      useAuthStore.getState().updateProfile({
        first_name: values.firstName,
        last_name: values.lastName,
        email: profile?.email || user.email || '',
      });

      Alert.alert('Éxito', 'Perfil actualizado correctamente');
      router.push('/(private)/profile/personal-data');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Error al actualizar el perfil';
      Alert.alert('Error', errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  // If profile is not loaded yet, show loading state
  if (!profile) {
    return (
      <ThemedView style={styles.container}>
        <ThemedText>Cargando...</ThemedText>
      </ThemedView>
    );
  }

  const initialValues = {
    firstName: profile.first_name,
    lastName: profile.last_name,
  };

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Formik
          initialValues={initialValues}
          validationSchema={ProfileSchema}
          onSubmit={handleSaveProfile}
        >
          {(formikProps) => {
            const hasChanges =
              JSON.stringify(initialValues) !== JSON.stringify(formikProps.values);

            return (
              <View style={styles.formContainer}>
                <FormField
                  label="Nombre"
                  formikKey="firstName"
                  formikProps={formikProps}
                  placeholder="Ingresa tu nombre"
                  leftIcon={<Ionicons name="person-outline" size={20} color={iconColor} />}
                  editable={!isLoading}
                />
                
                <FormField
                  label="Apellido"
                  formikKey="lastName"
                  formikProps={formikProps}
                  placeholder="Ingresa tu apellido"
                  leftIcon={<Ionicons name="people-outline" size={20} color={iconColor} />}
                  editable={!isLoading}
                />
                
                <View style={styles.buttonsContainer}>
                  <ThemedButton
                    title="Cancelar"
                    onPress={() => router.push('/(private)/profile/personal-data')}
                    type="outline"
                    style={styles.button}
                    disabled={isLoading}
                  />
                  
                  <ThemedButton
                    title="Guardar Cambios"
                    onPress={() => formikProps.handleSubmit()}
                    type="primary"
                    style={styles.button}
                    loading={isLoading}
                    disabled={isLoading || !hasChanges || !formikProps.isValid}
                  />
                </View>
              </View>
            );
          }}
        </Formik>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  formContainer: {
    width: '100%',
  },
  buttonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 30,
  },
  button: {
    flex: 1,
    marginHorizontal: 8,
  },
}); 