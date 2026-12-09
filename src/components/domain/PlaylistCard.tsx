import React from 'react';
import { View } from 'react-native';
import { GlassSurface } from '@/components/glass/GlassSurface';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { Icon } from '@/components/ui/Icon';
import { useTheme } from '@/theme/ThemeProvider';
import { radius as R, spacing } from '@/theme/tokens';
import type { Playlist } from '@/types';
import { formatDuration } from '@/utils/format';
import { useT } from '@/i18n';

export interface PlaylistCardProps {
  playlist: Playlist;
  onPress: () => void;
  onPlay?: () => void;
  onMore?: (anchor: { x: number; y: number }) => void;
}

export function PlaylistCard({ playlist, onPress, onPlay, onMore }: PlaylistCardProps) {
  const t = useT();
  const { colors } = useTheme();
  const count = playlist.itemCount ?? 0;
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={playlist.name}>
      <GlassSurface radius={R.lg} blur={false} elevation="sm">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md }}>
          <View
            style={{
              width: 52,
              height: 52,
              borderRadius: R.sm,
              backgroundColor: colors.accentSoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon name="albums-outline" size={26} tone="accent" />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="callout" weight="700" numberOfLines={1}>
              {playlist.name}
            </Text>
            <Text variant="caption" tone="secondary" numberOfLines={1}>
              {t('common.items', { count })}
              {count > 0 ? ` · ${formatDuration(playlist.durationMs ?? 0)}` : ''}
            </Text>
          </View>
          {onPlay && count > 0 ? (
            <PressableScale accessibilityLabel={t('media.play')} hitSlop={8} onPress={onPlay} haptic>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: colors.accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon name="play" size={20} color={colors.accentText} />
              </View>
            </PressableScale>
          ) : null}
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
