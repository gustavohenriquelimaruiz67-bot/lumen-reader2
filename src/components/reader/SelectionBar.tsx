import React from 'react';
import { View } from 'react-native';
import { GlassSurface } from '@/components/glass/GlassSurface';
import { GlassButton, GlassIconButton } from '@/components/glass/GlassButton';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { Icon } from '@/components/ui/Icon';
import { useTheme } from '@/theme/ThemeProvider';
import { markColors, radius as R, spacing } from '@/theme/tokens';
import { useT } from '@/i18n';
import type { Key } from '@/i18n';

/** Height Screen must reserve for this bar (see Screen `footerHeight`). */
export const SELECTION_BAR_HEIGHT = 168;

export interface SelectionBarProps {
  label: string;
  /** Color shared by every selected block, if any. */
  activeColor?: number;
  onColor: (color: number) => void;
  onClearMarks: () => void;
  onNote: () => void;
  onBookmark: () => void;
  onCopy: () => void;
  onShare: () => void;
  onClose: () => void;
}

export function SelectionBar({ label, activeColor, onColor, onClearMarks, onNote, onBookmark, onCopy, onShare, onClose }: SelectionBarProps) {
  const t = useT();
  const { colors } = useTheme();
  return (
    <GlassSurface radius={R.xl} level="thick" fill="strong" elevation="lg" style={{ alignSelf: 'stretch' }}>
      <View style={{ padding: spacing.md, gap: spacing.md, height: SELECTION_BAR_HEIGHT }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Text variant="callout" weight="700" numberOfLines={1} style={{ flex: 1 }}>
            {label}
          </Text>
          <GlassIconButton bare size={34} icon="close" accessibilityLabel={t('reader.clearSelection')} onPress={onClose} />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {markColors.map((c) => (
            <PressableScale
              key={c.id}
              haptic
              hitSlop={4}
              onPress={() => onColor(c.id)}
              accessibilityRole="button"
              accessibilityLabel={t(`color.${c.name}` as Key)}
              accessibilityState={{ selected: activeColor === c.id }}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: c.solid,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: activeColor === c.id ? 3 : 1,
                  borderColor: activeColor === c.id ? colors.text : 'rgba(255,255,255,0.45)',
                }}
              >
                {activeColor === c.id ? <Icon name="checkmark" size={18} color="#FFFFFF" /> : null}
              </View>
            </PressableScale>
          ))}
          <GlassIconButton size={36} icon="backspace-outline" accessibilityLabel={t('reader.removeHighlight')} onPress={onClearMarks} />
        </View>

        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <GlassButton size="sm" icon="create-outline" title={t('reader.note')} onPress={onNote} style={{ flex: 1 }} />
          <GlassButton size="sm" icon="bookmark-outline" title={t('reader.bookmark')} onPress={onBookmark} style={{ flex: 1 }} />
          <GlassIconButton size={36} icon="copy-outline" accessibilityLabel={t('common.copy')} onPress={onCopy} />
          <GlassIconButton size={36} icon="share-outline" accessibilityLabel={t('common.share')} onPress={onShare} />
        </View>
      </View>
    </GlassSurface>
  );
}
