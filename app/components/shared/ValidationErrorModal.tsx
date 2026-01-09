import { ThemedText } from "@/app/components/ThemedText";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  Modal,
  StyleSheet,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
  ScrollView,
} from "react-native";

interface ValidationError {
  icon: keyof typeof Ionicons.glyphMap;
  message: string;
}

interface ValidationErrorModalProps {
  visible: boolean;
  title: string;
  errors: ValidationError[];
  onClose: () => void;
  buttonText?: string;
}

export function ValidationErrorModal({
  visible,
  title,
  errors,
  onClose,
  buttonText = "Entendido",
}: ValidationErrorModalProps) {
  const cardColor = useThemeColor({}, "card");
  const textColor = useThemeColor({}, "text");
  const borderColor = useThemeColor({}, "border");
  const dangerColor = "#ef4444";

  return (
    <Modal
      animationType="slide"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <View style={[styles.container, { backgroundColor: cardColor }]}>
              {/* Close button */}
              <TouchableOpacity
                style={styles.closeButton}
                onPress={onClose}
              >
                <Ionicons name="close-circle" size={28} color={textColor} />
              </TouchableOpacity>

              <View style={styles.content}>
                {/* Warning icon */}
                <View
                  style={[
                    styles.iconContainer,
                    { backgroundColor: dangerColor + "15" },
                  ]}
                >
                  <Ionicons
                    name="alert-circle"
                    size={48}
                    color={dangerColor}
                  />
                </View>

                {/* Title */}
                <ThemedText style={styles.title}>{title}</ThemedText>

                {/* Error list */}
                <ScrollView
                  style={styles.errorList}
                  contentContainerStyle={styles.errorListContent}
                  showsVerticalScrollIndicator={false}
                >
                  {errors.map((error, index) => (
                    <View
                      key={index}
                      style={[
                        styles.errorItem,
                        {
                          backgroundColor: dangerColor + "08",
                          borderColor: dangerColor + "20",
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.errorIconContainer,
                          { backgroundColor: dangerColor + "15" },
                        ]}
                      >
                        <Ionicons
                          name={error.icon}
                          size={20}
                          color={dangerColor}
                        />
                      </View>
                      <ThemedText style={styles.errorMessage}>
                        {error.message}
                      </ThemedText>
                    </View>
                  ))}
                </ScrollView>

                {/* Action button */}
                <TouchableOpacity
                  style={[styles.button, { backgroundColor: dangerColor }]}
                  onPress={onClose}
                  activeOpacity={0.8}
                >
                  <ThemedText style={styles.buttonText}>
                    {buttonText}
                  </ThemedText>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0, 0, 0, 0.6)",
  },
  container: {
    padding: 24,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "80%",
  },
  closeButton: {
    position: "absolute",
    top: 16,
    right: 16,
    zIndex: 1,
  },
  content: {
    width: "100%",
    alignItems: "center",
    paddingTop: 20,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 24,
    textAlign: "center",
  },
  errorList: {
    width: "100%",
    maxHeight: 300,
  },
  errorListContent: {
    gap: 12,
  },
  errorItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    gap: 12,
  },
  errorIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  errorMessage: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  button: {
    width: "100%",
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 24,
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
});
