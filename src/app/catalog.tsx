import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { EmptyState, SectionHeader } from '@/components/ui/States';
import { GlassButton, GlassIconButton } from '@/components/glass/GlassButton';
import { GlassListRow, GlassPanel } from '@/components/glass/GlassPanel';
import { useUI } from '@/components/glass/UIProvider';
import { KIND_ICON, KIND_LABEL } from '@/components/domain/PubCard';
import { languageName } from '@/components/domain/LangFilter';
import { useLive } from '@/db/events';
import { listPublications } from '@/db/publications';
import { BIBLE_SOURCES, addBibleTranslation, bibleApiPubId } from '@/services/bibleApi';
import { assertHttpsUrl, errorMessage } from '@/services/network';
import {
  addCatalogUrl,
  importPackFromPicker,
  installFromCatalog,
  installPackFromUrl,
  readCatalogCache,
  removeCatalogUrl,
  syncAllCatalogs,
} from '@/services/packs';
import type { CatalogEntry } from '@/services/packs';
import { useSetting } from '@/store/settings';
import { spacing } from '@/theme/tokens';
import { formatBytes, relativeTime } from '@/utils/format';
import { useT } from '@/i18n';

export default function Catalog() {
  const t = useT();
  const ui = useUI();
  const catalogs = useSetting('catalogs');
  const lastSync = useSetting('lastCatalogSync');
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [syncing, setSyncing] = useState(false);

  const cache = useLive(['settings', 'publications'], readCatalogCache, [catalogs.join('|')]);
  const pubs = useLive(['publications'], () => listPublications({ limit: 1000 }));
  const versions = useMemo(() => new Map((pubs.data ?? []).map((p) => [p.id, p.version] as const)), [pubs.data]);

  const fail = (e: unknown) => ui.alert({ title: t('common.error'), message: errorMessage(e) });
  const withBusy = async (key: string, fn: () => Promise<unknown>, ok?: string) => {
    setBusy((b) => ({ ...b, [key]: true }));
    try {
      await fn();
      if (ok) ui.toast(ok, 'success');
    } catch (e) {
      fail(e);
    } finally {
      setBusy((b) => ({ ...b, [key]: false }));
    }
  };

  const syncAll = async () => {
    setSyncing(true);
    try {
      const r = await syncAllCatalogs();
      cache.refresh();
      if (r.failed.length) ui.alert({ title: t('common.error'), message: r.failed.map((f) => `${f.url}\n${f.message}`).join('\n\n') });
      else ui.toast(t('home.synced'), 'success');
    } catch (e) {
      fail(e);
    } finally {
      setSyncing(false);
    }
  };

  const addCatalog = () =>
    ui.prompt({
      title: t('catalog.addTitle'),
      message: t('catalog.addMessage'),
      placeholder: 'https://',
      initial: 'https://',
      submitLabel: t('common.add'),
      validate: (v) => {
        try {
          assertHttpsUrl(v);
          return null;
        } catch (e) {
          return errorMessage(e);
        }
      },
      onSubmit: async (v) => {
        await addCatalogUrl(v);
        cache.refresh();
        ui.toast(t('catalog.added'), 'success');
      },
    });

  const installUrl = () =>
    ui.prompt({
      title: t('catalog.installFromUrl'),
      message: t('catalog.installFromUrlMessage'),
      placeholder: 'https://',
      initial: 'https://',
      submitLabel: t('catalog.install'),
      validate: (v) => {
        try {
          assertHttpsUrl(v);
          return null;
        } catch (e) {
          return errorMessage(e);
        }
      },
      onSubmit: async (v) => {
        const p = await installPackFromUrl(v);
        ui.toast(t('misc.packInstalled', { title: p.title }), 'success');
      },
    });

  const entries: (CatalogEntry & { source: string })[] = (cache.data ?? [])
    .filter((c) => catalogs.includes(c.url))
    .flatMap((c) => c.publications.map((p) => ({ ...p, source: c.title })));

  const stateOf = (e: CatalogEntry): 'new' | 'update' | 'installed' => {
    const v = versions.get(e.id);
    if (v == null) return 'new';
    return (e.version ?? 1) > v ? 'update' : 'installed';
  };

  return (
    <Screen
      title={t('home.menu.catalogs')}
      subtitle={lastSync ? t('catalog.lastSync', { when: relativeTime(lastSync) }) : undefined}
      back
      right={
        <>
          <GlassIconButton bare icon="refresh" accessibilityLabel={t('catalog.syncAll')} disabled={syncing || !catalogs.length} onPress={() => void syncAll()} />
          <GlassIconButton bare icon="add" accessibilityLabel={t('catalog.addTitle')} onPress={addCatalog} />
        </>
      }
    >
      <Text variant="subhead" tone="secondary">
        {t('catalog.intro')}
      </Text>

      <GlassPanel title={t('catalog.sources')}>
        {catalogs.length ? (
          catalogs.map((url) => {
            const c = cache.data?.find((x) => x.url === url);
            return (
              <GlassListRow
                key={url}
                icon="server-outline"
                title={c?.title ?? url}
                subtitle={c ? `${t('common.items', { count: c.publications.length })} · ${url}` : url}
                onPress={() =>
                  ui.menu([
                    {
                      label: t('catalog.sync'),
                      icon: 'refresh',
                      onPress: () => void withBusy(url, () => addCatalogUrl(url).then(() => cache.refresh()), t('home.synced')),
                    },
                    {
                      label: t('common.remove'),
                      icon: 'trash-outline',
                      destructive: true,
                      onPress: () =>
                        ui.confirm({
                          title: t('common.confirmDelete', { name: c?.title ?? url }),
                          message: t('catalog.removeMessage'),
                          confirmLabel: t('common.remove'),
                          destructive: true,
                          onConfirm: async () => {
                            await removeCatalogUrl(url);
                            cache.refresh();
                          },
                        }),
                    },
                  ])
                }
                right={busy[url] ? <Text variant="caption" tone="secondary">{t('common.loading')}</Text> : undefined}
              />
            );
          })
        ) : (
          <GlassListRow icon="add-circle-outline" title={t('catalog.addTitle')} subtitle={t('catalog.noneYet')} onPress={addCatalog} />
        )}
      </GlassPanel>

      <View style={{ gap: spacing.md }}>
        <SectionHeader title={t('catalog.available')} subtitle={entries.length ? t('common.items', { count: entries.length }) : undefined} />
        {entries.length ? (
          <GlassPanel>
            {entries.map((e) => {
              const st = stateOf(e);
              return (
                <GlassListRow
                  key={e.source + e.id}
                  icon={KIND_ICON[e.kind]}
                  title={e.title}
                  subtitle={[t(KIND_LABEL[e.kind]), languageName(e.lang), e.size ? formatBytes(e.size) : null, e.source].filter(Boolean).join(' · ')}
                  right={
                    <GlassButton
                      size="sm"
                      variant={st === 'installed' ? 'plain' : 'primary'}
                      title={st === 'new' ? t('catalog.install') : st === 'update' ? t('library.update') : t('catalog.installed')}
                      disabled={st === 'installed'}
                      loading={!!busy[e.id]}
                      onPress={() => void withBusy(e.id, () => installFromCatalog(e), t('misc.packInstalled', { title: e.title }))}
                    />
                  }
                />
              );
            })}
          </GlassPanel>
        ) : (
          <EmptyState
            icon="cloud-download-outline"
            title={catalogs.length ? t('catalog.emptyTitle') : t('catalog.noCatalogsTitle')}
            message={catalogs.length ? t('catalog.emptyMessage') : t('catalog.noCatalogsMessage')}
            actionLabel={catalogs.length ? t('catalog.syncAll') : t('catalog.addTitle')}
            onAction={catalogs.length ? () => void syncAll() : addCatalog}
          />
        )}
      </View>

      <GlassPanel title={t('catalog.bibleTitle')} footer={t('catalog.bibleFooter')}>
        {BIBLE_SOURCES.map((b) => {
          const have = versions.has(bibleApiPubId(b.id));
          return (
            <GlassListRow
              key={b.id}
              icon="book-outline"
              title={b.name}
              subtitle={`${languageName(b.lang)} · ${b.note}`}
              right={
                <GlassButton
                  size="sm"
                  variant={have ? 'plain' : 'primary'}
                  title={have ? t('catalog.installed') : t('common.add')}
                  disabled={have}
                  loading={!!busy[b.id]}
                  onPress={() => void withBusy(b.id, () => addBibleTranslation({ id: b.id, name: b.name, lang: b.lang }), t('bible.translationAdded'))}
                />
              }
            />
          );
        })}
      </GlassPanel>

      <GlassPanel title={t('catalog.manual')}>
        <GlassListRow icon="link-outline" title={t('catalog.installFromUrl')} chevron onPress={installUrl} />
        <GlassListRow
          icon="document-attach-outline"
          title={t('library.importPack')}
          chevron
          onPress={() =>
            void withBusy('file', async () => {
              const p = await importPackFromPicker();
              if (p) ui.toast(t('misc.packInstalled', { title: p.title }), 'success');
            })
          }
        />
      </GlassPanel>
    </Screen>
  );
}
