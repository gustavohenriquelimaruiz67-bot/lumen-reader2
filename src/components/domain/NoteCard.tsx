import React from 'react';
import { View } from 'react-native';
import { GlassSurface } from '@/components/glass/GlassSurface';
import { GlassChip } from '@/components/glass/GlassControls';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { Icon } from '@/components/ui/Icon';
import { useTheme } from '@/theme/ThemeProvider';
import { markColors, radius as R, spacing } from '@/theme/tokens';
import type { Note } from '@/types';
import { noteHasLocation } from '@/db/user';
import { relativeTime, snippet } from '@/utils/format';
import { useT } from '@/i18n';

export interface NoteCardProps {
  note: Note;
  /** Human-readable location (e.g. "Salmos 23"). */
  locationLabel?: string;
  onPress: () => void;
  onMore?: (anchor: { x: number; y: number }) => void;
}

export function NoteCard({ note, locationLabel, onPress, onMore }: NoteCardProps) {
  const t = useT();
  const { colors } = useTheme();
  const accent = markColors[note.color]?.solid ?? markColors[0].solid;
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={note.title || t('common.untitled')}>
      <GlassSurface radius={R.lg} blur={false} elevation="sm">
        <View style={{ flexDirection: 'row' }}>
          <View style={{ width: 5, backgroundColor: accent, borderTopLeftRadius: R.lg, borderBottomLeftRadius: R.lg }} />
          <View style={{ flex: 1, padding: spacing.md, gap: spacing.xs }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <Text variant="callout" weight="700" numberOfLines={1} style={{ flex: 1 }}>
                {note.title || t('common.untitled')}
              </Text>
              {onMore ? (
                <PressableScale
                  hitSlop={10}
                  accessibilityLabel={t('common.more')}
                  onPress={(e) => onMore({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })}
                >
                  <Icon name="ellipsis-vertical" size={19} tone="secondary" />
                </PressableScale>
              ) : null}
            </View>
            {note.content ? (
              <Text variant="subhead" tone="secondary" numberOfLines={3}>
                {snippet(note.content, 220)}
              </Text>
            ) : null}
            {note.tags && note.tags.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs }}>
                {note.tags.map((tag) => (
                  <GlassChip key={tag.id} label={tag.name} icon="pricetag-outline" />
                ))}
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: 2 }}>
              {noteHasLocation(note) ? <Icon name="book-outline" size={13} color={colors.textTertiary} /> : null}
              <Text variant="caption" tone="tertiary" numberOfLines={1} style={{ flex: 1 }}>
                {[locationLabel, relativeTime(note.updatedAt)].filter(Boolean).join(' · ')}
              </Text>
            </View>
          </View>
        </View>
      </GlassSurface>
    </PressableScale>
  );
}
