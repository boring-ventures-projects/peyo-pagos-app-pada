import { useAuthStore } from '@/app/store/authStore';
import { Card } from '@/app/types/Card';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Dimensions,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SvgXml } from 'react-native-svg';

interface CardDisplayProps {
  card: Card;
  onPress?: () => void;
  showFullPAN?: boolean;
  size?: 'small' | 'medium' | 'large';
  style?: any;
  showVirtualIdentifier?: boolean;
  showArrow?: boolean;
}

const { width: screenWidth } = Dimensions.get('window');

// Visa Virtual Card Dimensions - 258px × 164px aspect ratio (3.5833in × 2.2778in)
const VISA_ASPECT_RATIO = 258 / 164; // 1.573
const CARD_WIDTH = screenWidth - 40;
const CARD_HEIGHT = CARD_WIDTH / VISA_ASPECT_RATIO; // Visa-compliant ratio

// Visa Logo SVG
const VISA_LOGO_SVG = `
<svg width="60" height="20" viewBox="0 0 188 61" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M15.6036 6.89819L29.6848 60.1463H45.7184L69.7392 1.35645H53.5873L38.5989 41.6672L31.7556 6.38543L15.6036 6.89819Z" fill="white"/>
<path d="M0.339235 1.35645L0.0828552 2.52002C0.0828552 2.52002 25.4053 6.2671 37.041 33.4039L31.7359 6.52348C31.2231 3.54553 28.5016 1.47477 25.5236 1.47477H0.358957L0.339235 1.35645Z" fill="white"/>
<path d="M91.0779 1.35645H75.9515L66.2485 60.2843H81.3749L91.0779 1.35645Z" fill="white"/>
<path d="M175.723 1.35645H162.923C159.95 1.37596 157.267 3.14633 156.08 5.87267L133.321 60.1463H149.335L152.57 51.3505H172.074L173.889 60.1463H187.97L175.723 1.35645ZM156.968 39.3401L164.974 17.252L169.629 39.3598L156.968 39.3401Z" fill="white"/>
<path d="M136.694 2.77644L134.623 15.4377C134.623 15.4377 122.987 9.61981 114.98 14.2741C114.98 14.2741 109.813 18.1592 116.4 21.9063C122.987 25.7915 134.879 29.7949 134.485 41.1545C134.091 52.5141 124.683 60.9352 108.255 60.9352C108.255 60.9352 97.4085 60.7971 90.9398 57.8389L93.0106 44.6649C93.0106 44.6649 102.181 49.832 111.233 48.5501C120.285 47.2682 118.353 41.5687 118.353 41.5687C118.353 41.5687 117.702 39.2415 113.837 37.3088C109.951 35.2381 99.8737 31.0965 97.8029 23.484C95.8702 15.8518 100.012 8.75206 103.759 6.16854C107.605 3.80196 116.006 -3.29779 136.694 2.77644Z" fill="white"/>
</svg>
`;

// Brand logo image source - stable reference that never changes
const BRAND_LOGO_SOURCE = require('../../../assets/images/icon-light.png');

// Fallback logo text if image fails to load
const FALLBACK_LOGO_TEXT = 'PEYO';

// Global image preload status - prevents unnecessary re-preloading
let globalImagePreloadStatus: 'pending' | 'success' | 'error' = 'pending';
let globalImageUri: string | null = null;

// Initialize logo image globally to prevent flickering
const initializeBrandLogo = (() => {
  try {
    const resolvedAsset = Image.resolveAssetSource(BRAND_LOGO_SOURCE);
    if (resolvedAsset?.uri) {
      globalImageUri = resolvedAsset.uri;
      // Prefetch immediately when module loads
      Image.prefetch(resolvedAsset.uri)
        .then(() => {
          globalImagePreloadStatus = 'success';
        })
        .catch((error) => {
          globalImagePreloadStatus = 'error';
          console.warn('[CardDisplay] Failed to preload brand logo:', error);
        });
    }
  } catch (error) {
    globalImagePreloadStatus = 'error';
    console.warn('[CardDisplay] Failed to resolve brand logo asset:', error);
  }
})();

// Stable Logo Component - completely isolated from parent re-renders
const StableBrandLogo = React.memo(({ 
  width, 
  height, 
  textColor 
}: { 
  width: number; 
  height: number; 
  textColor: string; 
}) => {
  const [imageState, setImageState] = useState<'loading' | 'success' | 'error'>(
    globalImagePreloadStatus === 'success' ? 'success' : 'loading'
  );

  // Handle image load success
  const handleLoad = useCallback(() => {
    setImageState('success');
    globalImagePreloadStatus = 'success';
  }, []);

  // Handle image load error
  const handleError = useCallback((error: any) => {
    console.warn('[CardDisplay] Logo image failed to load:', error);
    setImageState('error');
    globalImagePreloadStatus = 'error';
  }, []);

  // Show fallback text if image failed
  if (imageState === 'error') {
    return (
      <View style={styles.fallbackLogoContainer}>
        <Text style={[styles.fallbackLogoText, { fontSize: height * 0.6, color: textColor }]}>
          {FALLBACK_LOGO_TEXT}
        </Text>
      </View>
    );
  }

  return (
    <Image
      key="stable-brand-logo" // Stable key prevents remounting
      source={BRAND_LOGO_SOURCE}
      style={[
        styles.brandLogoImage,
        { 
          width,
          height,
          opacity: 1, // Always visible, no fade
        }
      ]}
      resizeMode="contain"
      onLoad={handleLoad}
      onError={handleError}
      fadeDuration={0} // No fade animation
    />
  );
}, (prevProps, nextProps) => {
  // Custom comparison - only re-render if size or color actually changed
  return (
    prevProps.width === nextProps.width &&
    prevProps.height === nextProps.height &&
    prevProps.textColor === nextProps.textColor
  );
});

// Set display name for debugging
StableBrandLogo.displayName = 'StableBrandLogo';

// Memoized CardDisplay component to prevent unnecessary re-renders
export const CardDisplay = React.memo<CardDisplayProps>(({ 
  card, 
  onPress, 
  showFullPAN = false, 
  size = 'large',
  style,
  showVirtualIdentifier = true,
  showArrow = true
}) => {
  const [showDetails, setShowDetails] = useState(showFullPAN);
  const { user } = useAuthStore();
  
  // Stable animated glow effect - use useMemo to prevent recreation
  const glowAnimation = useMemo(() => new Animated.Value(0), []);

  // Start glow animation only once
  useEffect(() => {
    const glowLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnimation, {
          toValue: 1,
          duration: 2500,
          useNativeDriver: false,
        }),
        Animated.timing(glowAnimation, {
          toValue: 0,
          duration: 2500,
          useNativeDriver: false,
        }),
      ])
    );
    
    glowLoop.start();
    
    return () => glowLoop.stop();
  }, [glowAnimation]);

  // Memoized toggle function to prevent recreation
  const toggleDetails = useCallback(() => {
    setShowDetails(!showDetails);
  }, [showDetails]);

  // Memoized copy function for card number
  const copyCardNumber = useCallback(async () => {
    if (card.pan && showDetails) {
      try {
        await Clipboard.setStringAsync(card.pan);
        // Could add a toast notification here if needed
      } catch (error) {
        console.warn('Failed to copy card number:', error);
      }
    }
  }, [card.pan, showDetails]);

  // Memoized constants to prevent recreating objects on each render
  const memoizedConfig = useMemo(() => {
    const sizeMultiplier = size === 'small' ? 0.7 : size === 'medium' ? 0.85 : 1;
    return {
      // Light gradient colors for logo contrast
      gradientColors: ['#F8FAFC', '#E2E8F0', '#CBD5E1'] as const,
      textColor: '#1E293B', // Dark blue-gray for high contrast
      subtextColor: '#64748B', // Medium gray for secondary text
      // Size calculations
      cardWidth: CARD_WIDTH * sizeMultiplier,
      cardHeight: CARD_HEIGHT * sizeMultiplier,
      logoWidth: size === 'small' ? 60 : size === 'medium' ? 70 : 80,
      logoHeight: size === 'small' ? 20 : size === 'medium' ? 24 : 28,
      visaWidth: size === 'small' ? 36 : size === 'medium' ? 48 : 60,
      visaHeight: size === 'small' ? 12 : size === 'medium' ? 16 : 20,
    };
  }, [size]);

  // Memoized PAN formatting to prevent recalculation
  const formattedPan = useMemo(() => {
    if (!card.pan) return '•••• •••• •••• ••••';
    
    if (showDetails) {
      // Format as groups of 4: 4000 1234 5678 9012
      return card.pan.replace(/(.{4})/g, '$1 ').trim();
    } else {
      // Show only last 4 digits: •••• •••• •••• 9012
      const lastFour = card.pan.slice(-4);
      return `•••• •••• •••• ${lastFour}`;
    }
  }, [card.pan, showDetails]);

  // Memoized cardholder name to prevent recalculation
  const cardholderName = useMemo(() => {
    if (user?.user_metadata?.full_name) {
      return user.user_metadata.full_name.toUpperCase();
    }
    if (user?.user_metadata?.first_name && user?.user_metadata?.last_name) {
      return `${user.user_metadata.first_name} ${user.user_metadata.last_name}`.toUpperCase();
    }
    // Fallback to email prefix if no name is available
    if (user?.email) {
      const emailPrefix = user.email.split('@')[0];
      return emailPrefix.toUpperCase().replace(/[^A-Z\s]/g, '');
    }
    return 'CARDHOLDER'; // Ultimate fallback
  }, [user]);

  // Memoized animated glow shadow style to prevent object recreation
  const animatedGlowStyle = useMemo(() => ({
    shadowColor: '#60A5FA', // Light blue glow
    shadowOffset: {
      width: 0,
      height: 0,
    },
    shadowOpacity: glowAnimation.interpolate({
      inputRange: [0, 1],
      outputRange: [0.12, 0.25],
    }),
    shadowRadius: glowAnimation.interpolate({
      inputRange: [0, 1],
      outputRange: [8, 14],
    }),
    elevation: glowAnimation.interpolate({
      inputRange: [0, 1],
      outputRange: [8, 16],
    }),
  }), [glowAnimation]);


  // Memoized card component to prevent unnecessary re-renders
  const VisaVirtualCard = useMemo(() => (
    <Animated.View style={[animatedGlowStyle]}>
      <TouchableOpacity
        style={[
          styles.visaCardContainer,
          { 
            width: memoizedConfig.cardWidth,
            height: memoizedConfig.cardHeight,
          },
          style,
        ]}
        onPress={onPress}
        activeOpacity={0.95}
      >
        <LinearGradient
          colors={memoizedConfig.gradientColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradientBackground}
        >
          {/* Top Row: Brand Logo + Virtual Card Identifier */}
          <View style={styles.topRow}>
            <View style={styles.brandLogoContainer}>
              <StableBrandLogo
                width={memoizedConfig.logoWidth}
                height={memoizedConfig.logoHeight}
                textColor={memoizedConfig.textColor}
              />
            </View>
            {showVirtualIdentifier && (
              <Text style={[styles.virtualCardText, { color: memoizedConfig.subtextColor }]}>
                Virtual Card
              </Text>
            )}
          </View>

          {/* Account Number (PAN) - Visa 4-4-4-4 format */}
          <View style={styles.panContainer}>
            <View style={styles.panTextContainer}>
              <TouchableOpacity 
                onPress={copyCardNumber} 
                style={styles.panTextTouchable}
                disabled={!showDetails}
              >
                <Text style={[styles.panText, { color: memoizedConfig.textColor }]}>
                  {formattedPan}
                </Text>
              </TouchableOpacity>
              
              {/* Toggle visibility button */}
              <TouchableOpacity onPress={toggleDetails} style={styles.toggleButton}>
                <Ionicons 
                  name={showDetails ? "eye-off-outline" : "eye-outline"} 
                  size={18} 
                  color={memoizedConfig.textColor} 
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* Cardholder Name */}
          <View style={styles.cardholderContainer}>
            <Text style={[styles.cardholderName, { color: memoizedConfig.textColor }]}>
              {cardholderName}
            </Text>
          </View>

          {/* Bottom Row: Valid Thru, Security Code, Visa Logo */}
          <View style={styles.bottomRow}>
            <View style={styles.expirySection}>
              <Text style={[styles.validThruLabel, { color: memoizedConfig.subtextColor }]}>
                Valid Thru
              </Text>
              <Text style={[styles.expiryValue, { color: memoizedConfig.textColor }]}>
                {card.display_expiration}
              </Text>
            </View>

            {showDetails && (
              <View style={styles.securityCodeSection}>
                <Text style={[styles.securityCodeLabel, { color: memoizedConfig.subtextColor }]}>
                  Security Code
                </Text>
                <Text style={[styles.securityCodeValue, { color: memoizedConfig.textColor }]}>
                  {card.cvv}
                </Text>
              </View>
            )}

            {/* Visa Logo - positioned bottom right */}
            <View style={styles.visaLogoContainer}>
              <SvgXml 
                xml={VISA_LOGO_SVG} 
                width={memoizedConfig.visaWidth} 
                height={memoizedConfig.visaHeight}
              />
            </View>
          </View>

          {/* Status indicator overlay */}
          {card.frozen && (
            <View style={styles.statusOverlay}>
              <View style={[styles.statusBadge, { backgroundColor: 'rgba(30, 41, 59, 0.9)' }]}>
                <Ionicons name="snow-outline" size={12} color="#FFFFFF" />
                <Text style={[styles.statusText, { color: '#FFFFFF' }]}>Congelada</Text>
              </View>
            </View>
          )}

          {/* Tap indicator arrow */}
          {showArrow && (
            <View style={styles.tapIndicator}>
              <Ionicons 
                name="chevron-forward-outline" 
                size={16} 
                color={memoizedConfig.subtextColor} 
              />
            </View>
          )}
        </LinearGradient>
      </TouchableOpacity>
    </Animated.View>
  ), [animatedGlowStyle, memoizedConfig, style, onPress, showVirtualIdentifier, formattedPan, showDetails, toggleDetails, copyCardNumber, cardholderName, card.display_expiration, card.cvv, card.frozen, showArrow]);

  return (
    <View style={[styles.container, style]}>
      {VisaVirtualCard}
    </View>
  );
}, (prevProps, nextProps) => {
  // Custom comparison function for React.memo
  // Only re-render if essential props actually changed
  return (
    prevProps.card.id === nextProps.card.id &&
    prevProps.card.pan === nextProps.card.pan &&
    prevProps.card.cvv === nextProps.card.cvv &&
    prevProps.card.display_expiration === nextProps.card.display_expiration &&
    prevProps.card.frozen === nextProps.card.frozen &&
    prevProps.card.balance === nextProps.card.balance &&
    prevProps.showFullPAN === nextProps.showFullPAN &&
    prevProps.size === nextProps.size &&
    prevProps.showVirtualIdentifier === nextProps.showVirtualIdentifier &&
    prevProps.showArrow === nextProps.showArrow &&
    // Deep check for style object if it exists
    JSON.stringify(prevProps.style) === JSON.stringify(nextProps.style)
  );
});

// Set display name for debugging
CardDisplay.displayName = 'CardDisplay';

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginVertical: 8,
  },
  // Visa Virtual Card Container - Light gradient styling
  visaCardContainer: {
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
  },
  gradientBackground: {
    flex: 1,
    padding: 20,
    justifyContent: 'space-between',
    position: 'relative',
    borderRadius: 16,
  },
  // Top Row: Brand Logo + Virtual Card Identifier
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  brandLogoContainer: {
    // Clean logo presentation without background
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandLogoImage: {
    // Dynamic width/height set in component based on size
    // Additional stability props
    backgroundColor: 'transparent',
  },
  fallbackLogoContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(30, 41, 59, 0.1)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(30, 41, 59, 0.2)',
  },
  fallbackLogoText: {
    fontWeight: '900',
    letterSpacing: 1,
    textAlign: 'center',
  },
  virtualCardText: {
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: 0.5,
  },
  // PAN Container - Account Number
  panContainer: {
    marginBottom: 10,
    paddingRight: 40, // Space for arrow indicator
  },
  panTextContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  panTextTouchable: {
    flex: 1,
  },
  panText: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 2,
    fontFamily: 'monospace',
    flexShrink: 1,
  },
  toggleButton: {
    padding: 8,
    borderRadius: 16,
    backgroundColor: 'rgba(30,41,59,0.1)',
    marginLeft: 8,
    flexShrink: 0,
  },
  // Cardholder Name
  cardholderContainer: {
    marginBottom: 10,
  },
  cardholderName: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 1,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  // Bottom Row: Valid Thru, Security Code, Visa Logo
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  expirySection: {
    alignItems: 'flex-start',
  },
  validThruLabel: {
    fontSize: 10,
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 4,
  },
  expiryValue: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'monospace',
    letterSpacing: 1,
  },
  securityCodeSection: {
    alignItems: 'center',
  },
  securityCodeLabel: {
    fontSize: 10,
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 4,
  },
  securityCodeValue: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'monospace',
    letterSpacing: 1,
  },
  visaLogoContainer: {
    alignItems: 'flex-end',
  },
  // Status overlay for frozen cards
  statusOverlay: {
    position: 'absolute',
    top: 16,
    right: 16,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '600',
  },
  // Tap indicator
  tapIndicator: {
    position: 'absolute',
    top: '50%',
    right: 16,
    padding: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.8)',
    transform: [{ translateY: -12 }],
    zIndex: 1,
  },
}); 