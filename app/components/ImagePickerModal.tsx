import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Alert, Modal, StyleSheet, TouchableOpacity, View } from 'react-native';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';

import { useThemeColor } from '@/app/hooks/useThemeColor';
import { ThemedText } from './ThemedText';
import { ThemedView } from './ThemedView';

export type ImageFile = {
  uri: string;
  name: string;
  type: string;
};

type ImagePickerModalProps = {
  visible: boolean;
  onClose: () => void;
  onImageSelected: (image: ImageFile) => void;
};

export const ImagePickerModal: React.FC<ImagePickerModalProps> = ({
  visible,
  onClose,
  onImageSelected,
}) => {
  const iconColor = useThemeColor({}, 'icon');

  const handleTakePhoto = async () => {
    launchCamera(
      {
        mediaType: 'photo',
        quality: 0.5,
        includeBase64: false,
        saveToPhotos: false,
      },
      (response) => {
        if (response.didCancel) {
          return;
        }

        if (response.errorCode) {
          if (response.errorCode === 'camera_unavailable') {
            Alert.alert('Error', 'La cámara no está disponible en este dispositivo.');
          } else if (response.errorCode === 'permission') {
            Alert.alert('Permiso requerido', 'Se necesita acceso a la cámara para tomar fotos.');
          } else {
            Alert.alert('Error', 'No se pudo tomar la foto. Por favor intenta de nuevo.');
          }
          return;
        }

        if (response.assets && response.assets.length > 0) {
          const asset = response.assets[0];
          const uri = asset.uri || '';
          const name = asset.fileName || uri.split('/').pop() || 'photo.jpg';
          const type = asset.type || 'image/jpeg';

          onImageSelected({ uri, name, type });
          onClose();
        }
      }
    );
  };

  const handleChooseFromGallery = async () => {
    // Use Android Photo Picker (no permissions required on Android 13+)
    // On iOS, uses the native photo picker
    launchImageLibrary(
      {
        mediaType: 'photo',
        quality: 0.5,
        includeBase64: false,
        selectionLimit: 1,
      },
      (response) => {
        if (response.didCancel) {
          return;
        }

        if (response.errorCode) {
          if (response.errorCode === 'permission') {
            Alert.alert(
              'Permiso requerido',
              'Se necesita acceso a la galería para seleccionar imágenes.'
            );
          } else {
            Alert.alert('Error', 'No se pudo seleccionar la imagen. Por favor intenta de nuevo.');
          }
          return;
        }

        if (response.assets && response.assets.length > 0) {
          const asset = response.assets[0];
          const uri = asset.uri || '';
          const name = asset.fileName || uri.split('/').pop() || 'photo.jpg';
          const type = asset.type || 'image/jpeg';

          onImageSelected({ uri, name, type });
          onClose();
        }
      }
    );
  };

  return (
    <Modal
      animationType="slide"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.centeredView}>
        <ThemedView style={styles.modalView}>
          <ThemedText type="subtitle" style={styles.modalTitle}>
            Seleccionar imagen
          </ThemedText>

          <TouchableOpacity
            style={styles.option}
            onPress={handleTakePhoto}
          >
            <Ionicons name="camera-outline" size={24} color={iconColor} />
            <ThemedText style={styles.optionText}>Tomar Foto</ThemedText>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.option}
            onPress={handleChooseFromGallery}
          >
            <Ionicons name="images-outline" size={24} color={iconColor} />
            <ThemedText style={styles.optionText}>Seleccionar de Galería</ThemedText>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.option, styles.cancelOption]}
            onPress={onClose}
          >
            <Ionicons name="close-outline" size={24} color={iconColor} />
            <ThemedText style={styles.optionText}>Cancelar</ThemedText>
          </TouchableOpacity>
        </ThemedView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  centeredView: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalView: {
    width: '100%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  modalTitle: {
    marginBottom: 15,
    textAlign: 'center',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    padding: 15,
    borderRadius: 10,
    marginVertical: 5,
  },
  optionText: {
    marginLeft: 10,
    fontSize: 16,
  },
  cancelOption: {
    marginTop: 10,
  },
});

export default ImagePickerModal;
