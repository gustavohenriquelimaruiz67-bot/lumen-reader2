import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, View } from 'react-native';
import type { ViewToken } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Screen, useScreenInsets } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { GlassButton, GlassIconButton } from '@/components/glass/GlassButton';
import { useUI } from '@/components/glass/UIProvider';
import { BlockView } from '@/components/reader/BlockView';
import { openBookmarkList, openBookmarkPicker } from '@/components/reader/BookmarkSheets';
import { SELECTION_BAR_HEIGHT, SelectionBar } from '@/components/reader/SelectionBar';
import { TextSizeSheet } from '@/components/reader/TextSizeSheet';
import { useLive } from '@/db/events';
import {
  adjacentDocuments,
  getBlocks,
  getDocumentByBibleRef,
  getDocumentByKey,
  getPublication,
  listBibles,
  setFavorite,
  touchPublication,
} from '@/db/publications';
import { addHistory, listBookmarks, listMarks, listNotes, removeMark, setMark } from '@/db/user';
import { useReaderStyle } from '@/hooks/useReaderStyle';
import { copyText, shareText } from '@/services/share';
import { ensureChapter, isBibleApiPub } from '@/services/bibleApi';
import { errorMessage } from '@/services/network';
import { updateSettings } from '@/store/settings';
import { spacing } from '@/theme/tokens';
import type { Block, DocumentRow, Note, Publication } from '@/types';
import { snippet } from '@/utils/format';
import { newNoteHref, noteHref, param, pubHref, readerHref, searchHref } from '@/utils/nav';
import { useT } from '@/i18n';

/** "1", "1–3", "1–3, 5" from a list of verse numbers. */
function verseRanges(nums: number[]): string {
  const s = [...new Set(nums)].sort((a, b) => a - b);
  const out: string[] = [];
  for (let i = 0; i < s.length; ) {
    let j = i;
    while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++;
    out.push(j > i ? `${s[i]}–${s[j]}` : String(s[i]));
    i = j + 1;
  }
  return out.join(', ');
}

function refLabel(doc: DocumentRow, byIdx: Map<number, Block>, idxs: number[]): string {
  if (doc.book != null) {
    const nums = idxs.map((i) => byIdx.get(i)?.num).filter((n): n is number => typeof n === 'number');
    return nums.length ? `${doc.title}:${verseRanges(nums)}` : doc.title;
  }
  return doc.title;
}

function selectionText(pub: Publication, doc: DocumentRow, byIdx: Map<number, Block>, idxs: number[]): string {
  const lines = idxs
    .map((i) => byIdx.get(i))
    .filter((b): b is Block => !!b)
    .map((b) => (b.type === 'verse' && b.num != null ? `${b.num} ${b.text}` : b.text));
  return `${refLabel(doc, byIdx, idxs)}\n${lines.join('\n')}\n— ${pub.shortTitle}`;
}

interface BodyProps {
  pub: Publication;
  doc: DocumentRow;
  blocks: Block[];
  prev: DocumentRow | null;
  next: DocumentRow | null;
  targetBlock: number | null;
  query?: string;
  fetching: boolean;
  fetchError: string | null;
  onRetry: () => void;
  topRef: React.MutableRefObject<number>;
}

/** The scrolling list. Lives inside <Screen> so it can read the header/footer insets. */
function ReaderBody({ pub, doc, blocks, prev, next, targetBlock, query, fetching, fetchError, onRetry, topRef }: BodyProps) {
  const t = useT();
  const ui = useUI();
  const router = useRouter();
  const rs = useReaderStyle();
  const insets = useScreenInsets();
  const safe = useSafeAreaInsets();
  const listRef = useRef<FlatList<Block>>(null);
  const [sel, setSel] = useState<number[]>([]);
  const [flash, setFlash] = useState<number | null>(null);

  const marks = useLive(['marks'], () => listMarks(pub.id, doc.key), [pub.id, doc.key]);
  const notes = useLive(['notes'], () => listNotes({ pubId: pub.id, docKey: doc.key }), [pub.id, doc.key]);
  const bms = useLive(['bookmarks'], () => listBookmarks(pub.id), [pub.id]);

  const byIdx = useMemo(() => new Map(blocks.map((b) => [b.idx, b] as const)), [blocks]);
  const markBy = useMemo(() => new Map((marks.data ?? []).map((m) => [m.blockIdx, m.color] as const)), [marks.data]);
  const notesBy = useMemo(() => {
    const m = new Map<number, Note[]>();
    (notes.data ?? []).forEach((n) => {
      if (n.blockIdx == null) return;
      m.set(n.blockIdx, [...(m.get(n.blockIdx) ?? []), n]);
    });
    return m;
  }, [notes.data]);
  const bmBy = useMemo(() => {
    const m = new Map<number, number>();
    (bms.data ?? []).forEach((b) => {
      if (b.docKey === doc.key && b.blockIdx != null) m.set(b.blockIdx, b.slot);
    });
    return m;
  }, [bms.data, doc.key]);

  // Scroll to the deep-linked block (search result, bookmark, note, history).
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;
  const hasBlocks = blocks.length > 0;
  const scrolled = useRef<string | null>(null);
  useEffect(() => {
    if (targetBlock == null || !hasBlocks) return;
    const key = `${doc.id}:${targetBlock}`;
    if (scrolled.current === key) return;
    scrolled.current = key;
    const go = setTimeout(() => {
      const pos = blocksRef.current.findIndex((b) => b.idx === targetBlock);
      if (pos < 0) return;
      listRef.current?.scrollToIndex({ index: pos, viewPosition: 0.25, animated: false });
      setFlash(targetBlock);
    }, 150);
    const off = setTimeout(() => setFlash(null), 3000);
    return () => {
      clearTimeout(go);
      clearTimeout(off);
    };
  }, [doc.id, targetBlock, hasBlocks]);

  const toggle = useCallback((b: Block) => {
    setSel((s) => (s.includes(b.idx) ? s.filter((x) => x !== b.idx) : [...s, b.idx].sort((a, c) => a - c)));
  }, []);
  const startSelect = useCallback((b: Block) => {
    setSel((s) => (s.includes(b.idx) ? s : [...s, b.idx].sort((a, c) => a - c)));
  }, []);

  const openNotes = useCallback(
    (b: Block) => {
      const list = notesBy.get(b.idx) ?? [];
      if (list.length === 1) router.push(noteHref(list[0].id));
      else if (list.length > 1)
        ui.choose<number>({
          title: t('reader.notesHere'),
          options: list.map((n) => ({ label: n.title || t('common.untitled'), value: n.id, description: snippet(n.content, 80) })),
          onSelect: (id) => router.push(noteHref(id)),
        });
    },
    [notesBy, router, ui, t],
  );

  const showFootnotes = useCallback(
    (b: Block) =>
      ui.sheet(
        () => (
          <View style={{ gap: spacing.md }}>
            {b.footnotes.map((f, i) => (
              <Text key={i} variant="callout">
                {i + 1}. {f}
              </Text>
            ))}
          </View>
        ),
        { title: t('reader.footnotes') },
      ),
    [ui, t],
  );

  const onViewable = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const first = viewableItems.find((v) => v.isViewable && v.item);
    if (first) topRef.current = (first.item as Block).idx;
  }).current;

  const label = sel.length ? refLabel(doc, byIdx, sel) : '';
  const colorsOfSel = sel.map((i) => markBy.get(i));
  const sameColor = colorsOfSel.length && colorsOfSel.every((c) => c === colorsOfSel[0]) ? colorsOfSel[0] : undefined;

  const withSel = async (fn: (idxs: number[]) => Promise<void>) => {
    try {
      await fn(sel);
    } catch (e) {
      ui.alert({ title: t('common.error'), message: errorMessage(e) });
    }
  };

  const bar = sel.length ? (
    <SelectionBar
      label={label}
      activeColor={sameColor ?? undefined}
      onClose={() => setSel([])}
      onColor={(c) =>
        void withSel(async (idxs) => {
          await Promise.all(idxs.map((i) => setMark(pub.id, doc.key, i, c)));
          setSel([]);
        })
      }
      onClearMarks={() =>
        void withSel(async (idxs) => {
          await Promise.all(idxs.map((i) => removeMark(pub.id, doc.key, i)));
          setSel([]);
        })
      }
      onNote={() => {
        const first = byIdx.get(sel[0]);
        const href = newNoteHref({
          pubId: pub.id,
          docKey: doc.key,
          blockIdx: sel[0],
          ref: label,
          quote: sel
            .map((i) => byIdx.get(i)?.text ?? '')
            .join(' ')
            .trim() || first?.text,
        });
        setSel([]);
        router.push(href);
      }}
      onBookmark={() => {
        const first = byIdx.get(sel[0]);
        openBookmarkPicker(ui, {
          loc: { pubId: pub.id, docKey: doc.key, blockIdx: sel[0] },
          title: label,
          snippet: snippet(first?.text ?? '', 90),
        });
        setSel([]);
      }}
      onCopy={() => {
        void copyText(selectionText(pub, doc, byIdx, sel)).then(() => ui.toast(t('common.copied'), 'success'));
        setSel([]);
      }}
      onShare={() => {
        void shareText(selectionText(pub, doc, byIdx, sel));
        setSel([]);
      }}
    />
  ) : null;

  const nav = (
    <View style={{ flexDirection: 'row', gap: spacing.sm, paddingTop: spacing.lg }}>
      <GlassButton
        style={{ flex: 1 }}
        icon="chevron-back"
        title={prev ? prev.title : t('reader.start')}
        disabled={!prev}
        onPress={() => prev && router.replace(readerHref(pub.id, prev.key))}
      />
      <GlassButton
        style={{ flex: 1 }}
        iconRight="chevron-forward"
        title={next ? next.title : t('reader.end')}
        variant={next ? 'primary' : 'glass'}
        disabled={!next}
        onPress={() => next && router.replace(readerHref(pub.id, next.key))}
      />
    </View>
  );

  const bottomPad = insets.bottom + (bar ? SELECTION_BAR_HEIGHT + spacing.md : 0);

  return (
    <>
      {fetching && !blocks.length ? (
        <View style={{ paddingTop: insets.top }}>
          <LoadingView label={t('reader.fetchingChapter')} />
        </View>
      ) : fetchError && !blocks.length ? (
        <View style={{ paddingTop: insets.top, paddingHorizontal: spacing.lg }}>
          <ErrorView error={fetchError} onRetry={onRetry} />
        </View>
      ) : !blocks.length ? (
        <View style={{ paddingTop: insets.top, paddingHorizontal: spacing.lg }}>
          <EmptyState icon="document-text-outline" title={t('reader.emptyDoc')} message={t('reader.emptyDocMessage')} />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={blocks}
          keyExtractor={(b) => String(b.id)}
          extraData={{ sel, markBy, notesBy, bmBy, flash, rs, query }}
          contentContainerStyle={{
            paddingTop: insets.top,
            paddingBottom: bottomPad + spacing.xl,
            paddingHorizontal: spacing.md,
            maxWidth: 760,
            width: '100%',
            alignSelf: 'center',
          }}
          showsVerticalScrollIndicator={false}
          initialNumToRender={24}
          windowSize={11}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={{ itemVisiblePercentThreshold: 30 }}
          onScrollToIndexFailed={(info) => {
            listRef.current?.scrollToOffset({ offset: Math.max(0, info.averageItemLength * info.index - 120), animated: false });
            setTimeout(() => listRef.current?.scrollToIndex({ index: info.index, viewPosition: 0.25, animated: false }), 200);
          }}
          renderItem={({ item }) => (
            <BlockView
              block={item}
              rs={rs}
              mark={markBy.get(item.idx)}
              selected={sel.includes(item.idx)}
              flash={flash === item.idx}
              hasNote={notesBy.has(item.idx)}
              bookmarkSlot={bmBy.get(item.idx)}
              query={query}
              onPress={toggle}
              onLongPress={startSelect}
              onNote={openNotes}
              onFootnotes={showFootnotes}
            />
          )}
          ListHeaderComponent={
            <View style={{ paddingHorizontal: spacing.sm, paddingBottom: spacing.sm, gap: 2 }}>
              <Text variant="overline" tone="accent">
                {pub.title.toUpperCase()}
              </Text>
              <Text variant="largeTitle">{doc.title}</Text>
              {doc.grp ? (
                <Text variant="subhead" tone="secondary">
                  {doc.grp}
                </Text>
              ) : null}
            </View>
          }
          ListFooterComponent={nav}
        />
      )}
      {bar ? (
        <View
          pointerEvents="box-none"
          style={{ position: 'absolute', left: spacing.md, right: spacing.md, bottom: safe.bottom + spacing.sm }}
        >
          {bar}
        </View>
      ) : null}
    </>
  );
}

export default function ReaderRoute() {
  const t = useT();
  const ui = useUI();
  const router = useRouter();
  const params = useLocalSearchParams<{ pubId: string; docKey: string; block?: string; q?: string }>();
  const pubId = param(params.pubId) ?? '';
  const docKey = param(params.docKey) ?? '';
  const blockParam = param(params.block);
  const targetBlock = blockParam != null && blockParam !== '' && !Number.isNaN(Number(blockParam)) ? Number(blockParam) : null;
  const query = param(params.q);

  const view = useLive(
    ['publications', 'documents'],
    async () => {
      const pub = await getPublication(pubId);
      const doc = pub ? await getDocumentByKey(pubId, docKey) : null;
      const blocks = doc ? await getBlocks(doc.id) : [];
      const adj = doc ? await adjacentDocuments(doc.id) : { prev: null, next: null };
      return { pub, doc, blocks, adj };
    },
    [pubId, docKey],
  );

  const [inflight, setInflight] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ key: string; message: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const topRef = useRef(0);

  const pub = view.data?.pub ?? null;
  const doc = view.data?.doc ?? null;
  const blocks = view.data?.blocks ?? [];

  // Bible chapters from the online source are fetched on demand and then cached.
  const fetchKey = pub && doc ? `${doc.id}:${attempt}` : '';
  useEffect(() => {
    if (!pub || !doc || blocks.length || !isBibleApiPub(pub.id)) return;
    const key = fetchKey;
    setInflight(key);
    setFailed(null);
    ensureChapter(pub, doc, blocks)
      .catch((e: unknown) => setFailed({ key, message: errorMessage(e) }))
      .finally(() => setInflight((cur) => (cur === key ? null : cur)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pub?.id, doc?.id, blocks.length, attempt]);
  const fetching = !!fetchKey && inflight === fetchKey;
  const fetchError = failed && failed.key === fetchKey ? failed.message : null;

  // History, "last read" and open counter; the scroll position is stored when leaving.
  useEffect(() => {
    if (!pub || !doc) return;
    topRef.current = 0;
    void addHistory({ pubId: pub.id, docKey: doc.key, blockIdx: null }, doc.title);
    void touchPublication(pub.id);
    if (pub.kind === 'bible') updateSettings({ lastBible: { pubId: pub.id, docKey: doc.key } });
    const loc = { pubId: pub.id, docKey: doc.key };
    const title = doc.title;
    return () => {
      if (topRef.current > 0) void addHistory({ ...loc, blockIdx: topRef.current }, title);
    };
  }, [pub?.id, doc?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (view.loading && !view.data) {
    return (
      <Screen title="" back>
        <LoadingView />
      </Screen>
    );
  }
  if (view.error) {
    return (
      <Screen title="" back>
        <ErrorView error={view.error} onRetry={view.refresh} />
      </Screen>
    );
  }
  if (!pub || !doc) {
    return (
      <Screen title={t('common.notFound')} back>
        <EmptyState
          icon="alert-circle-outline"
          title={t('reader.docMissing')}
          message={t('reader.docMissingMessage')}
          actionLabel={t('nav.library')}
          onAction={() => router.replace('/library')}
        />
      </Screen>
    );
  }

  const moreMenu = (anchor: { x: number; y: number }) =>
    void (async () => {
      const bibles = doc.book != null ? (await listBibles()).filter((b) => b.id !== pub.id) : [];
      ui.menu(
        [
          {
            label: t('reader.addNoteDoc'),
            icon: 'create-outline',
            onPress: () => router.push(newNoteHref({ pubId: pub.id, docKey: doc.key, ref: doc.title })),
          },
          {
            label: t('reader.bookmarkHere'),
            icon: 'bookmark-outline',
            onPress: () => {
              const b = blocks.find((x) => x.idx === topRef.current) ?? blocks[0];
              openBookmarkPicker(ui, {
                loc: { pubId: pub.id, docKey: doc.key, blockIdx: b?.idx ?? 0 },
                title: doc.title,
                snippet: snippet(b?.text ?? '', 90),
              });
            },
          },
          {
            label: pub.favorite ? t('library.unfavorite') : t('library.favorite'),
            icon: pub.favorite ? 'star' : 'star-outline',
            onPress: () => void setFavorite(pub.id, !pub.favorite),
          },
          { label: t('library.searchIn'), icon: 'search', onPress: () => router.push(searchHref({ pubId: pub.id })) },
          {
            label: t('reader.shareChapter'),
            icon: 'share-outline',
            disabled: !blocks.length,
            onPress: () =>
              void shareText(
                `${doc.title}\n\n${blocks.map((b) => (b.type === 'verse' && b.num != null ? `${b.num} ${b.text}` : b.text)).join('\n')}\n\n— ${pub.shortTitle}`,
              ),
          },
          ...(bibles.length
            ? [
                {
                  label: t('reader.otherTranslation'),
                  icon: 'swap-horizontal' as const,
                  onPress: () =>
                    ui.choose<string>({
                      title: t('reader.otherTranslation'),
                      options: bibles.map((b) => ({ label: b.title, value: b.id, description: b.lang.toUpperCase() })),
                      onSelect: async (id) => {
                        const target = await getDocumentByBibleRef(id, doc.book as number, doc.chapter as number);
                        if (target) router.replace(readerHref(id, target.key));
                        else ui.toast(t('reader.chapterNotInTranslation'), 'error');
                      },
                    }),
                },
              ]
            : []),
          { label: t('reader.aboutPub'), icon: 'information-circle-outline', separator: true, onPress: () => router.push(pubHref(pub.id)) },
        ],
        anchor,
      );
    })();

  return (
    <Screen
      title={doc.title}
      subtitle={pub.shortTitle}
      back
      scroll={false}
      right={
        <>
          <GlassIconButton
            bare
            icon="text"
            accessibilityLabel={t('reader.textSize')}
            onPress={() => ui.sheet((close) => <TextSizeSheet close={close} />, { title: t('reader.textSize') })}
          />
          <GlassIconButton bare icon="bookmarks-outline" accessibilityLabel={t('personal.bookmarks')} onPress={() => openBookmarkList(ui, pub.id)} />
          <GlassIconButton
            bare
            icon="ellipsis-vertical"
            accessibilityLabel={t('common.more')}
            onPress={(e) => moreMenu({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })}
          />
        </>
      }
    >
      <ReaderBody
        key={`${pub.id}/${doc.key}`}
        pub={pub}
        doc={doc}
        blocks={blocks}
        prev={view.data?.adj.prev ?? null}
        next={view.data?.adj.next ?? null}
        targetBlock={targetBlock}
        query={query}
        fetching={fetching}
        fetchError={fetchError}
        onRetry={() => setAttempt((a) => a + 1)}
        topRef={topRef}
      />
    </Screen>
  );
}
