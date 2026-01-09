import { ThemedText } from "@/app/components/ThemedText";
import { ThemedView } from "@/app/components/ThemedView";
import { useThemeStore, ThemeMode } from "@/app/store/themeStore";
import { useRouter, useFocusEffect } from "expo-router";
import React, { useState, useCallback } from "react";
import { ScrollView, StyleSheet, TouchableOpacity, View, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useThemeColor } from "@/app/hooks/useThemeColor";

interface ThemeButtonProps {
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  isSelected: boolean;
  onPress: () => void;
}

const ThemeButton: React.FC<ThemeButtonProps> = ({
  title,
  icon,
  isSelected,
  onPress,
}) => {
  const cardBackgroundColor = useThemeColor({}, "card");
  const tintColor = useThemeColor({}, "tint");
  const borderColor = useThemeColor({}, "border");
  const textColor = useThemeColor({}, "text");

  return (
    <View style={styles.themeButtonContainer}>
      <TouchableOpacity
        style={[
          styles.themeButton,
          { 
            backgroundColor: cardBackgroundColor,
            borderColor: isSelected ? tintColor : borderColor,
            borderWidth: isSelected ? 2 : 1,
          }
        ]}
        onPress={onPress}
        activeOpacity={0.7}
      >
        <View style={[
          styles.themeButtonIcon, 
          { backgroundColor: isSelected ? tintColor + '20' : tintColor + '10' }
        ]}>
          <Ionicons 
            name={icon} 
            size={24} 
            color={isSelected ? tintColor : textColor} 
          />
        </View>
        <ThemedText style={[
          styles.themeButtonTitle,
          { color: isSelected ? tintColor : textColor }
        ]}>
          {title}
        </ThemedText>
        {isSelected && (
          <View style={styles.checkmark}>
            <Ionicons name="checkmark-circle" size={20} color={tintColor} />
          </View>
        )}
      </TouchableOpacity>
    </View>
  );
};

export default function PreferencesScreen() {
  const router = useRouter();
  const { theme, setTheme } = useThemeStore();
  const scrollRef = React.useRef<ScrollView>(null);

  // Theme colors
  const backgroundColor = useThemeColor({}, "background");
  const iconColor = useThemeColor({}, "icon");
  const borderColor = useThemeColor({}, "border");

  // Scroll to top when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      // Scroll to top when screen comes into focus
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }, [])
  );

  const handleThemeChange = (newTheme: ThemeMode) => {
    setTheme(newTheme);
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
          <ThemedText style={styles.headerTitle}>Preferencias</ThemedText>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Theme Selection Section */}
          <View style={styles.section}>
            <View style={styles.themeOptions}>
              <ThemeButton
                title="Claro"
                icon="sunny-outline"
                isSelected={theme === 'light'}
                onPress={() => handleThemeChange('light')}
              />
              
              <ThemeButton
                title="Oscuro"
                icon="moon-outline"
                isSelected={theme === 'dark'}
                onPress={() => handleThemeChange('dark')}
              />
              
              <ThemeButton
                title="Automático"
                icon="phone-portrait-outline"
                isSelected={theme === 'auto'}
                onPress={() => handleThemeChange('auto')}
              />
            </View>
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
  section: {
    marginBottom: 32,
    paddingHorizontal: 20,
  },
  themeOptions: {
    gap: 12,
  },
  themeButtonContainer: {
    width: "100%",
  },
  themeButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderRadius: 12,
    borderWidth: 1,
  },
  themeButtonIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  themeButtonTitle: {
    fontSize: 16,
    fontWeight: "600",
    flex: 1,
  },
  checkmark: {
    marginLeft: 12,
  },
  bottomSpacer: {
    height: 40,
  },
});