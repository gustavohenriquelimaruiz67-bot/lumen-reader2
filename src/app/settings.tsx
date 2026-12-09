import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { GlassListRow, GlassPanel } from '@/components/glass/GlassPanel';
import { GlassSegmented } from '@/components/glass/GlassControls';
import { useUI } from '@/components/glass/UIProvider';
import { openLangFilter } from '@/components/domain/LangFilter';
import { LinkSheet } from '@/components/domain/LinkSheet';
import { TextSizeSheet } from '@/components/reader/TextSizeSheet';
import { clearSearchHistory } from '@/db/misc';
import { clearHistory } from '@/db/user';
import { exportBackup, pickBackup, restoreBackup, backupCounts } from '@/services/backup';
import { cacheSize, clearCache, mediaDirSize } from '@/services/media';
import { errorMessage } from '@/services/network';
import { resetSettings, updateSettings, useSettings } from '@/store/settings';
import { spacing } from '@/theme/tokens';
import type { BlurStrength } from '@/theme/tokens';
import type { AppLang, EndAction, OnlineLink, ThemeMode } from '@/types';
import { formatBytes } from '@/utils/format';
import { useT } from '@/i18n';
import type { Key } from '@/i18n';

const THEME_LABEL: Record<ThemeMode, Key> = { system: 'settings.themeSystem', light: 'settings.themeLight', dark: 'settings.themeDark' };
const END_LABEL: Record<EndAction, Key> = { continue: 'media.endContinue', stop: 'media.endStop', freeze: 'media.endFreeze' };

export default function Settings() {
  const t = useT();
  const ui = useUI();
  const router = useRouter();
  const s = useSettings();
  const [sizes, setSizes] = useState({ media: 0, cache: 0 });
  const refreshSizes = useCallback(() => setSizes({ media: mediaDirSize(), cache: cacheSize() }), []);
  useEffect(refreshSizes, [refreshSizes]);

  const fail = (e: unknown) => ui.alert({ title: t('common.error'), message: errorMessage(e) });

  const langName = s.lang === 'system' ? t('settings.langSystem') : s.lang === 'pt' ? 'Português' : 'English';

  const saveLink = (l: OnlineLink) => {
    const exists = s.links.some((x) => x.id === l.id);
    updateSettings({ links: exists ? s.links.map((x) => (x.id === l.id ? l : x)) : [...s.links, l] });
  };

  const openLink = (l?: OnlineLink) =>
    ui.sheet((close) => <LinkSheet initial={l} onSave={saveLink} close={close} />, { title: l ? t('settings.editLink') : t('settings.addLink') });

  const doRestore = async () => {
    try {
      const file = await pickBackup();
      if (!file) return;
      const c = backupCounts(file);
      ui.confirm({
        title: t('settings.restoreTitle'),
        message: t('settings.restoreMessage', { notes: c.notes, tags: c.tags, playlists: c.playlists }),
        confirmLabel: t('settings.restore'),
        destructive: true,
        onConfirm: async () => {
          await restoreBackup(file);
          ui.toast(t('settings.restored'), 'success');
        },
      });
    } catch (e) {
      fail(e);
    }
  };

  return (
    <Screen title={t('common.settings')} back>
      <GlassPanel title={t('settings.appearance')}>
        <View style={{ padding: spacing.md, gap: spacing.sm }}>
          <Text variant="callout" weight="600">
            {t('settings.theme')}
          </Text>
          <GlassSegmented<ThemeMode>
            value={s.theme}
            onChange={(theme) => updateSettings({ theme })}
            options={(Object.keys(THEME_LABEL) as ThemeMode[]).map((v) => ({ value: v, label: t(THEME_LABEL[v]) }))}
          />
        </View>
        <GlassListRow
          icon="language-outline"
          title={t('settings.language')}
          value={langName}
          chevron
          onPress={() =>
            ui.choose<AppLang | 'system'>({
              title: t('settings.language'),
              selected: s.lang,
              options: [
                { label: t('settings.langSystem'), value: 'system' },
                { label: 'Português', value: 'pt' },
                { label: 'English', value: 'en' },
              ],
              onSelect: (lang) => updateSettings({ lang }),
            })
          }
        />
        <GlassListRow
          icon="library-outline"
          title={t('settings.contentLanguages')}
          subtitle={s.contentLangs.length ? s.contentLangs.map((c) => c.toUpperCase()).join(', ') : t('library.allLanguages')}
          chevron
          onPress={() => openLangFilter(ui)}
        />
      </GlassPanel>

      <GlassPanel title={t('settings.glass')} footer={t('settings.glassFooter')}>
        <GlassListRow
          icon="contrast-outline"
          title={t('settings.reduceTransparency')}
          switchValue={s.reduceTransparency}
          onSwitch={(v) => updateSettings({ reduceTransparency: v })}
        />
        <View style={{ padding: spacing.md, gap: spacing.sm }}>
          <Text variant="callout" weight="600">
            {t('settings.blurStrength')}
          </Text>
          <GlassSegmented<BlurStrength>
            value={s.blurStrength}
            onChange={(blurStrength) => updateSettings({ blurStrength })}
            options={[
              { value: 'soft', label: t('settings.blurSoft') },
              { value: 'normal', label: t('settings.blurNormal') },
              { value: 'strong', label: t('settings.blurStrong') },
            ]}
          />
        </View>
        <GlassListRow icon="phone-portrait-outline" title={t('settings.haptics')} switchValue={s.haptics} onSwitch={(v) => updateSettings({ haptics: v })} />
      </GlassPanel>

      <GlassPanel title={t('settings.reading')}>
        <GlassListRow
          icon="text-outline"
          title={t('reader.textSize')}
          subtitle={`${Math.round(s.fontScale * 100)}% · ${s.readingFont === 'serif' ? t('reader.serif') : t('reader.sans')}`}
          chevron
          onPress={() => ui.sheet((close) => <TextSizeSheet close={close} />, { title: t('reader.textSize') })}
        />
      </GlassPanel>

      <GlassPanel title={t('settings.media')} footer={t('settings.mediaFooter')}>
        <GlassListRow icon="cellular-outline" title={t('settings.streamCellular')} switchValue={s.streamCellular} onSwitch={(v) => updateSettings({ streamCellular: v })} />
        <GlassListRow icon="cloud-download-outline" title={t('settings.downloadCellular')} switchValue={s.downloadCellular} onSwitch={(v) => updateSettings({ downloadCellular: v })} />
        <GlassListRow icon="airplane-outline" title={t('settings.offlineMode')} subtitle={t('settings.offlineModeHint')} switchValue={s.offlineMode} onSwitch={(v) => updateSettings({ offlineMode: v })} />
        <GlassListRow
          icon="play-circle-outline"
          title={t('settings.playlistStart')}
          value={s.playlistStartAction === 'play' ? t('settings.startPlay') : t('settings.startPause')}
          chevron
          onPress={() =>
            ui.choose<'play' | 'pause'>({
              title: t('settings.playlistStart'),
              selected: s.playlistStartAction,
              options: [
                { label: t('settings.startPlay'), value: 'play' },
                { label: t('settings.startPause'), value: 'pause' },
              ],
              onSelect: (playlistStartAction) => updateSettings({ playlistStartAction }),
            })
          }
        />
        <GlassListRow
          icon="flag-outline"
          title={t('settings.defaultEnd')}
          value={t(END_LABEL[s.defaultEndAction])}
          chevron
          onPress={() =>
            ui.choose<EndAction>({
              title: t('settings.defaultEnd'),
              selected: s.defaultEndAction,
              options: (Object.keys(END_LABEL) as EndAction[]).map((v) => ({ label: t(END_LABEL[v]), value: v })),
              onSelect: (defaultEndAction) => updateSettings({ defaultEndAction }),
            })
          }
        />
      </GlassPanel>

      <GlassPanel title={t('settings.storage')}>
        <GlassListRow icon="albums-outline" title={t('settings.downloadedMedia')} value={formatBytes(sizes.media)} />
        <GlassListRow
          icon="trash-bin-outline"
          title={t('settings.clearCache')}
          value={formatBytes(sizes.cache)}
          onPress={() =>
            ui.confirm({
              title: t('settings.clearCache'),
              message: t('settings.clearCacheMessage'),
              confirmLabel: t('common.clear'),
              onConfirm: () => {
                clearCache();
                refreshSizes();
                ui.toast(t('settings.cacheCleared'), 'success');
              },
            })
          }
        />
      </GlassPanel>

      <GlassPanel title={t('settings.content')} footer={t('settings.contentFooter')}>
        <GlassListRow
          icon="cloud-download-outline"
          title={t('home.menu.catalogs')}
          subtitle={t('settings.catalogsCount', { count: s.catalogs.length })}
          chevron
          onPress={() => router.push('/catalog')}
        />
        <GlassListRow icon="add-circle-outline" title={t('settings.addLink')} subtitle={t('settings.linksCount', { count: s.links.length })} onPress={() => openLink()} />
        {s.links.map((l) => (
          <GlassListRow
            key={l.id}
            icon="link-outline"
            title={l.title}
            subtitle={l.url}
            onPress={() => openLink(l)}
            onLongPress={() =>
              ui.confirm({
                title: t('common.confirmDelete', { name: l.title }),
                confirmLabel: t('common.delete'),
                destructive: true,
                onConfirm: () => updateSettings({ links: s.links.filter((x) => x.id !== l.id) }),
              })
            }
          />
        ))}
      </GlassPanel>

      <GlassPanel title={t('settings.backup')} footer={t('settings.backupFooter')}>
        <GlassListRow
          icon="cloud-upload-outline"
          title={t('settings.exportBackup')}
          chevron
          onPress={() => void exportBackup().catch(fail)}
        />
        <GlassListRow icon="cloud-download-outline" title={t('settings.restoreBackup')} chevron onPress={() => void doRestore()} />
      </GlassPanel>

      <GlassPanel title={t('settings.privacyData')}>
        <GlassListRow
          icon="time-outline"
          title={t('personal.clearHistory')}
          onPress={() =>
            ui.confirm({
              title: t('personal.clearHistory'),
              message: t('personal.clearHistoryMessage'),
              confirmLabel: t('common.clear'),
              destructive: true,
              onConfirm: async () => {
                await clearHistory();
                ui.toast(t('settings.cleared'), 'success');
              },
            })
          }
        />
        <GlassListRow
          icon="search-outline"
          title={t('settings.clearSearches')}
          onPress={() =>
            void clearSearchHistory().then(() => ui.toast(t('settings.cleared'), 'success'))
          }
        />
        <GlassListRow
          icon="refresh-outline"
          title={t('settings.resetSettings')}
          destructive
          onPress={() =>
            ui.confirm({
              title: t('settings.resetSettings'),
              message: t('settings.resetMessage'),
              confirmLabel: t('settings.reset'),
              destructive: true,
              onConfirm: () => {
                const accepted = s.termsAcceptedAt;
                resetSettings();
                updateSettings({ termsAcceptedAt: accepted });
                ui.toast(t('settings.resetDone'), 'success');
              },
            })
          }
        />
      </GlassPanel>

      <GlassPanel title={t('settings.about')} footer={t('settings.aboutFooter')}>
        <GlassListRow icon="document-text-outline" title={t('settings.terms')} chevron onPress={() => router.push('/legal/terms')} />
        <GlassListRow icon="shield-checkmark-outline" title={t('settings.privacy')} chevron onPress={() => router.push('/legal/privacy')} />
        <GlassListRow icon="information-circle-outline" title={t('settings.version')} value={Constants.expoConfig?.version ?? '1.0.0'} />
        <GlassListRow icon="book-outline" title={t('settings.bibleSource')} subtitle="bible-api.com" />
      </GlassPanel>
    </Screen>
  );
}
