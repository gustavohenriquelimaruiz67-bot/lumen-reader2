import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { GlassSurface } from '@/components/glass/GlassSurface';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/Icon';
import { useTheme } from '@/theme/ThemeProvider';
import { radius as R, spacing } from '@/theme/tokens';
import type { PubKind, Publication } from '@/types';
import { formatBytes } from '@/utils/format';
import { useT } from '@/i18n';
import type { Key } from '@/i18n';

export const KIND_ICON: Record<PubKind, IconName> = {
  bible: 'book',
  book: 'library-outline',
  brochure: 'document-text-outline',
  tract: 'reader-outline',
  magazine: 'newspaper-outline',
  manual: 'albums-outline',
  workbook: 'create-outline',
  weekly: 'calendar-outline',
  other: 'document-outline',
};

export const KIND_LABEL: Record<PubKind, Key> = {
  bible: 'library.kind.bible',
  book: 'library.kind.book',
  brochure: 'library.kind.brochure',
  tract: 'library.kind.tract',
  magazine: 'library.kind.magazine',
  manual: 'library.kind.manual',
  workbook: 'library.kind.workbook',
  weekly: 'library.kind.weekly',
  other: 'library.kind.other',
};

/** Deterministic darker shade of a #RRGGBB color (used for cover gradients). */
export function shade(hex: string, amount: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + amount * (amount < 0 ? v : 255 - v))));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** Generated cover art: color gradient + kind icon + short title. No external images. */
export function PubCover({ pub, size = 92 }: { pub: Pick<Publication, 'color' | 'kind' | 'shortTitle'>; size?: number }) {
  const small = size < 70;
  return (
    <View style={{ width: size, height: size * 1.25, borderRadius: R.sm, overflow: 'hidden' }}>
      <LinearGradient
        colors={[shade(pub.color, 0.18), shade(pub.color, -0.35)]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={[StyleSheet.absoluteFill, { padding: small ? 6 : 10, justifyContent: 'space-between' }]}>
        <Icon name={KIND_ICON[pub.kind]} size={small ? 16 : 22} color="rgba(255,255,255,0.92)" />
        <Text variant={small ? 'caption' : 'footnote'} weight="700" color="#FFFFFF" numberOfLines={3}>
          {pub.shortTitle}
        </Text>
      </View>
    </View>
  );
}

export interface PubCardProps {
  pub: Publication;
  layout: 'grid' | 'list';
  onPress: () => void;
  onMore?: (anchor: { x: number; y: number }) => void;
  width?: number;
}

export function PubCard({ pub, layout, onPress, onMore, width }: PubCardProps) {
  const t = useT();
  const { colors } = useTheme();
  const more = onMore ? (
    <PressableScale
      accessibilityLabel={t('common.more')}
      hitSlop={10}
      onPress={(e) => onMore({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })}
    >
      <View style={{ padding: spacing.xs }}>
        <Icon name="ellipsis-vertical" size={20} tone="secondary" />
      </View>
    </PressableScale>
  ) : null;

  if (layout === 'grid') {
    return (
      <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={pub.title} style={{ width }}>
        <GlassSurface radius={R.lg} elevation="sm" blur={false}>
          <View style={{ padding: spacing.md, gap: spacing.sm }}>
            <View style={{ alignItems: 'center' }}>
              <PubCover pub={pub} size={width ? Math.min(110, width - spacing.md * 2 - 24) : 100} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs }}>
              <View style={{ flex: 1 }}>
                <Text variant="callout" weight="600" numberOfLines={2}>
                  {pub.title}
                </Text>
                <Text variant="caption" tone="secondary" numberOfLines={1}>
                  {[pub.year, pub.lang.toUpperCase()].filter(Boolean).join(' · ')}
                </Text>
              </View>
              {pub.favorite ? <Icon name="star" size={16} color={colors.warning} /> : null}
              {more}
            </View>
          </View>
        </GlassSurface>
      </PressableScale>
    );
  }

  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={pub.title}>
      <GlassSurface radius={R.lg} blur={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md }}>
          <PubCover pub={pub} size={52} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="callout" weight="600" numberOfLines={2}>
              {pub.title}
            </Text>
            <Text variant="caption" tone="secondary" numberOfLines={1}>
              {[t(KIND_LABEL[pub.kind]), pub.year, pub.lang.toUpperCase(), formatBytes(pub.size)].filter(Boolean).join(' · ')}
            </Text>
          </View>
          {pub.favorite ? <Icon name="star" size={16} color={colors.warning} /> : null}
          {more}
        </View>
      </GlassSurface>
    </PressableScale>
  );
}
