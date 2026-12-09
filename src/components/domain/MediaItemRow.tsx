import React from 'react';
import { View } from 'react-native';
import { GlassSurface } from '@/components/glass/GlassSurface';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/Icon';
import { useTheme } from '@/theme/ThemeProvider';
import { radius as R, spacing } from '@/theme/tokens';
import type { MediaKind, MediaRow } from '@/types';
import { formatBytes, formatDuration } from '@/utils/format';
import { useT } from '@/i18n';

export const MEDIA_ICON: Record<MediaKind, IconName> = {
  audio: 'musical-notes-outline',
  video: 'videocam-outline',
  image: 'image-outline',
};

export interface MediaItemRowProps {
  media: MediaRow;
  onPress: () => void;
  onMore?: (anchor: { x: number; y: number }) => void;
  busy?: boolean;
}

export function MediaItemRow({ media, onPress, onMore, busy }: MediaItemRowProps) {
  const t = useT();
  const { colors } = useTheme();
  const meta = [
    media.durationMs > 0 ? formatDuration(media.durationMs) : null,
    media.size > 0 ? formatBytes(media.size) : null,
    media.lang ? media.lang.toUpperCase() : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={media.title}>
      <GlassSurface radius={R.lg} blur={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md }}>
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: R.sm,
              backgroundColor: colors.accentSoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name={MEDIA_ICON[media.kind]} size={24} tone="accent" />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="callout" weight="600" numberOfLines={2}>
              {media.title}
            </Text>
            {meta ? (
              <Text variant="caption" tone="secondary" numberOfLines={1}>
                {meta}
              </Text>
            ) : null}
          </View>
          {busy ? (
            <Text variant="caption" tone="accent">
              {t('common.downloading')}
            </Text>
          ) : media.localUri ? (
            <Icon name="checkmark-circle" size={18} color={colors.success} />
          ) : (
            <Icon name="cloud-outline" size={18} tone="tertiary" />
          )}
          {onMore ? (
            <PressableScale
              accessibilityLabel={t('common.more')}
              hitSlop={10}
              onPress={(e) => onMore({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })}
            >
              <View style={{ padding: spacing.xs }}>
                <Icon name="ellipsis-vertical" size={20} tone="secondary" />
              </View>
            </PressableScale>
          ) : null}
        </View>
      </GlassSurface>
    </PressableScale>
  );
}
