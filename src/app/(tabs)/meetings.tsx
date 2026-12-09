import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { EmptyState, ErrorView, LoadingView, SectionHeader } from '@/components/ui/States';
import { GlassCard } from '@/components/glass/GlassCard';
import { GlassButton, GlassIconButton } from '@/components/glass/GlassButton';
import { GlassChip } from '@/components/glass/GlassControls';
import { useUI } from '@/components/glass/UIProvider';
import { PubCard } from '@/components/domain/PubCard';
import { MediaItemRow } from '@/components/domain/MediaItemRow';
import { useMediaMenu } from '@/components/domain/useMediaMenu';
import { useLive } from '@/db/events';
import { listPublicationsForWeek, listWeeks } from '@/db/publications';
import { addItem, createPlaylist, listMedia, mediaToItem } from '@/db/playlists';
import { errorMessage } from '@/services/network';
import { importPackFromPicker } from '@/services/packs';
import { useLang, useT } from '@/i18n';
import { radius as R, spacing } from '@/theme/tokens';
import { addDays, formatDate, mondayOf, parseIso } from '@/utils/format';
import { playerHref, playlistHref, pubHref } from '@/utils/nav';

export default function Meetings() {
  const t = useT();
  const lang = useLang();
  const ui = useUI();
  const router = useRouter();
  const { busy, openMenu } = useMediaMenu();
  const thisWeek = mondayOf(new Date());
  const [week, setWeek] = useState<string | null>(null);

  const weeks = useLive(['publications', 'media'], listWeeks);
  const list = weeks.data ?? [];

  // Pick the current week when available, otherwise the newest one.
  useEffect(() => {
    if (!weeks.data) return;
    setWeek((cur) => {
      if (cur && weeks.data!.includes(cur)) return cur;
      return weeks.data!.includes(thisWeek) ? thisWeek : weeks.data![0] ?? null;
    });
  }, [weeks.data, thisWeek]);

  const pubs = useLive(['publications'], () => (week ? listPublicationsForWeek(week) : Promise.resolve([])), [week]);
  const media = useLive(['media'], () => (week ? listMedia({ weekStart: week, sort: 'title' }) : Promise.resolve([])), [week]);

  const idx = week ? list.indexOf(week) : -1;
  // `list` is newest first: "previous" = older = higher index.
  const older = idx >= 0 && idx < list.length - 1 ? list[idx + 1] : null;
  const newer = idx > 0 ? list[idx - 1] : null;

  const label = useMemo(() => {
    if (!week) return '';
    const start = parseIso(week);
    const end = parseIso(addDays(week, 6));
    const short = { day: 'numeric', month: 'short' } as const;
    return `${formatDate(start, lang, short)} – ${formatDate(end, lang, short)}`;
  }, [week, lang]);

  const mediaList = media.data ?? [];
  const playable = mediaList.filter((m) => m.kind !== 'image');

  const saveAsPlaylist = () =>
    ui.prompt({
      title: t('meetings.createPlaylist'),
      initial: t('meetings.playlistName', { week: label }),
      submitLabel: t('common.create'),
      validate: (v) => (v.trim() ? null : t('media.nameRequired')),
      onSubmit: async (v) => {
        const id = await createPlaylist(v.trim());
        for (const m of mediaList) await addItem(id, mediaToItem(m));
        ui.toast(t('meetings.playlistCreated'), 'success');
        router.push(playlistHref(id));
      },
    });

  const importPack = async () => {
    try {
      const p = await importPackFromPicker();
      if (p) ui.toast(t('misc.packInstalled', { title: p.title }), 'success');
    } catch (e) {
      ui.alert({ title: t('common.error'), message: errorMessage(e) });
    }
  };

  const header = (
    <GlassCard radius={R.xl} padding={spacing.md}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <GlassIconButton
          bare
          icon="chevron-back"
          accessibilityLabel={t('meetings.olderWeek')}
          disabled={!older}
          onPress={() => older && setWeek(older)}
        />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text variant="overline" tone="accent">
            {(week === thisWeek ? t('meetings.thisWeek') : t('meetings.week')).toUpperCase()}
          </Text>
          <Text variant="headline" align="center" numberOfLines={1}>
            {label}
          </Text>
        </View>
        <GlassIconButton
          bare
          icon="chevron-forward"
          accessibilityLabel={t('meetings.newerWeek')}
          disabled={!newer}
          onPress={() => newer && setWeek(newer)}
        />
      </View>
      {list.length > 1 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.md }}>
          {list.slice(0, 8).map((w) => (
            <GlassChip
              key={w}
              label={formatDate(parseIso(w), lang, { day: 'numeric', month: 'short' })}
              selected={w === week}
              onPress={() => setWeek(w)}
            />
          ))}
        </View>
      ) : null}
    </GlassCard>
  );

  return (
    <Screen
      title={t('nav.meetings')}
      tabBar
      right={
        <GlassIconButton bare icon="document-attach-outline" accessibilityLabel={t('library.importPack')} onPress={() => void importPack()} />
      }
    >
      {weeks.loading && !weeks.data ? <LoadingView /> : null}
      {weeks.error ? <ErrorView error={weeks.error} onRetry={weeks.refresh} /> : null}

      {weeks.data && !list.length ? (
        <EmptyState
          icon="calendar-outline"
          title={t('meetings.emptyTitle')}
          message={t('meetings.emptyMessage')}
          actionLabel={t('library.importPack')}
          onAction={() => void importPack()}
          secondaryLabel={t('home.menu.catalogs')}
          onSecondary={() => router.push('/catalog')}
        />
      ) : null}

      {week ? (
        <>
          {header}

          <View style={{ gap: spacing.md }}>
            <SectionHeader title={t('meetings.materials')} />
            {pubs.data && pubs.data.length ? (
              pubs.data.map((p) => <PubCard key={p.id} pub={p} layout="list" onPress={() => router.push(pubHref(p.id))} />)
            ) : (
              <GlassCard padding={spacing.lg}>
                <Text variant="subhead" tone="secondary">
                  {pubs.loading ? t('common.loading') : t('meetings.noMaterials')}
                </Text>
              </GlassCard>
            )}
          </View>

          <View style={{ gap: spacing.md }}>
            <SectionHeader title={t('meetings.media')} subtitle={mediaList.length ? t('common.items', { count: mediaList.length }) : undefined} />
            {mediaList.length ? (
              <>
                <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
                  <GlassButton
                    variant="primary"
                    icon="play"
                    title={t('meetings.playAll')}
                    disabled={!playable.length}
                    onPress={() => router.push(playerHref({ week }))}
                  />
                  <GlassButton icon="albums-outline" title={t('meetings.createPlaylist')} onPress={saveAsPlaylist} />
                </View>
                {mediaList.map((m) => (
                  <MediaItemRow
                    key={m.id}
                    media={m}
                    busy={!!busy[m.id]}
                    onPress={() => router.push(playerHref({ mediaId: m.id }))}
                    onMore={(a) => openMenu(m, a)}
                  />
                ))}
              </>
            ) : (
              <GlassCard padding={spacing.lg}>
                <Text variant="subhead" tone="secondary">
                  {media.loading ? t('common.loading') : t('meetings.noMedia')}
                </Text>
              </GlassCard>
            )}
          </View>
        </>
      ) : null}
    </Screen>
  );
}
