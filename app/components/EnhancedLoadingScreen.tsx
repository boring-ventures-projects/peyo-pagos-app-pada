import { ThemedText } from '@/app/components/ThemedText';
import { ThemedView } from '@/app/components/ThemedView';
import { Strings } from '@/app/constants/Strings';
import { useThemedAsset } from '@/app/hooks/useThemedAsset';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, StyleSheet, View, Dimensions } from 'react-native';

// Placeholder para los logos hasta que el usuario los coloque
const logoLight = require('@/assets/images/icon-light.png');
const logoDark = require('@/assets/images/icon-dark.png');

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

interface EnhancedLoadingScreenProps {
  loadingText?: string;
  showProgress?: boolean;
  progress?: number; // 0-100
  progressText?: string;
}

// Floating particle component
const FloatingParticle: React.FC<{ color: string; delay: number; size: number }> = ({ 
  color, delay, size 
}) => {
  const translateX = useRef(new Animated.Value(Math.random() * screenWidth)).current;
  const translateY = useRef(new Animated.Value(Math.random() * screenHeight)).current;
  const opacity = useRef(new Animated.Value(0.3)).current;
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const createFloatingAnimation = () => {
      const duration = 5000 + Math.random() * 3000; // 5-8 seconds
      
      return Animated.loop(
        Animated.parallel([
          // Floating movement
          Animated.sequence([
            Animated.timing(translateX, {
              toValue: Math.random() * screenWidth,
              duration: duration,
              useNativeDriver: true,
            }),
            Animated.timing(translateX, {
              toValue: Math.random() * screenWidth,
              duration: duration,
              useNativeDriver: true,
            }),
          ]),
          Animated.sequence([
            Animated.timing(translateY, {
              toValue: Math.random() * screenHeight,
              duration: duration,
              useNativeDriver: true,
            }),
            Animated.timing(translateY, {
              toValue: Math.random() * screenHeight,
              duration: duration,
              useNativeDriver: true,
            }),
          ]),
          // Opacity pulsing
          Animated.sequence([
            Animated.timing(opacity, {
              toValue: 0.1,
              duration: duration / 2,
              useNativeDriver: true,
            }),
            Animated.timing(opacity, {
              toValue: 0.3,
              duration: duration / 2,
              useNativeDriver: true,
            }),
          ]),
          // Gentle scale breathing
          Animated.sequence([
            Animated.timing(scale, {
              toValue: 1.2,
              duration: duration / 2,
              useNativeDriver: true,
            }),
            Animated.timing(scale, {
              toValue: 1,
              duration: duration / 2,
              useNativeDriver: true,
            }),
          ]),
        ])
      );
    };

    // Start with delay
    const timeoutId = setTimeout(() => {
      createFloatingAnimation().start();
    }, delay);

    return () => clearTimeout(timeoutId);
  }, [translateX, translateY, opacity, scale, delay]);

  return (
    <Animated.View
      style={[
        styles.particle,
        {
          width: size,
          height: size,
          backgroundColor: color,
          transform: [
            { translateX },
            { translateY },
            { scale },
          ],
          opacity,
        },
      ]}
    />
  );
};

// Floating contextual icon component
const FloatingIcon: React.FC<{ 
  name: string; 
  visible: boolean; 
  position: { x: number; y: number };
  color: string;
}> = ({ name, visible, position, color }) => {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(20)).current;
  const scale = useRef(new Animated.Value(0.5)).current;
  const rotate = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      // Entry animation
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 0.7,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.spring(translateY, {
          toValue: 0,
          tension: 100,
          friction: 8,
          useNativeDriver: true,
        }),
        Animated.spring(scale, {
          toValue: 1,
          tension: 100,
          friction: 8,
          useNativeDriver: true,
        }),
      ]).start();

      // Continuous floating animation
      const floatingAnimation = Animated.loop(
        Animated.sequence([
          Animated.timing(translateY, {
            toValue: -10,
            duration: 2000,
            useNativeDriver: true,
          }),
          Animated.timing(translateY, {
            toValue: 10,
            duration: 2000,
            useNativeDriver: true,
          }),
        ])
      );

      // Subtle rotation
      const rotationAnimation = Animated.loop(
        Animated.sequence([
          Animated.timing(rotate, {
            toValue: 1,
            duration: 3000,
            useNativeDriver: true,
          }),
          Animated.timing(rotate, {
            toValue: 0,
            duration: 3000,
            useNativeDriver: true,
          }),
        ])
      );

      floatingAnimation.start();
      rotationAnimation.start();
    } else {
      // Exit animation
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 0.5,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, opacity, translateY, scale, rotate]);

  const rotateInterpolate = rotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '6deg'],
  });

  return (
    <Animated.View
      style={[
        styles.floatingIcon,
        {
          left: position.x,
          top: position.y,
          opacity,
          transform: [
            { translateY },
            { scale },
            { rotate: rotateInterpolate },
          ],
        },
      ]}
    >
      <Ionicons name={name as any} size={24} color={color} />
    </Animated.View>
  );
};

export const EnhancedLoadingScreen: React.FC<EnhancedLoadingScreenProps> = ({
  loadingText = Strings.common.loading,
  showProgress = false,
  progress = 0,
  progressText
}) => {
  const logo = useThemedAsset(logoLight, logoDark);
  
  // Logo animations
  const logoScale = useRef(new Animated.Value(1)).current;
  const logoRotate = useRef(new Animated.Value(0)).current;
  const logoGlow = useRef(new Animated.Value(0)).current;
  
  // Progress animations
  const progressAnim = useRef(new Animated.Value(0)).current;
  const progressGlow = useRef(new Animated.Value(0)).current;
  
  // Text animations
  const textOpacity = useRef(new Animated.Value(1)).current;
  const textScale = useRef(new Animated.Value(1)).current;
  
  // Typing effect state
  const [displayText, setDisplayText] = useState('');
  const [showCursor, setShowCursor] = useState(true);
  const previousProgressText = useRef('');
  
  const tintColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({}, 'border');
  const subtextColor = useThemeColor({}, 'textSecondary');
  const backgroundColor = useThemeColor({}, 'background');

  // Generate particles
  const particles = Array.from({ length: 10 }, (_, i) => ({
    key: i,
    color: tintColor + '20',
    delay: i * 200,
    size: 4 + Math.random() * 8,
  }));

  // Contextual icons based on progress
  const getContextualIcons = (currentProgress: number) => {
    const icons = [
      { name: 'shield-checkmark', threshold: 10, position: { x: screenWidth * 0.15, y: screenHeight * 0.3 } },
      { name: 'server', threshold: 25, position: { x: screenWidth * 0.8, y: screenHeight * 0.25 } },
      { name: 'card', threshold: 40, position: { x: screenWidth * 0.2, y: screenHeight * 0.7 } },
      { name: 'sync', threshold: 60, position: { x: screenWidth * 0.75, y: screenHeight * 0.65 } },
      { name: 'checkmark-circle', threshold: 80, position: { x: screenWidth * 0.5, y: screenHeight * 0.2 } },
    ];

    return icons.map(icon => ({
      ...icon,
      visible: currentProgress >= icon.threshold,
    }));
  };

  // Logo breathing and rotation animation
  useEffect(() => {
    const breathingAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(logoScale, {
          toValue: 1.05,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(logoScale, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        }),
      ])
    );

    const rotationAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(logoRotate, {
          toValue: 1,
          duration: 8000,
          useNativeDriver: true,
        }),
        Animated.timing(logoRotate, {
          toValue: 0,
          duration: 8000,
          useNativeDriver: true,
        }),
      ])
    );

    const glowAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(logoGlow, {
          toValue: 1,
          duration: 3000,
          useNativeDriver: true,
        }),
        Animated.timing(logoGlow, {
          toValue: 0,
          duration: 3000,
          useNativeDriver: true,
        }),
      ])
    );

    breathingAnimation.start();
    rotationAnimation.start();
    glowAnimation.start();

    return () => {
      breathingAnimation.stop();
      rotationAnimation.stop();
      glowAnimation.stop();
    };
  }, [logoScale, logoRotate, logoGlow]);

  // Progress animation with glow
  useEffect(() => {
    if (showProgress) {
      // Animate width separately (cannot use native driver)
      Animated.timing(progressAnim, {
        toValue: progress / 100,
        duration: 500,
        useNativeDriver: false,
      }).start();
      
      // Animate glow opacity separately (can use native driver)
      Animated.timing(progressGlow, {
        toValue: progress > 50 ? 0.5 : 0.3,
        duration: 500,
        useNativeDriver: true,
      }).start();
    }
  }, [progress, showProgress, progressAnim, progressGlow]);

  // Typing effect for progress text
  useEffect(() => {
    if (progressText && progressText !== previousProgressText.current) {
      previousProgressText.current = progressText;
      
      // Reset display text
      setDisplayText('');
      
      // Bounce in animation for text container
      Animated.sequence([
        Animated.timing(textScale, {
          toValue: 0.95,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.spring(textScale, {
          toValue: 1,
          tension: 300,
          friction: 10,
          useNativeDriver: true,
        }),
      ]).start();

      // Type out the text (faster for perceived speed)
      const typeText = async () => {
        for (let i = 0; i <= progressText.length; i++) {
          await new Promise(resolve => setTimeout(resolve, 25)); // Reduced from 50ms to 25ms
          setDisplayText(progressText.slice(0, i));
        }
      };

      typeText();
    }
  }, [progressText, textScale]);

  // Cursor blinking effect
  useEffect(() => {
    const cursorInterval = setInterval(() => {
      setShowCursor(prev => !prev);
    }, 500);

    return () => clearInterval(cursorInterval);
  }, []);

  const logoRotateInterpolate = logoRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '3deg'],
  });

  const logoGlowInterpolate = logoGlow.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.3],
  });

  return (
    <ThemedView style={styles.container}>
      {/* Background particles */}
      {particles.map(particle => (
        <FloatingParticle
          key={particle.key}
          color={particle.color}
          delay={particle.delay}
          size={particle.size}
        />
      ))}

      {/* Contextual floating icons */}
      {getContextualIcons(progress).map((icon, index) => (
        <FloatingIcon
          key={index}
          name={icon.name}
          visible={icon.visible}
          position={icon.position}
          color={tintColor}
        />
      ))}

      {/* Logo with enhanced animations */}
      <View style={styles.logoContainer}>
        <Animated.View
          style={[
            styles.logoGlow,
            {
              opacity: logoGlowInterpolate,
              backgroundColor: tintColor,
            },
          ]}
        />
        <Animated.Image 
          source={logo} 
          style={[
            styles.logo,
            {
              transform: [
                { scale: logoScale },
                { rotate: logoRotateInterpolate },
              ],
            },
          ]} 
          resizeMode="contain" 
        />
      </View>
      
      {/* Text with typing effect */}
      <Animated.View
        style={[
          styles.textContainer,
          {
            transform: [{ scale: textScale }],
          },
        ]}
      >
        <ThemedText type="subtitle">{loadingText}</ThemedText>
        
        {showProgress && (
          <View style={styles.progressContainer}>
            {/* Enhanced progress bar with shimmer effect */}
            <View style={styles.progressWrapper}>
              <View style={[styles.progressTrack, { backgroundColor: borderColor }]}>
                {/* Shimmer background */}
                <Animated.View
                  style={[
                    styles.progressShimmer,
                    {
                      backgroundColor: tintColor + '30',
                      opacity: progressGlow,
                    },
                  ]}
                />
                {/* Progress fill */}
                <Animated.View
                  style={[
                    styles.progressFill,
                    {
                      backgroundColor: tintColor,
                      width: progressAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: ['0%', '100%'],
                      }),
                    },
                  ]}
                />
                {/* Progress glow effect - removed width animation */}
                <Animated.View
                  style={[
                    styles.progressGlowOverlay,
                    {
                      opacity: progressGlow,
                    },
                  ]}
                />
              </View>
            </View>
            
            {/* Typing effect progress text */}
            {progressText && (
              <View style={styles.typingContainer}>
                <ThemedText style={[styles.progressText, { color: subtextColor }]}>
                  {displayText}
                  {showCursor && <ThemedText style={styles.cursor}>|</ThemedText>}
                </ThemedText>
              </View>
            )}
          </View>
        )}
      </Animated.View>
    </ThemedView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    overflow: 'hidden',
  },
  // Floating particles
  particle: {
    position: 'absolute',
    borderRadius: 50,
  },
  // Floating contextual icons
  floatingIcon: {
    position: 'absolute',
    zIndex: 1,
  },
  // Logo with enhanced styling
  logoContainer: {
    marginBottom: 40,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoGlow: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 30,
    shadowOpacity: 0.1,
    elevation: 10,
  },
  logo: {
    width: 150,
    height: 150,
    zIndex: 2,
  },
  // Text and progress styling
  textContainer: {
    alignItems: 'center',
    zIndex: 2,
  },
  progressContainer: {
    marginTop: 32,
    width: 240,
    alignItems: 'center',
  },
  progressWrapper: {
    width: '100%',
    position: 'relative',
  },
  progressTrack: {
    height: 6,
    width: '100%',
    borderRadius: 3,
    overflow: 'hidden',
    position: 'relative',
  },
  progressShimmer: {
    position: 'absolute',
    height: '100%',
    width: '100%',
    borderRadius: 3,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
    position: 'relative',
    zIndex: 2,
  },
  progressGlowOverlay: {
    position: 'absolute',
    height: '100%',
    width: '100%',
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  // Typing effect styling
  typingContainer: {
    marginTop: 16,
    minHeight: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressText: {
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
    minHeight: 20,
  },
  cursor: {
    fontSize: 14,
    fontWeight: '300',
  },
});

export default EnhancedLoadingScreen;