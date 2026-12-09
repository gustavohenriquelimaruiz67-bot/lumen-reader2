import React, { useState } from 'react';
import { View } from 'react-native';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassInput } from '@/components/glass/GlassInput';
import { Text } from '@/components/ui/Text';
import { assertHttpsUrl, errorMessage } from '@/services/network';
import { spacing } from '@/theme/tokens';
import type { OnlineLink } from '@/types';
import { uid } from '@/utils/format';
import { useT } from '@/i18n';

/** Add or edit a link shown on the Home screen ("online" shortcuts). HTTPS only. */
export function LinkSheet({ initial, onSave, close }: { initial?: OnlineLink; onSave: (l: OnlineLink) => void; close: () => void }) {
  const t = useT();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [url, setUrl] = useState(initial?.url ?? 'https://');
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    if (!title.trim()) return setError(t('media.nameRequired'));
    try {
      const safe = assertHttpsUrl(url);
      onSave({ id: initial?.id ?? uid(), title: title.trim(), url: safe });
      close();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <View style={{ gap: spacing.md }}>
      <GlassInput label={t('settings.linkTitle')} value={title} onChangeText={setTitle} placeholder={t('settings.linkTitlePlaceholder')} />
      <GlassInput
        label="URL"
        value={url}
        onChangeText={(v) => {
          setUrl(v);
          setError(null);
        }}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        placeholder="https://"
      />
      {error ? (
        <Text variant="footnote" tone="danger">
          {error}
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <GlassButton title={t('common.cancel')} onPress={close} />
        <GlassButton title={t('common.save')} variant="primary" onPress={save} />
      </View>
    </View>
  );
}
