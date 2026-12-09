import React, { useEffect, useMemo, useState } from 'react';
import { Text as RNText, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '@/components/ui/Screen';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { EmptyState, ErrorView, LoadingView, SectionHeader } from '@/components/ui/States';
import { GlassCard } from '@/components/glass/GlassCard';
import { GlassChip } from '@/components/glass/GlassControls';
import { GlassInput } from '@/components/glass/GlassInput';
import { PubCard } from '@/components/domain/PubCard';
import { NoteCard } from '@/components/domain/NoteCard';
import { MediaItemRow } from '@/components/domain/MediaItemRow';
import { useMediaMenu } from '@/components/domain/useMediaMenu';
import { useNoteMenu } from '@/components/domain/useNoteMenu';
import { useLive } from '@/db/events';
import { clearSearchHistory, listSearchHistory, recordSearch, searchAll } from '@/db/misc';
import type { SearchHit } from '@/db/misc';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, spacing } from '@/theme/tokens';
import { param, playerHref, pubHref, readerHref } from '@/utils/nav';
import { useT } from '@/i18n';

type Filter = 'all' | 'text' | 'pubs' | 'notes' | 'media';

/** Short excerpt around the first match, with the match highlighted. */
function Excerpt({ text, query }: { text: string; query: string }) {
  const { isDark } = useTheme();
  const q = query.trim();
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) {
    return (
      <Text variant="callout" tone="secondary" numberOfLines={3} style={{ fontFamily: fonts.serif }}>
        {text}
      </Text>
    );
  }
  const from = Math.max(0, i - 60);
  const to = Math.min(text.length, i + q.length + 110);
  return (
    <Text variant="callout" tone="secondary" numberOfLines={4} style={{ fontFamily: fonts.serif }}>
      {from > 0 ? '… ' : ''}
      {text.slice(from, i)}
      <RNText style={{ backgroundColor: isDark ? 'rgba(255,214,10,0.45)' : 'rgba(255,214,10,0.65)', color: isDark ? '#FFFFFF' : '#000000' }}>
        {text.slice(i, i + q.length)}
      </RNText>
      {text.slice(i + q.length, to)}
      {to < text.length ? ' …' : ''}
    </Text>
  );
}

export default function Search() {
  const t = useT();
  const router = useRouter();
  const params = useLocalSearchParams<{ q?: string; pubId?: string }>();
  const { busy, openMenu } = useMediaMenu();
  const { open: openNote, openMenu: noteMenu } = useNoteMenu();
  const [input, setInput] = useState(param(params.q) ?? '');
  const [debounced, setDebounced] = useState(input);
  const [scope, setScope] = useState<string | undefined>(param(params.pubId));
  const [filter, setFilter] = useState<Filter>('all');

  useEffect(() => {
    const id = setTimeout(() => setDebounced(input), 350);
    return () => clearTimeout(id);
  }, [input]);

  const active = debounced.trim().length >= 2;
  const results = useLive(
    ['publications', 'documents', 'notes', 'media'],
    () => searchAll(debounced, { pubId: scope }),
    [debounced, scope],
  );
  const history = useLive(['search'], () => listSearchHistory(10));

  const r = results.data;
  const counts = useMemo(
    () => ({
      text: r?.hits.length ?? 0,
      pubs: r?.publications.length ?? 0,
      notes: r?.notes.length ?? 0,
      media: r?.media.length ?? 0,
    }),
    [r],
  );
  const total = counts.text + counts.pubs + counts.notes + counts.media;

  const submit = () => {
    if (input.trim().length >= 2) {
      setDebounced(input);
      void recordSearch(input.trim());
    }
  };

  // Group the text hits by publication and document.
  const groups = useMemo(() => {
    const out: { key: string; title: string; hits: SearchHit[] }[] = [];
    for (const h of r?.hits ?? []) {
      const key = `${h.pubId}\u0000${h.docKey}`;
      const last = out[out.length - 1];
      if (last && last.key === key) last.hits.push(h);
      else out.push({ key, title: `${h.docTitle} · ${h.pubTitle}`, hits: [h] });
    }
    return out;
  }, [r]);

  const show = (f: Exclude<Filter, 'all'>) => filter === 'all' || filter === f;

  return (
    <Screen
      title={t('common.search')}
      back
      keyboard
      below={
        <View style={{ gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
          <GlassInput
            autoFocus={!param(params.q)}
            icon="search"
            placeholder={scope ? t('search.placeholderScoped') : t('search.placeholder')}
            value={input}
            onChangeText={setInput}
            onSubmitEditing={submit}
            returnKeyType="search"
            clearable
            autoCapitalize="none"
            autoCorrect={false}
          />
          {scope ? (
            <View style={{ flexDirection: 'row' }}>
              <GlassChip label={t('search.inPublication')} icon="close-circle" selected onPress={() => setScope(undefined)} />
            </View>
          ) : null}
        </View>
      }
    >
      {!active ? (
        history.data && history.data.length ? (
          <View style={{ gap: spacing.md }}>
            <SectionHeader title={t('search.recent')} actionLabel={t('common.clear')} onAction={() => void clearSearchHistory()} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {history.data.map((h) => (
                <GlassChip
                  key={h}
                  label={h}
                  icon="time-outline"
                  onPress={() => {
                    setInput(h);
                    setDebounced(h);
                  }}
                />
              ))}
            </View>
          </View>
        ) : (
          <EmptyState icon="search" title={t('search.emptyTitle')} message={t('search.emptyMessage')} />
        )
      ) : (
        <>
          {results.loading && !r ? <LoadingView /> : null}
          {results.error ? <ErrorView error={results.error} onRetry={results.refresh} /> : null}

          {r ? (
            <>
              {!scope ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  <GlassChip label={`${t('search.all')} · ${total}`} selected={filter === 'all'} onPress={() => setFilter('all')} />
                  <GlassChip label={`${t('search.text')} · ${counts.text}`} selected={filter === 'text'} onPress={() => setFilter('text')} />
                  <GlassChip label={`${t('nav.library')} · ${counts.pubs}`} selected={filter === 'pubs'} onPress={() => setFilter('pubs')} />
                  <GlassChip label={`${t('personal.notes')} · ${counts.notes}`} selected={filter === 'notes'} onPress={() => setFilter('notes')} />
                  <GlassChip label={`${t('library.media')} · ${counts.media}`} selected={filter === 'media'} onPress={() => setFilter('media')} />
                </View>
              ) : null}

              {total === 0 ? (
                <EmptyState
                  icon="search-outline"
                  title={t('library.noResults')}
                  message={t('search.noResultsMessage', { q: r.query })}
                  actionLabel={scope ? t('search.searchEverywhere') : undefined}
                  onAction={scope ? () => setScope(undefined) : undefined}
                />
              ) : null}

              {show('pubs') && r.publications.length ? (
                <View style={{ gap: spacing.md }}>
                  <SectionHeader title={t('nav.library')} />
                  {r.publications.map((p) => (
                    <PubCard key={p.id} pub={p} layout="list" onPress={() => router.push(pubHref(p.id))} />
                  ))}
                </View>
              ) : null}

              {show('notes') && r.notes.length ? (
                <View style={{ gap: spacing.md }}>
                  <SectionHeader title={t('personal.notes')} />
                  {r.notes.map((n) => (
                    <NoteCard key={n.id} note={n} onPress={() => openNote(n)} onMore={(a) => noteMenu(n, a)} />
                  ))}
                </View>
              ) : null}

              {show('media') && r.media.length ? (
                <View style={{ gap: spacing.md }}>
                  <SectionHeader title={t('library.media')} />
                  {r.media.map((m) => (
                    <MediaItemRow
                      key={m.id}
                      media={m}
                      busy={!!busy[m.id]}
                      onPress={() => router.push(playerHref({ mediaId: m.id }))}
                      onMore={(a) => openMenu(m, a)}
                    />
                  ))}
                </View>
              ) : null}

              {show('text') && groups.length ? (
                <View style={{ gap: spacing.md }}>
                  <SectionHeader title={t('search.text')} subtitle={counts.text >= 150 ? t('search.truncated') : undefined} />
                  {groups.map((g) => (
                    <GlassCard key={g.key} padding={spacing.md} contentStyle={{ gap: spacing.md }}>
                      <Text variant="callout" weight="700" tone="accent" numberOfLines={2}>
                        {g.title}
                      </Text>
                      {g.hits.map((h) => (
                        <PressableScale
                          key={`${h.blockIdx}`}
                          accessibilityRole="button"
                          accessibilityLabel={`${h.docTitle}${h.num != null ? ':' + h.num : ''}`}
                          onPress={() => {
                            void recordSearch(r.query);
                            router.push(readerHref(h.pubId, h.docKey, { block: h.blockIdx, q: r.query }));
                          }}
                        >
                          <View style={{ gap: 2, paddingVertical: spacing.xs }}>
                            {h.num != null ? (
                              <Text variant="caption" tone="secondary">
                                {h.docTitle}:{h.num}
                              </Text>
                            ) : null}
                            <Excerpt text={h.text} query={r.query} />
                          </View>
                        </PressableScale>
                      ))}
                    </GlassCard>
                  ))}
                </View>
              ) : null}
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}
