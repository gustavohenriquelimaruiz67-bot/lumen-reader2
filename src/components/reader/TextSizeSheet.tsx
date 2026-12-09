import React from 'react';
import { View } from 'react-native';
import { Text as RNText } from 'react-native';
import { GlassSegmented, GlassSlider } from '@/components/glass/GlassControls';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassCard } from '@/components/glass/GlassCard';
import { Text } from '@/components/ui/Text';
import { useReaderStyle } from '@/hooks/useReaderStyle';
import { updateSettings, useSettings } from '@/store/settings';
import { spacing } from '@/theme/tokens';
import { useT } from '@/i18n';

/** Reading preferences: text size, typeface and line spacing, with a live preview. */
export function TextSizeSheet({ close }: { close: () => void }) {
  const t = useT();
  const { fontScale, readingFont, lineSpacing } = useSettings();
  const rs = useReaderStyle();
  return (
    <View style={{ gap: spacing.lg }}>
      <GlassCard padding={spacing.md}>
        <RNText style={rs.body}>
          <RNText style={rs.verseNum}>1&#8201;</RNText>
          {t('reader.preview')}
        </RNText>
      </GlassCard>

      <View style={{ gap: spacing.xs }}>
        <Text variant="footnote" tone="secondary">
          {t('reader.textSize')} · {Math.round(fontScale * 100)}%
        </Text>
        <GlassSlider
          label={t('reader.textSize')}
          value={fontScale}
          min={0.8}
          max={1.8}
          step={0.05}
          onChange={(v) => updateSettings({ fontScale: v })}
        />
      </View>

      <View style={{ gap: spacing.xs }}>
        <Text variant="footnote" tone="secondary">
          {t('reader.lineSpacing')} · {lineSpacing.toFixed(2)}
        </Text>
        <GlassSlider
          label={t('reader.lineSpacing')}
          value={lineSpacing}
          min={0.9}
          max={1.6}
          step={0.05}
          onChange={(v) => updateSettings({ lineSpacing: v })}
        />
      </View>

      <View style={{ gap: spacing.xs }}>
        <Text variant="footnote" tone="secondary">
          {t('reader.typeface')}
        </Text>
        <GlassSegmented<'sans' | 'serif'>
          value={readingFont}
          onChange={(v) => updateSettings({ readingFont: v })}
          options={[
            { value: 'sans', label: t('reader.sans') },
            { value: 'serif', label: t('reader.serif') },
          ]}
        />
      </View>

      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <GlassButton
          title={t('reader.resetText')}
          onPress={() => updateSettings({ fontScale: 1, lineSpacing: 1, readingFont: 'serif' })}
        />
        <GlassButton title={t('common.done')} variant="primary" onPress={close} />
      </View>
    </View>
  );
}
