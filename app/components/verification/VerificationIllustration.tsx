import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

interface VerificationIllustrationProps {
  isActive?: boolean;
  size?: number;
}

export function VerificationIllustration({
  isActive = true,
  size = 200,
}: VerificationIllustrationProps) {
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const orbitsAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isActive) {
      // Main rotation animation
      Animated.loop(
        Animated.timing(rotateAnim, {
          toValue: 1,
          duration: 8000,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      ).start();

      // Center icon pulse
      Animated.loop(
        Animated.sequence([
          Animated.timing(scaleAnim, {
            toValue: 1.1,
            duration: 1500,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(scaleAnim, {
            toValue: 1,
            duration: 1500,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ).start();

      // Outer rings pulse
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.15,
            duration: 2000,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 2000,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      ).start();

      // Orbiting icons animation
      Animated.loop(
        Animated.timing(orbitsAnim, {
          toValue: 1,
          duration: 6000,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      ).start();
    }
  }, [isActive]);

  const rotate = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const orbitRotate = orbitsAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const orbitRadius = size * 0.35;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Background circles */}
      <Animated.View
        style={[
          styles.backgroundCircle,
          styles.outerCircle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            transform: [{ scale: pulseAnim }],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.backgroundCircle,
          styles.middleCircle,
          {
            width: size * 0.75,
            height: size * 0.75,
            borderRadius: (size * 0.75) / 2,
            transform: [{ scale: pulseAnim }],
          },
        ]}
      />

      {/* Center rotating gear/shield */}
      <Animated.View
        style={[
          styles.centerIcon,
          {
            transform: [{ rotate }, { scale: scaleAnim }],
          },
        ]}
      >
        <View style={styles.centerIconBackground}>
          <Ionicons name="shield-checkmark" size={size * 0.35} color="#3B82F6" />
        </View>
      </Animated.View>

      {/* Orbiting icons */}
      <Animated.View
        style={[
          styles.orbitContainer,
          {
            transform: [{ rotate: orbitRotate }],
          },
        ]}
      >
        {/* Document icon */}
        <Animated.View
          style={[
            styles.orbitIcon,
            {
              top: -orbitRadius,
              left: size / 2 - 20,
            },
          ]}
        >
          <View style={[styles.orbitIconBackground, { backgroundColor: '#DBEAFE' }]}>
            <Ionicons name="document-text" size={24} color="#3B82F6" />
          </View>
        </Animated.View>

        {/* Checkmark icon */}
        <Animated.View
          style={[
            styles.orbitIcon,
            {
              top: size / 2 - 20,
              right: -orbitRadius,
            },
          ]}
        >
          <View style={[styles.orbitIconBackground, { backgroundColor: '#D1FAE5' }]}>
            <Ionicons name="checkmark-circle" size={24} color="#10B981" />
          </View>
        </Animated.View>

        {/* Key icon */}
        <Animated.View
          style={[
            styles.orbitIcon,
            {
              bottom: -orbitRadius,
              left: size / 2 - 20,
            },
          ]}
        >
          <View style={[styles.orbitIconBackground, { backgroundColor: '#FEF3C7' }]}>
            <Ionicons name="key" size={24} color="#F59E0B" />
          </View>
        </Animated.View>

        {/* Person icon */}
        <Animated.View
          style={[
            styles.orbitIcon,
            {
              top: size / 2 - 20,
              left: -orbitRadius,
            },
          ]}
        >
          <View style={[styles.orbitIconBackground, { backgroundColor: '#E0E7FF' }]}>
            <Ionicons name="person" size={24} color="#6366F1" />
          </View>
        </Animated.View>
      </Animated.View>

      {/* Decorative dots */}
      <View style={styles.dotsContainer}>
        {[...Array(12)].map((_, i) => {
          const angle = (i * 30 * Math.PI) / 180;
          const dotRadius = size * 0.45;
          const x = Math.cos(angle) * dotRadius;
          const y = Math.sin(angle) * dotRadius;

          return (
            <Animated.View
              key={i}
              style={[
                styles.dot,
                {
                  left: size / 2 + x - 3,
                  top: size / 2 + y - 3,
                  opacity: 0.3,
                },
              ]}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  backgroundCircle: {
    position: 'absolute',
    borderWidth: 2,
    borderStyle: 'dashed',
  },
  outerCircle: {
    borderColor: 'rgba(59, 130, 246, 0.15)',
  },
  middleCircle: {
    borderColor: 'rgba(59, 130, 246, 0.25)',
  },
  centerIcon: {
    zIndex: 10,
  },
  centerIconBackground: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,
  },
  orbitContainer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  orbitIcon: {
    position: 'absolute',
    zIndex: 5,
  },
  orbitIconBackground: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 4,
  },
  dotsContainer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  dot: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#3B82F6',
  },
});
