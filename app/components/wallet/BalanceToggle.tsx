import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useRef } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import Animated, {
  Extrapolate,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useThemeColor } from "../../hooks/useThemeColor";
import { ThemedText } from "../ThemedText";

interface BalanceToggleProps {
  showTotalBalance: boolean;
  onToggle: (value: boolean) => void;
  walletCount?: number;
  onWalletSelectorPress?: () => void;
  showWalletSelector?: boolean;
}

export const BalanceToggle: React.FC<BalanceToggleProps> = ({
  showTotalBalance,
  onToggle,
  walletCount = 1,
  onWalletSelectorPress,
  showWalletSelector = false,
}) => {
  const textColor = useThemeColor({}, "text");
  const subtextColor = useThemeColor({}, "textSecondary");
  const borderColor = useThemeColor({}, "border");
  const tintColor = useThemeColor({}, "tint");
  const cardColor = useThemeColor({}, "card");
  const backgroundColor = useThemeColor({}, "background");

  const containerRef = useRef<View>(null);

  // Animation values
  const slidePosition = useSharedValue(showTotalBalance ? 0 : 1);
  const containerWidth = useSharedValue(0);
  const totalScale = useSharedValue(showTotalBalance ? 1.02 : 1);
  const individualScale = useSharedValue(showTotalBalance ? 1 : 1.02);
  const totalOpacity = useSharedValue(showTotalBalance ? 1 : 0.7);
  const individualOpacity = useSharedValue(showTotalBalance ? 0.7 : 1);

  // Update animations when showTotalBalance changes
  useEffect(() => {
    slidePosition.value = withSpring(showTotalBalance ? 0 : 1, {
      damping: 15,
      stiffness: 120,
      mass: 0.8,
    });

    totalScale.value = withSpring(showTotalBalance ? 1.02 : 1, {
      damping: 12,
      stiffness: 100,
    });

    individualScale.value = withSpring(showTotalBalance ? 1 : 1.02, {
      damping: 12,
      stiffness: 100,
    });

    totalOpacity.value = withTiming(showTotalBalance ? 1 : 0.7, {
      duration: 200,
    });

    individualOpacity.value = withTiming(showTotalBalance ? 0.7 : 1, {
      duration: 200,
    });
  }, [showTotalBalance]);

  // Animated styles for the sliding background
  const animatedSliderStyle = useAnimatedStyle(() => {
    // Calculate translateX in absolute pixels based on container width
    // The sliding background is 50% width, so it needs to move 50% to reach the right button
    const translateX = interpolate(
      slidePosition.value,
      [0, 1],
      [0, (containerWidth.value - 8) / 2], // Move half the inner container width (minus padding)
      Extrapolate.CLAMP
    );

    return {
      transform: [{ translateX }],
    };
  });

  // Animated styles for total button
  const animatedTotalStyle = useAnimatedStyle(() => ({
    transform: [{ scale: totalScale.value }],
    opacity: totalOpacity.value,
  }));

  // Animated styles for individual button
  const animatedIndividualStyle = useAnimatedStyle(() => ({
    transform: [{ scale: individualScale.value }],
    opacity: individualOpacity.value,
  }));

  const handleTotalPress = () => {
    if (!showTotalBalance) {
      onToggle(true);
    }
  };

  const handleIndividualPress = () => {
    if (showTotalBalance) {
      onToggle(false);
    }
  };

  return (
    <View
      ref={containerRef}
      style={[styles.toggleContainer, { backgroundColor: backgroundColor }]}
      onLayout={(event) => {
        const { width } = event.nativeEvent.layout;
        containerWidth.value = width;
      }}
    >
      {/* Animated sliding background */}
      <Animated.View style={[styles.slidingBackground, animatedSliderStyle]}>
        <LinearGradient
          colors={[tintColor, `${tintColor}dd`]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradientBackground}
        />
      </Animated.View>

      {/* Total Balance Button */}
      <TouchableOpacity
        style={styles.toggleButton}
        onPress={handleTotalPress}
        activeOpacity={0.8}
      >
        <Animated.View style={[styles.buttonContent, animatedTotalStyle]}>
          <View
            style={[
              styles.iconContainer,
              showTotalBalance && styles.activeIconContainer,
            ]}
          >
            <Ionicons
              name="wallet"
              size={18}
              color={showTotalBalance ? "white" : subtextColor}
            />
          </View>
          <View style={styles.labelContainer}>
            <ThemedText
              style={[
                styles.toggleText,
                { color: showTotalBalance ? "white" : subtextColor },
                showTotalBalance && styles.activeToggleText,
              ]}
            >
              Total
            </ThemedText>
            <ThemedText
              style={[
                styles.toggleSubtext,
                { color: showTotalBalance ? "rgba(255,255,255,0.8)" : subtextColor },
              ]}
            >
              Todas las billeteras
            </ThemedText>
          </View>
        </Animated.View>
      </TouchableOpacity>

      {/* Individual Balance Button */}
      <TouchableOpacity
        style={styles.toggleButton}
        onPress={handleIndividualPress}
        activeOpacity={0.8}
      >
        <Animated.View style={[styles.buttonContent, animatedIndividualStyle]}>
          <View
            style={[
              styles.iconContainer,
              !showTotalBalance && styles.activeIconContainer,
            ]}
          >
            <Ionicons
              name="card"
              size={18}
              color={!showTotalBalance ? "white" : subtextColor}
            />
          </View>
          <View style={styles.labelContainer}>
            <ThemedText
              style={[
                styles.toggleText,
                { color: !showTotalBalance ? "white" : subtextColor },
                !showTotalBalance && styles.activeToggleText,
              ]}
            >
              Individual
            </ThemedText>
            <ThemedText
              style={[
                styles.toggleSubtext,
                { color: !showTotalBalance ? "rgba(255,255,255,0.8)" : subtextColor },
              ]}
            >
              Una billetera
            </ThemedText>
          </View>
        </Animated.View>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 8,
    borderRadius: 24,
    padding: 24,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  toggleContainer: {
    marginTop: 10,
    width: "90%",
    alignSelf: "center",
    position: "relative",
    flexDirection: "row",
    borderRadius: 16,
    padding: 4,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  slidingBackground: {
    position: "absolute",
    top: 4,
    left: 4,
    width: "50%", // Half of container width
    height: 60, // Fixed height to match the button content
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  gradientBackground: {
    flex: 1,
    borderRadius: 12,
  },
  toggleButton: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    zIndex: 1,
  },
  buttonContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  iconContainer: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: "transparent",
  },
  activeIconContainer: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
  },
  labelContainer: {
    alignItems: "center",
    justifyContent: "center",
  },
  toggleText: {
    fontSize: 15,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  toggleSubtext: {
    fontSize: 10,
    fontWeight: "500",
    marginTop: 2,
    textAlign: "center",
    opacity: 0.9,
  },
  activeToggleText: {
    fontWeight: "700",
  },
  descriptionContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 16,
  },
  descriptionTextContainer: {
    flex: 1,
  },
  description: {
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 20,
  },
  walletSelectorButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  walletSelectorText: {
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  benefitsContainer: {
    marginTop: 10,
  },
  benefitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  benefitText: {
    fontSize: 13,
    fontWeight: "500",
    flex: 1,
    lineHeight: 18,
  },
});