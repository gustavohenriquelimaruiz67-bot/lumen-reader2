import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { Icon } from '@/components/ui/Icon';
import { SectionHeader } from '@/components/ui/States';
import { GlassCard } from '@/components/glass/GlassCard';
import { GlassButton, GlassIconButton } from '@/components/glass/GlassButton';
import { GlassListRow, GlassPanel } from '@/components/glass/GlassPanel';
import { GlassChip } from '@/components/glass/GlassControls';
import { useUI } from '@/components/glass/UIProvider';
import { PubCard } from '@/components/domain/PubCard';
import { PlaylistCard } from '@/components/domain/PlaylistCard';
import { useLive } from '@/db/events';
import { getDaily, unreadNewsCount } from '@/db/misc';
import { listPublications } from '@/db/publications';
import { listPlaylists } from '@/db/playlists';
import { listHistory } from '@/db/user';
import { syncAllCatalogs } from '@/services/packs';
import { copyText, shareText } from '@/services/share';
import { errorMessage } from '@/services/network';
import { useSetting } from '@/store/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius as R, spacing } from '@/theme/tokens';
import { addDays, formatWeekday, isoDate, parseIso, relativeTime } from '@/utils/format';
import { playerHref, playlistHref, pubHref, readerHref, searchHref } from '@/utils/nav';
import { useLang, useT } from '@/i18n';

export default function Home() {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const ui = useUI();
  const { colors } = useTheme();
  const links = useSetting('links');
  const catalogs = useSetting('catalogs');
  const today = isoDate(new Date());
  const [day, setDay] = useState(today);
  const [refreshing, setRefreshing] = useState(false);

  const daily = useLive(['daily'], () => getDaily(day), [day]);
  const favorites = useLive(['publications'], () => listPublications({ favorite: true, sort: 'title' }));
  const all = useLive(['publications'], () => listPublications({ sort: 'title', limit: 300 }));
  const history = useLive(['history'], () => listHistory(4));
  const playlists = useLive(['playlists'], listPlaylists);
  const unread = useLive(['news'], unreadNewsCount);

  const titleOf = useMemo(() => {
    const m = new Map<string, string>();
    (all.data ?? []).forEach((p) => m.set(p.id, p.title));
    return m;
  }, [all.data]);

  const newest = useMemo(
    () => [...(all.data ?? [])].sort((a, b) => b.installedAt - a.installedAt).slice(0, 8),
    [all.data],
  );

  const refresh = useCallback(async () => {
    if (!catalogs.length) {
      ui.toast(t('home.noCatalogs'));
      return;
    }
    setRefreshing(true);
    try {
      const r = await syncAllCatalogs();
      if (r.failed.length) ui.toast(r.failed[0].message, 'error');
      else ui.toast(t('home.synced'), 'success');
    } catch (e) {
      ui.toast(errorMessage(e), 'error');
    } finally {
      setRefreshing(false);
    }
  }, [catalogs.length, ui, t]);

  const openMenu = (anchor?: { x: number; y: number }) =>
    ui.menu(
      [
        { label: t('home.menu.history'), icon: 'time-outline', onPress: () => router.push('/history') },
        { label: t('home.menu.bookmarks'), icon: 'bookmarks-outline', onPress: () => router.push('/bookmarks') },
        { label: t('home.menu.catalogs'), icon: 'cloud-download-outline', onPress: () => router.push('/catalog') },
        { label: t('home.menu.news'), icon: 'notifications-outline', onPress: () => router.push('/news') },
        { label: t('common.settings'), icon: 'settings-outline', separator: true, onPress: () => router.push('/settings') },
      ],
      anchor,
    );

  const entry = daily.data;
  const dayLabel = day === today ? t('common.today') : formatWeekday(parseIso(day), lang);

  return (
    <Screen
      title={t('nav.home')}
      tabBar
      onRefresh={refresh}
      refreshing={refreshing}
      right={
        <>
          <GlassIconButton bare icon="search" accessibilityLabel={t('common.search')} onPress={() => router.push(searchHref())} />
          <GlassIconButton
            bare
            icon="ellipsis-vertical"
            accessibilityLabel={t('common.more')}
            onPress={(e) => openMenu({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })}
          />
        </>
      }
    >
      {(unread.data ?? 0) > 0 ? (
        <GlassCard onPress={() => router.push('/news')} padding={spacing.md} tint={colors.accentSoft} accessibilityLabel={t('home.menu.news')}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <Icon name="notifications-outline" size={22} tone="accent" />
            <Text variant="callout" weight="600" style={{ flex: 1 }}>
              {t('home.newsBanner', { count: unread.data ?? 0 })}
            </Text>
            <Icon name="chevron-forward" size={18} tone="tertiary" />
          </View>
        </GlassCard>
      ) : null}

      {/* Daily text */}
      <GlassCard radius={R.xl} padding={spacing.lg} contentStyle={{ gap: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <GlassIconButton bare size={36} icon="chevron-back" accessibilityLabel={t('home.prevDay')} onPress={() => setDay(addDays(day, -1))} />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text variant="overline" tone="accent">
              {t('home.dailyText').toUpperCase()}
            </Text>
            <Text variant="callout" weight="600" align="center" numberOfLines={1}>
              {dayLabel}
            </Text>
          </View>
          <GlassIconButton bare size={36} icon="chevron-forward" accessibilityLabel={t('home.nextDay')} onPress={() => setDay(addDays(day, 1))} />
        </View>
        {entry ? (
          <>
            <Text variant="callout" weight="700" tone="accent">
              {entry.ref}
            </Text>
            <Text variant="body" style={{ fontFamily: fonts.serif, lineHeight: 26 }}>
              {entry.text}
            </Text>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <GlassButton
                size="sm"
                icon="copy-outline"
                title={t('common.copy')}
                onPress={async () => {
                  await copyText(`${entry.ref}\n${entry.text}`);
                  ui.toast(t('common.copied'), 'success');
                }}
              />
              <GlassButton
                size="sm"
                icon="share-outline"
                title={t('common.share')}
                onPress={() => void shareText(`${entry.ref}\n${entry.text}`)}
              />
              {day !== today ? <GlassChip label={t('common.today')} icon="today-outline" onPress={() => setDay(today)} /> : null}
            </View>
          </>
        ) : (
          <View style={{ gap: spacing.sm }}>
            <Text variant="subhead" tone="secondary">
              {daily.loading ? t('common.loading') : t('home.noDaily')}
            </Text>
            {!daily.loading ? (
              <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
                <GlassButton size="sm" icon="cloud-download-outline" title={t('home.menu.catalogs')} onPress={() => router.push('/catalog')} />
                {day !== today ? <GlassChip label={t('common.today')} icon="today-outline" onPress={() => setDay(today)} /> : null}
              </View>
            ) : null}
          </View>
        )}
      </GlassCard>

      {/* Continue */}
      {history.data && history.data.length ? (
        <View style={{ gap: spacing.md }}>
          <SectionHeader title={t('home.continue')} actionLabel={t('common.seeAll')} onAction={() => router.push('/history')} />
          <GlassPanel>
            {history.data.map((h) => (
              <GlassListRow
                key={h.id}
                icon="book-outline"
                title={h.title}
                subtitle={`${titleOf.get(h.pubId) ?? h.pubId} · ${relativeTime(h.openedAt)}`}
                chevron
                onPress={() => router.push(readerHref(h.pubId, h.docKey, { block: h.blockIdx }))}
              />
            ))}
          </GlassPanel>
        </View>
      ) : null}

      {/* Favorites */}
      <View style={{ gap: spacing.md }}>
        <SectionHeader title={t('home.favorites')} />
        {favorites.data && favorites.data.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md, paddingBottom: spacing.sm }}>
            {favorites.data.map((p) => (
              <PubCard key={p.id} pub={p} layout="grid" width={158} onPress={() => router.push(pubHref(p.id))} />
            ))}
          </ScrollView>
        ) : (
          <GlassCard padding={spacing.lg}>
            <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
              <Icon name="star-outline" size={24} tone="accent" />
              <Text variant="subhead" tone="secondary" style={{ flex: 1 }}>
                {t('home.favoritesEmpty')}
              </Text>
            </View>
          </GlassCard>
        )}
      </View>

      {/* New */}
      {newest.length ? (
        <View style={{ gap: spacing.md }}>
          <SectionHeader title={t('home.new')} actionLabel={t('common.seeAll')} onAction={() => router.push('/library')} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md, paddingBottom: spacing.sm }}>
            {newest.map((p) => (
              <PubCard key={p.id} pub={p} layout="grid" width={158} onPress={() => router.push(pubHref(p.id))} />
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* Playlists */}
      {playlists.data && playlists.data.length ? (
        <View style={{ gap: spacing.md }}>
          <SectionHeader title={t('home.playlists')} actionLabel={t('common.seeAll')} onAction={() => router.push('/personal')} />
          {playlists.data.slice(0, 3).map((p) => (
            <PlaylistCard
              key={p.id}
              playlist={p}
              onPress={() => router.push(playlistHref(p.id))}
              onPlay={() => router.push(playerHref({ playlistId: p.id }))}
            />
          ))}
        </View>
      ) : null}

      {/* Online links */}
      {links.length ? (
        <View style={{ gap: spacing.md }}>
          <SectionHeader title={t('home.online')} />
          <GlassPanel>
            {links.map((l) => (
              <GlassListRow
                key={l.id}
                icon="globe-outline"
                title={l.title}
                subtitle={l.url}
                chevron
                onPress={() => void WebBrowser.openBrowserAsync(l.url)}
              />
            ))}
          </GlassPanel>
        </View>
      ) : null}
    </Screen>
  );
}
