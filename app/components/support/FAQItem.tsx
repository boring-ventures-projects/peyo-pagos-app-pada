/**
 * FAQ Item Component
 *
 * Expandable accordion-style FAQ card with analytics tracking.
 * Shows question, answer, and helpful vote buttons.
 */

import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/app/components/ThemedText';
import { useThemeColor } from '@/app/hooks/useThemeColor';
import { useSupportStore } from '@/app/store/supportStore';
import { useAuthStore } from '@/app/store/authStore';
import type { FAQ } from '@/app/types/SupportTypes';

interface FAQItemProps {
  faq: FAQ;
}

export function FAQItem({ faq }: FAQItemProps) {
  const [expanded, setExpanded] = useState(false);
  const [animatedHeight] = useState(new Animated.Value(0));
  const [voted, setVoted] = useState<'helpful' | 'not_helpful' | null>(null);

  const { trackFAQView, trackFAQHelpful } = useSupportStore();
  const { user } = useAuthStore();

  const cardBackground = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const subtitleColor = useThemeColor({}, 'textSecondary');
  const borderColor = useThemeColor({}, 'border');
  const primaryColor = useThemeColor({}, 'tint');

  // Handle expand/collapse
  const handleToggle = () => {
    const newExpanded = !expanded;
    setExpanded(newExpanded);

    // Track view when FAQ is expanded for the first time
    if (newExpanded && !expanded) {
      trackFAQView(faq.id, user?.id);
    }

    // Animate height
    Animated.timing(animatedHeight, {
      toValue: newExpanded ? 1 : 0,
      duration: 300,
      useNativeDriver: false,
    }).start();
  };

  // Handle helpful vote
  const handleHelpfulVote = (helpful: boolean) => {
    setVoted(helpful ? 'helpful' : 'not_helpful');
    trackFAQHelpful(faq.id, helpful, user?.id);
  };

  return (
    <View style={[styles.container, { backgroundColor: cardBackground, borderColor }]}>
      {/* Question Header */}
      <TouchableOpacity style={styles.header} onPress={handleToggle} activeOpacity={0.7}>
        <View style={styles.questionContainer}>
          <ThemedText style={styles.question}>{faq.question}</ThemedText>
          {faq.views_count > 0 && (
            <View style={styles.statsContainer}>
              <Ionicons name="eye-outline" size={12} color={subtitleColor} />
              <ThemedText style={[styles.statsText, { color: subtitleColor }]}>{faq.views_count} vistas</ThemedText>
              {faq.helpful_percentage !== undefined && faq.helpful_percentage > 0 && (
                <>
                  <ThemedText style={[styles.statsDivider, { color: subtitleColor }]}>•</ThemedText>
                  <Ionicons name="thumbs-up-outline" size={12} color={subtitleColor} />
                  <ThemedText style={[styles.statsText, { color: subtitleColor }]}>{faq.helpful_percentage}% útil</ThemedText>
                </>
              )}
            </View>
          )}
        </View>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={24} color={textColor} />
      </TouchableOpacity>

      {/* Answer (Expandable) */}
      {expanded && (
        <View style={styles.answerContainer}>
          <ThemedText style={[styles.answer, { color: subtitleColor }]}>{faq.answer}</ThemedText>

          {/* Helpful Buttons */}
          <View style={styles.helpfulContainer}>
            <ThemedText style={[styles.helpfulLabel, { color: subtitleColor }]}>¿Te ayudó esta respuesta?</ThemedText>
            <View style={styles.helpfulButtons}>
              <TouchableOpacity
                style={[
                  styles.helpfulButton,
                  {
                    backgroundColor: voted === 'helpful' ? '#22C55E15' : cardBackground,
                    borderColor: voted === 'helpful' ? '#22C55E' : borderColor,
                  },
                ]}
                onPress={() => handleHelpfulVote(true)}
                disabled={voted !== null}
              >
                <Ionicons name="thumbs-up" size={16} color={voted === 'helpful' ? '#22C55E' : subtitleColor} />
                <ThemedText style={[styles.helpfulButtonText, { color: voted === 'helpful' ? '#22C55E' : subtitleColor }]}>
                  Sí
                </ThemedText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.helpfulButton,
                  {
                    backgroundColor: voted === 'not_helpful' ? '#EF444415' : cardBackground,
                    borderColor: voted === 'not_helpful' ? '#EF4444' : borderColor,
                  },
                ]}
                onPress={() => handleHelpfulVote(false)}
                disabled={voted !== null}
              >
                <Ionicons name="thumbs-down" size={16} color={voted === 'not_helpful' ? '#EF4444' : subtitleColor} />
                <ThemedText
                  style={[styles.helpfulButtonText, { color: voted === 'not_helpful' ? '#EF4444' : subtitleColor }]}
                >
                  No
                </ThemedText>
              </TouchableOpacity>
            </View>
            {voted && (
              <ThemedText style={[styles.thankYouText, { color: primaryColor }]}>
                ¡Gracias por tu opinión!
              </ThemedText>
            )}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  questionContainer: {
    flex: 1,
  },
  question: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
  },
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 4,
  },
  statsText: {
    fontSize: 12,
  },
  statsDivider: {
    fontSize: 12,
    marginHorizontal: 4,
  },
  answerContainer: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 16,
  },
  answer: {
    fontSize: 14,
    lineHeight: 20,
  },
  helpfulContainer: {
    gap: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  helpfulLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  helpfulButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  helpfulButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    gap: 6,
  },
  helpfulButtonText: {
    fontSize: 14,
    fontWeight: '500',
  },
  thankYouText: {
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
});
