import React from 'react';
import { View } from 'react-native';
import { GlassListRow, GlassPanel } from '@/components/glass/GlassPanel';
import { GlassButton } from '@/components/glass/GlassButton';
import { Text } from '@/components/ui/Text';
import type { UIApi } from '@/components/glass/UIProvider';
import { useLive } from '@/db/events';
import { publicationLanguages } from '@/db/publications';
import { updateSettings, useSetting } from '@/store/settings';
import { spacing } from '@/theme/tokens';
import { t, useT } from '@/i18n';

const NAMES: Record<string, string> = {
  pt: 'Português',
  en: 'English',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  it: 'Italiano',
};

export const languageName = (code: string) => NAMES[code] ?? code.toUpperCase();

/** Reactive body of the "content languages" sheet (empty selection = all languages). */
function LangFilterBody({ close }: { close: () => void }) {
  const tr = useT();
  const selected = useSetting('contentLangs');
  const langs = useLive(['publications'], publicationLanguages);
  const toggle = (code: string) =>
    updateSettings({ contentLangs: selected.includes(code) ? selected.filter((c) => c !== code) : [...selected, code] });
  return (
    <View style={{ gap: spacing.md }}>
      <Text variant="subhead" tone="secondary">
        {tr('library.langHint')}
      </Text>
      <GlassPanel>
        {(langs.data ?? []).map((l) => (
          <GlassListRow
            key={l.lang}
            title={languageName(l.lang)}
            subtitle={tr('common.items', { count: l.count })}
            switchValue={selected.includes(l.lang)}
            onSwitch={() => toggle(l.lang)}
          />
        ))}
      </GlassPanel>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <GlassButton title={tr('library.allLanguages')} onPress={() => updateSettings({ contentLangs: [] })} />
        <GlassButton title={tr('common.done')} variant="primary" onPress={close} />
      </View>
    </View>
  );
}

export function openLangFilter(ui: UIApi): void {
  ui.sheet((close) => <LangFilterBody close={close} />, { title: t('common.languages') });
}
