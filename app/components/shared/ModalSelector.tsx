import { ThemedText } from "@/app/components/ThemedText";
import { useThemeColor } from "@/app/hooks/useThemeColor";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  Dimensions,
  Modal,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";

interface Option {
  value: string;
  label: string;
}

interface ModalSelectorProps {
  label: string;
  value?: string;
  options: Option[];
  onSelect: (value: string) => void;
  placeholder?: string;
}

const { height: screenHeight } = Dimensions.get("window");

export function ModalSelector({
  label,
  value,
  options,
  onSelect,
  placeholder = "Seleccionar",
}: ModalSelectorProps) {
  const [showModal, setShowModal] = useState(false);
  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const cardColor = useThemeColor({}, "card");
  const borderColor = useThemeColor({}, "border");
  const backgroundColor = useThemeColor({}, "background");

  const selectedOption = options.find(option => option.value === value);
  const displayText = selectedOption?.label || placeholder;

  const handleSelect = (optionValue: string) => {
    onSelect(optionValue);
    setShowModal(false);
  };

  return (
    <>
      <View style={styles.inputContainer}>
        <ThemedText style={styles.inputLabel}>{label}</ThemedText>
        <TouchableOpacity
          style={[
            styles.dropdownInput,
            { backgroundColor: cardColor, borderColor },
          ]}
          onPress={() => setShowModal(true)}
        >
          <ThemedText
            style={[
              styles.dropdownText,
              { color: selectedOption ? textColor : subtextColor },
            ]}
          >
            {displayText}
          </ThemedText>
          <Ionicons name="chevron-down" size={20} color={subtextColor} />
        </TouchableOpacity>
      </View>

      <Modal
        visible={showModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContent,
              { backgroundColor: backgroundColor },
            ]}
          >
            <View style={styles.modalHeader}>
              <ThemedText style={styles.modalTitle}>{label}</ThemedText>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowModal(false)}
              >
                <Ionicons name="close" size={24} color={subtextColor} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.optionsScrollView}>
              {options.map((option) => (
                <TouchableOpacity
                  key={option.value}
                  style={[
                    styles.optionCard,
                    {
                      backgroundColor: cardColor,
                      borderColor,
                    },
                    value === option.value && styles.selectedOption,
                  ]}
                  onPress={() => handleSelect(option.value)}
                  activeOpacity={0.8}
                >
                  <View style={styles.optionContent}>
                    <ThemedText style={styles.optionText}>
                      {option.label}
                    </ThemedText>
                    {value === option.value && (
                      <Ionicons name="checkmark" size={20} color="#4A90E2" />
                    )}
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  inputContainer: {
    gap: 8,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: "600",
  },
  dropdownInput: {
    height: 50,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dropdownText: {
    fontSize: 16,
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingTop: 20,
    paddingBottom: 40,
    minHeight: screenHeight * 0.4,
    maxHeight: screenHeight * 0.8,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#E1E8EA",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    flex: 1,
    textAlign: "center",
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  optionsScrollView: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  optionCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  selectedOption: {
    borderColor: "#4A90E2",
    backgroundColor: "#4A90E2" + "10",
  },
  optionContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  optionText: {
    fontSize: 16,
    fontWeight: "500",
    flex: 1,
  },
});