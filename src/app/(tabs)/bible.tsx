import React, { useMemo, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { GlassCard } from '@/components/glass/GlassCard';
import { GlassIconButton } from '@/components/glass/GlassButton';
import { GlassListRow, GlassPanel } from '@/components/glass/GlassPanel';
import { GlassSurface } from '@/components/glass/GlassSurface';
import { useUI } from '@/components/glass/UIProvider';
import type { UIApi } from '@/components/glass/UIProvider';
import { useLive } from '@/db/events';
import { getDocumentByKey, listBibles, listDocuments } from '@/db/publications';
import { addBibleTranslation, BIBLE_SOURCES } from '@/services/bibleApi';
import { errorMessage } from '@/services/network';
import { importPackFromPicker } from '@/services/packs';
import { BIBLE_BOOKS } from '@/data/bibleBooks';
import { updateSettings, useSetting } from '@/store/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { radius as R, spacing } from '@/theme/tokens';
import type { DocumentRow, Publication } from '@/types';
import { readerHref, searchHref } from '@/utils/nav';
import { useT } from '@/i18n';
import type { TFn } from '@/i18n';

interface BookEntry {
  book: number;
  name: string;
  abbr: string;
  docs: DocumentRow[];
  testament: 'OT' | 'NT';
}

function ChapterGrid({ docs, onPick }: { docs: DocumentRow[]; onPick: (d: DocumentRow) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'center' }}>
      {docs.map((d) => (
        <PressableScale key={d.id} haptic onPress={() => onPick(d)} accessibilityLabel={d.title} accessibilityRole="button">
          <GlassSurface radius={R.md} blur={false} style={{ width: 56, height: 56 }}>
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="headline" color={colors.text}>
                {d.chapter ?? d.ord + 1}
              </Text>
            </View>
          </GlassSurface>
        </PressableScale>
      ))}
    </View>
  );
}

async function chooseTranslation(ui: UIApi, t: TFn, onAdded: (id: string) => void) {
  const add = async (src: { id: string; name: string; lang: 'pt' | 'en' }) => {
    try {
      const p = await addBibleTranslation(src);
      onAdded(p.id);
      ui.toast(t('bible.added', { name: src.name }), 'success');
    } catch (e) {
      ui.alert({ title: t('common.error'), message: errorMessage(e) });
    }
  };
  ui.sheet(
    (close) => (
      <GlassPanel footer={t('bible.sourceFooter')}>
        {BIBLE_SOURCES.map((s) => (
          <GlassListRow
            key={s.id}
            icon="book-outline"
            title={s.name}
            subtitle={`${s.lang.toUpperCase()} · ${s.note}`}
            chevron
            onPress={() => {
              close();
              void add(s);
            }}
          />
        ))}
        <GlassListRow
          icon="create-outline"
          title={t('bible.customId')}
          subtitle={t('bible.customIdHint')}
          chevron
          onPress={() => {
            close();
            ui.prompt({
              title: t('bible.customId'),
              placeholder: 'ex.: bsb',
              validate: (v) => (/^[a-z0-9-]{2,24}$/i.test(v.trim()) ? null : t('bible.customIdInvalid')),
              onSubmit: (v) => {
                const id = v.trim().toLowerCase();
                // Open the language chooser after this dialog has closed.
                setTimeout(
                  () =>
                    ui.choose<'pt' | 'en'>({
                      title: t('common.language'),
                      options: [
                        { label: 'Português', value: 'pt' },
                        { label: 'English', value: 'en' },
                      ],
                      onSelect: (lang) => void add({ id, name: id.toUpperCase(), lang }),
                    }),
                  250,
                );
              },
            });
          }}
        />
        <GlassListRow
          icon="document-attach-outline"
          title={t('library.importPack')}
          subtitle={t('bible.importHint')}
          chevron
          onPress={async () => {
            close();
            try {
              const p = await importPackFromPicker();
              if (p) {
                onAdded(p.id);
                ui.toast(t('misc.packInstalled', { title: p.title }), 'success');
              }
            } catch (e) {
              ui.alert({ title: t('common.error'), message: errorMessage(e) });
            }
          }}
        />
      </GlassPanel>
    ),
    { title: t('bible.addTranslation') },
  );
}

export default function BibleTab() {
  const t = useT();
  const ui = useUI();
  const router = useRouter();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const view = useSetting('bibleView');
  const last = useSetting('lastBible');
  const [pubId, setPubId] = useState<string | null>(last?.pubId ?? null);

  const bibles = useLive(['publications'], listBibles);
  const pub: Publication | undefined = bibles.data?.find((b) => b.id === pubId) ?? bibles.data?.[0];
  const docs = useLive(['documents'], () => (pub ? listDocuments(pub.id) : Promise.resolve([] as DocumentRow[])), [pub?.id]);
  const resume = useLive(
    ['documents'],
    async () => (last && pub && last.pubId === pub.id ? getDocumentByKey(last.pubId, last.docKey) : null),
    [last?.docKey, pub?.id],
  );

  const books = useMemo<BookEntry[]>(() => {
    const map = new Map<number, DocumentRow[]>();
    for (const d of docs.data ?? []) {
      if (d.book == null) continue;
      const list = map.get(d.book) ?? [];
      list.push(d);
      map.set(d.book, list);
    }
    const useEn = pub?.lang !== 'pt';
    return [...map.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([book, list]) => {
        const meta = BIBLE_BOOKS[book - 1];
        return {
          book,
          name: meta ? (useEn ? meta.en : meta.pt) : list[0].grp ?? String(book),
          abbr: meta ? meta.abbrPt : String(book),
          docs: list.sort((a, b) => (a.chapter ?? 0) - (b.chapter ?? 0)),
          testament: meta ? meta.testament : 'OT',
        };
      });
  }, [docs.data, pub?.lang]);

  const flatDocs = (docs.data ?? []).filter((d) => d.book == null);
  const cols = width >= 700 ? 6 : width >= 480 ? 4 : 3;
  const tile = Math.floor((Math.min(width, 760) - spacing.lg * 2 - spacing.sm * (cols - 1)) / cols);

  const open = (d: DocumentRow) => {
    if (!pub) return;
    updateSettings({ lastBible: { pubId: pub.id, docKey: d.key } });
    router.push(readerHref(pub.id, d.key));
  };

  const pickBook = (b: BookEntry) => {
    if (b.docs.length === 1) {
      open(b.docs[0]);
      return;
    }
    ui.sheet((close) => (
      <ChapterGrid
        docs={b.docs}
        onPick={(d) => {
          close();
          open(d);
        }}
      />
    ), { title: b.name });
  };

  const switchTranslation = () => {
    const list = bibles.data ?? [];
    ui.choose<string>({
      title: t('bible.translation'),
      selected: pub?.id,
      options: [
        ...list.map((b) => ({ label: b.title, value: b.id, description: b.lang.toUpperCase() })),
        { label: t('bible.addTranslation'), value: '__add__', icon: 'add-circle-outline' as const },
      ],
      onSelect: (v) => {
        if (v === '__add__') void chooseTranslation(ui, t, setPubId);
        else setPubId(v);
      },
    });
  };

  const right = (
    <>
      <GlassIconButton
        bare
        icon={view === 'grid' ? 'list-outline' : 'grid-outline'}
        accessibilityLabel={t('library.toggleView')}
        onPress={() => updateSettings({ bibleView: view === 'grid' ? 'list' : 'grid' })}
      />
      <GlassIconButton
        bare
        icon="search"
        accessibilityLabel={t('common.search')}
        onPress={() => router.push(searchHref({ pubId: pub?.id }))}
      />
    </>
  );

  if (bibles.loading && !bibles.data) {
    return (
      <Screen title={t('nav.bible')} tabBar>
        <LoadingView />
      </Screen>
    );
  }
  if (bibles.error) {
    return (
      <Screen title={t('nav.bible')} tabBar>
        <ErrorView error={bibles.error} onRetry={bibles.refresh} />
      </Screen>
    );
  }

  if (!pub) {
    return (
      <Screen title={t('nav.bible')} tabBar>
        <EmptyState
          icon="book-outline"
          title={t('bible.emptyTitle')}
          message={t('bible.emptyMessage')}
          actionLabel={t('bible.addTranslation')}
          onAction={() => void chooseTranslation(ui, t, setPubId)}
        />
      </Screen>
    );
  }

  const renderSection = (testament: 'OT' | 'NT') => {
    const list = books.filter((b) => b.testament === testament);
    if (!list.length) return null;
    return (
      <View key={testament} style={{ gap: spacing.md }}>
        <Text variant="overline" tone="tertiary" style={{ paddingHorizontal: spacing.xs }}>
          {t(testament === 'OT' ? 'bible.oldTestament' : 'bible.newTestament').toUpperCase()}
        </Text>
        {view === 'grid' ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {list.map((b) => (
              <PressableScale key={b.book} onPress={() => pickBook(b)} accessibilityRole="button" accessibilityLabel={b.name}>
                <GlassSurface radius={R.md} blur={false} style={{ width: tile, height: tile * 0.82 }}>
                  <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xs, gap: 2 }}>
                    <Text variant="title" color={colors.accent}>
                      {b.abbr}
                    </Text>
                    <Text variant="caption" tone="secondary" align="center" numberOfLines={1}>
                      {b.name}
                    </Text>
                  </View>
                </GlassSurface>
              </PressableScale>
            ))}
          </View>
        ) : (
          <GlassPanel>
            {list.map((b) => (
              <GlassListRow
                key={b.book}
                title={b.name}
                subtitle={t('bible.chapters', { count: b.docs.length })}
                chevron
                onPress={() => pickBook(b)}
              />
            ))}
          </GlassPanel>
        )}
      </View>
    );
  };

  return (
    <Screen
      title={pub.shortTitle}
      subtitle={pub.title}
      tabBar
      right={right}
      center={
        <PressableScale onPress={switchTranslation} accessibilityLabel={t('bible.translation')} accessibilityRole="button">
          <View style={{ alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
              <Text variant="headline" numberOfLines={1}>
                {pub.shortTitle}
              </Text>
              <Icon name="chevron-down" size={16} tone="secondary" />
            </View>
            <Text variant="caption" tone="secondary" numberOfLines={1}>
              {pub.title}
            </Text>
          </View>
        </PressableScale>
      }
    >
      {resume.data ? (
        <GlassCard onPress={() => open(resume.data as DocumentRow)} padding={spacing.md} accessibilityLabel={t('bible.resume')}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <Icon name="play-circle-outline" size={28} tone="accent" />
            <View style={{ flex: 1 }}>
              <Text variant="caption" tone="secondary">
                {t('bible.resume')}
              </Text>
              <Text variant="headline" numberOfLines={1}>
                {resume.data.title}
              </Text>
            </View>
            <Icon name="chevron-forward" size={18} tone="tertiary" />
          </View>
        </GlassCard>
      ) : null}

      {docs.loading && !docs.data ? <LoadingView /> : null}
      {docs.error ? <ErrorView error={docs.error} onRetry={docs.refresh} /> : null}

      {books.length ? (
        <>
          {renderSection('OT')}
          {renderSection('NT')}
        </>
      ) : flatDocs.length ? (
        <GlassPanel>
          {flatDocs.map((d) => (
            <GlassListRow key={d.id} title={d.title} chevron onPress={() => open(d)} />
          ))}
        </GlassPanel>
      ) : null}

      {pub.source === 'remote' ? (
        <GlassCard padding={spacing.md} blur={false}>
          <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
            <Icon name="information-circle-outline" size={20} tone="secondary" />
            <Text variant="footnote" tone="secondary" style={{ flex: 1 }}>
              {t('bible.remoteInfo')}
            </Text>
          </View>
        </GlassCard>
      ) : null}
    </Screen>
  );
}
