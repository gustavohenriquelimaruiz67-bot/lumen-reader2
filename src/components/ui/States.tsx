import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Text } from './Text';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassSurface } from '@/components/glass/GlassSurface';
import { useTheme } from '@/theme/ThemeProvider';
import { radius as R, spacing } from '@/theme/tokens';
import { useT } from '@/i18n';

export interface EmptyStateProps {
  icon: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

/** A real empty state: explains what goes here and offers the action that fills it. */
export function EmptyState({ icon, title, message, actionLabel, onAction, secondaryLabel, onSecondary }: EmptyStateProps) {
  const { colors } = useTheme();
  return (
    <GlassSurface radius={R.xl} fill="soft" style={{ alignSelf: 'stretch' }}>
      <View style={{ alignItems: 'center', gap: spacing.md, padding: spacing.xl }}>
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 32,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.accentSoft,
          }}
        >
          <Icon name={icon} size={30} tone="accent" />
        </View>
        <Text variant="headline" align="center">
          {title}
        </Text>
        {message ? (
          <Text variant="subhead" tone="secondary" align="center">
            {message}
          </Text>
        ) : null}
        {actionLabel && onAction ? <GlassButton title={actionLabel} variant="primary" onPress={onAction} /> : null}
        {secondaryLabel && onSecondary ? <GlassButton title={secondaryLabel} variant="plain" onPress={onSecondary} /> : null}
      </View>
    </GlassSurface>
  );
}

export function LoadingView({ label }: { label?: string }) {
  const { colors } = useTheme();
  const t = useT();
  return (
    <View style={{ alignItems: 'center', gap: spacing.md, padding: spacing.xxl }} accessibilityLiveRegion="polite">
      <ActivityIndicator color={colors.accent} size="large" />
      <Text variant="subhead" tone="secondary">
        {label ?? t('common.loading')}
      </Text>
    </View>
  );
}

export function ErrorView({ error, onRetry }: { error: Error | string; onRetry?: () => void }) {
  const t = useT();
  return (
    <EmptyState
      icon="warning-outline"
      title={t('common.error')}
      message={typeof error === 'string' ? error : error.message}
      actionLabel={onRetry ? t('common.retry') : undefined}
      onAction={onRetry}
    />
  );
}

/** Section title row with an optional trailing action. */
export function SectionHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: spacing.md }}>
      <View style={{ flex: 1 }}>
        <Text variant="title" numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="footnote" tone="secondary" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {actionLabel && onAction ? <GlassButton title={actionLabel} variant="plain" size="sm" onPress={onAction} /> : null}
    </View>
  );
}
