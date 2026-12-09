import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Platform, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEventListener } from 'expo';
import { VideoView, useVideoPlayer } from 'expo-video';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { Icon } from '@/components/ui/Icon';
import { EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { GlassButton, GlassIconButton } from '@/components/glass/GlassButton';
import { GlassSurface } from '@/components/glass/GlassSurface';
import { GlassSlider } from '@/components/glass/GlassControls';
import { GlassListRow, GlassPanel } from '@/components/glass/GlassPanel';
import { PressableScale } from '@/components/ui/PressableScale';
import { useUI } from '@/components/glass/UIProvider';
import { MEDIA_ICON } from '@/components/domain/MediaItemRow';
import { buildQueue } from '@/components/player/queue';
import type { Queue, QueueItem } from '@/components/player/queue';
import { setMediaDuration } from '@/db/playlists';
import { assertNetwork, errorMessage } from '@/services/network';
import { settingsStore } from '@/store/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { radius as R, spacing } from '@/theme/tokens';
import { formatDuration } from '@/utils/format';
import { param } from '@/utils/nav';
import { t as tNow, useT } from '@/i18n';

type Repeat = 'off' | 'all' | 'one';
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const IMAGE_MS = 6000;

/** Plays one queue item at a time; the queue comes from a media entry, a playlist or a week. */
export default function PlayerRoute() {
  const t = useT();
  const router = useRouter();
  const params = useLocalSearchParams<{ mediaId?: string; playlistId?: string; index?: string; week?: string }>();
  const mediaId = param(params.mediaId);
  const playlistId = param(params.playlistId) != null ? Number(param(params.playlistId)) : undefined;
  const week = param(params.week);
  const startIndex = Number(param(params.index) ?? 0) || 0;

  const [queue, setQueue] = useState<Queue | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(() => {
    setQueue(null);
    setLoadError(null);
    buildQueue({ mediaId, playlistId, week }).then(setQueue, (e: unknown) => setLoadError(errorMessage(e)));
  }, [mediaId, playlistId, week]);
  useEffect(load, [load]);

  if (loadError) {
    return (
      <Screen title={t('media.player')} back>
        <ErrorView error={loadError} onRetry={load} />
      </Screen>
    );
  }
  if (!queue) {
    return (
      <Screen title={t('media.player')} back>
        <LoadingView />
      </Screen>
    );
  }
  if (!queue.items.length) {
    return (
      <Screen title={t('media.player')} back>
        <EmptyState
          icon="film-outline"
          title={t('media.nothingToPlay')}
          message={t('media.nothingToPlayMessage')}
          actionLabel={t('common.back')}
          onAction={() => router.back()}
        />
      </Screen>
    );
  }
  return <PlayerBody queue={queue} startIndex={Math.min(Math.max(0, startIndex), queue.items.length - 1)} />;
}

function PlayerBody({ queue, startIndex }: { queue: Queue; startIndex: number }) {
  const t = useT();
  const ui = useUI();
  const { colors } = useTheme();
  const items = queue.items;
  const [index, setIndex] = useState(startIndex);
  const [repeat, setRepeat] = useState<Repeat>('off');
  const [rate, setRate] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [posMs, setPosMs] = useState(0);
  const [durMs, setDurMs] = useState(0);
  const [scrub, setScrub] = useState<number | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [imageTick, setImageTick] = useState(0);
  const item: QueueItem = items[index];

  const viewRef = useRef<VideoView>(null);
  const endedRef = useRef<string | null>(null);
  const hasPlayed = useRef(false);
  const itemRef = useRef(item);
  itemRef.current = item;
  const indexRef = useRef(index);
  indexRef.current = index;
  const repeatRef = useRef(repeat);
  repeatRef.current = repeat;

  const player = useVideoPlayer(null, (p) => {
    p.timeUpdateEventInterval = 0.25;
    p.staysActiveInBackground = true;
    p.showNowPlayingNotification = true;
  });

  const effectiveEnd = useCallback(
    (it: QueueItem, dur: number) => (it.endMs > 0 ? (dur > 0 ? Math.min(it.endMs, dur) : it.endMs) : dur),
    [],
  );

  /* ------------------------------------------------------------- navigation */
  const go = useCallback(
    (i: number) => {
      endedRef.current = null;
      setPosMs(0);
      setScrub(null);
      setIndex(Math.min(Math.max(0, i), items.length - 1));
    },
    [items.length],
  );

  /** What happens when the current item finishes (honours the item's end action). */
  const finished = useCallback(() => {
    const it = itemRef.current;
    if (endedRef.current === it.key + ':' + indexRef.current) return;
    endedRef.current = it.key + ':' + indexRef.current;
    const action = it.endAction ?? settingsStore.get().defaultEndAction;
    if (repeatRef.current === 'one') {
      player.currentTime = it.startMs / 1000;
      endedRef.current = null;
      player.play();
      return;
    }
    if (action === 'freeze') {
      player.pause();
      return;
    }
    if (action === 'stop') {
      player.pause();
      player.currentTime = it.startMs / 1000;
      setPosMs(it.startMs);
      return;
    }
    // continue
    if (indexRef.current < items.length - 1) go(indexRef.current + 1);
    else if (repeatRef.current === 'all' && items.length > 0) go(0);
    else {
      player.pause();
      player.currentTime = it.startMs / 1000;
      setPosMs(it.startMs);
    }
  }, [player, items.length, go]);

  /* ---------------------------------------------------------- load the item */
  useEffect(() => {
    let cancelled = false;
    endedRef.current = null;
    setStatus('loading');
    setError(null);
    setDurMs(item.durationMs);
    setPosMs(item.startMs);

    const run = async () => {
      try {
        if (item.kind === 'image') {
          player.pause();
          if (!item.isLocal) await assertNetwork('stream');
          if (!cancelled) setStatus('ready');
          return;
        }
        if (!item.isLocal) await assertNetwork('stream');
        await player.replaceAsync(item.uri);
        if (cancelled) return;
        player.playbackRate = rate;
        if (item.startMs > 0) player.currentTime = item.startMs / 1000;
        // The first item of a playlist follows the "start action" setting; later items always continue.
        const auto = hasPlayed.current || items.length === 1 || settingsStore.get().playlistStartAction === 'play';
        hasPlayed.current = true;
        if (auto) player.play();
        else player.pause();
      } catch (e) {
        if (!cancelled) {
          setStatus('error');
          setError(errorMessage(e));
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
    // `rate` is applied separately below; reloading on speed change would restart playback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.key, index, player]);

  useEventListener(player, 'statusChange', ({ status: s, error: err }) => {
    if (itemRef.current.kind === 'image') return;
    if (s === 'readyToPlay') {
      setStatus('ready');
      const d = Math.round(player.duration * 1000);
      if (d > 0) {
        setDurMs(d);
        const it = itemRef.current;
        if (it.mediaId && it.durationMs === 0) void setMediaDuration(it.mediaId, d);
      }
    } else if (s === 'error') {
      setStatus('error');
      setError(err?.message ?? tNow('media.playbackError'));
    }
  });
  useEventListener(player, 'playingChange', ({ isPlaying }) => setPlaying(isPlaying));
  useEventListener(player, 'playToEnd', () => finished());
  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    if (itemRef.current.kind === 'image') return;
    const ms = currentTime * 1000;
    setPosMs(ms);
    const it = itemRef.current;
    // Trimmed end: finish as soon as the end mark is reached.
    if (it.endMs > 0 && ms >= it.endMs - 40) finished();
  });

  useEffect(() => {
    player.playbackRate = rate;
  }, [player, rate]);

  // Images advance on their own while "playing".
  useEffect(() => {
    if (item.kind !== 'image' || status !== 'ready') return;
    setPlaying(true);
    const ms = item.durationMs > 0 ? item.durationMs : IMAGE_MS;
    const id = setTimeout(() => finished(), ms);
    return () => {
      clearTimeout(id);
      setPlaying(false);
    };
  }, [item.kind, item.durationMs, status, finished, imageTick, index]);

  /* ---------------------------------------------------------------- controls */
  const toggle = () => {
    if (item.kind === 'image') {
      setImageTick((n) => n + 1);
      return;
    }
    if (status === 'error') {
      go(index);
      return;
    }
    if (player.playing) player.pause();
    else {
      // Restart from the beginning of the clip when it had finished.
      const end = effectiveEnd(item, durMs);
      if (end > 0 && posMs >= end - 200) player.currentTime = item.startMs / 1000;
      endedRef.current = null;
      player.play();
    }
  };

  const seekTo = (ms: number) => {
    const end = effectiveEnd(item, durMs);
    const clamped = Math.max(item.startMs, end > 0 ? Math.min(ms, end) : ms);
    player.currentTime = clamped / 1000;
    setPosMs(clamped);
    endedRef.current = null;
  };

  const speedMenu = (a: { x: number; y: number }) =>
    ui.menu(
      SPEEDS.map((s) => ({ label: `${s}×`, checked: rate === s, onPress: () => setRate(s) })),
      a,
    );

  const repeatIcon = repeat === 'one' ? 'repeat' : 'repeat-outline';
  const cycleRepeat = () => {
    const next: Repeat = repeat === 'off' ? 'all' : repeat === 'all' ? 'one' : 'off';
    setRepeat(next);
    ui.toast(t(`media.repeat.${next}` as const));
  };

  const openQueue = () =>
    ui.sheet(
      (close) => (
        <GlassPanel>
          {items.map((it, i) => (
            <GlassListRow
              key={it.key + i}
              icon={i === index ? 'volume-high' : MEDIA_ICON[it.kind]}
              title={it.title}
              subtitle={it.durationMs ? formatDuration(it.durationMs) : undefined}
              selected={i === index}
              onPress={() => {
                go(i);
                close();
              }}
            />
          ))}
        </GlassPanel>
      ),
      { title: queue.title || t('media.queue'), fullHeight: true },
    );

  const pip = async () => {
    try {
      await viewRef.current?.startPictureInPicture();
    } catch (e) {
      ui.toast(errorMessage(e), 'error');
    }
  };

  /* ------------------------------------------------------------------ render */
  const end = effectiveEnd(item, durMs);
  const shown = scrub ?? posMs;
  const hasRange = end > item.startMs;
  const isVideo = item.kind === 'video';
  const isImage = item.kind === 'image';
  const subtitle = items.length > 1 ? `${index + 1} / ${items.length}${queue.title ? ' · ' + queue.title : ''}` : queue.title !== item.title ? queue.title : undefined;

  const stage = useMemo(() => {
    if (isVideo) {
      return (
        <VideoView
          ref={viewRef}
          player={player}
          style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: R.xl, overflow: 'hidden', backgroundColor: '#000' }}
          contentFit="contain"
          nativeControls={false}
          allowsPictureInPicture
          fullscreenOptions={{ enable: true }}
        />
      );
    }
    if (isImage) {
      return (
        <Image
          source={{ uri: item.uri }}
          resizeMode="contain"
          accessibilityLabel={item.title}
          style={{ width: '100%', aspectRatio: 16 / 10, borderRadius: R.xl, backgroundColor: colors.bgAlt }}
        />
      );
    }
    return (
      <GlassSurface radius={R.xl} level="thick" elevation="lg" style={{ alignSelf: 'center', width: '72%', aspectRatio: 1 }}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.lg }}>
          <Icon name="musical-notes" size={72} tone="accent" />
        </View>
      </GlassSurface>
    );
  }, [isVideo, isImage, item.uri, item.title, player, colors.bgAlt]);

  return (
    <Screen
      title={t('media.player')}
      subtitle={subtitle}
      back
      right={<GlassIconButton bare icon="list" accessibilityLabel={t('media.queue')} onPress={openQueue} />}
    >
      {stage}

      <View style={{ gap: spacing.xs }}>
        <Text variant="title" numberOfLines={3}>
          {item.title}
        </Text>
        {item.startMs > 0 || item.endMs > 0 ? (
          <Text variant="footnote" tone="secondary">
            {t('media.trimmed', { start: formatDuration(item.startMs), end: item.endMs ? formatDuration(item.endMs) : t('media.untilEnd') })}
          </Text>
        ) : null}
      </View>

      {status === 'error' ? (
        <GlassSurface radius={R.lg} tint={colors.danger + '22'}>
          <View style={{ padding: spacing.md, gap: spacing.sm }}>
            <Text variant="callout" tone="danger">
              {error ?? t('media.playbackError')}
            </Text>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <GlassButton size="sm" icon="refresh" title={t('common.retry')} onPress={() => go(index)} />
              {index < items.length - 1 ? <GlassButton size="sm" icon="play-skip-forward" title={t('media.skip')} onPress={() => go(index + 1)} /> : null}
            </View>
          </View>
        </GlassSurface>
      ) : null}

      <GlassSurface radius={R.xl} level="regular" elevation="md">
        <View style={{ padding: spacing.lg, gap: spacing.md }}>
          {!isImage ? (
            <View>
              <GlassSlider
                label={t('media.seek')}
                value={Math.min(Math.max(shown, item.startMs), Math.max(end, item.startMs + 1))}
                min={item.startMs}
                max={hasRange ? end : item.startMs + 1}
                step={0}
                onChange={(v) => setScrub(v)}
                onComplete={(v) => {
                  setScrub(null);
                  seekTo(v);
                }}
              />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text variant="caption" tone="secondary">
                  {formatDuration(Math.max(0, shown - item.startMs))}
                </Text>
                <Text variant="caption" tone="secondary">
                  {hasRange ? formatDuration(end - item.startMs) : '--:--'}
                </Text>
              </View>
            </View>
          ) : (
            <Text variant="footnote" tone="secondary" align="center">
              {t('media.imageAdvance', { seconds: Math.round((item.durationMs > 0 ? item.durationMs : IMAGE_MS) / 1000) })}
            </Text>
          )}

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <GlassIconButton icon="play-skip-back" accessibilityLabel={t('media.previous')} disabled={index === 0 && repeat !== 'all'} onPress={() => go(index === 0 ? items.length - 1 : index - 1)} />
            {!isImage ? (
              <GlassIconButton icon="play-back" accessibilityLabel={t('media.back10')} onPress={() => seekTo(posMs - 10000)} />
            ) : null}
            <PressableScale haptic onPress={toggle} accessibilityRole="button" accessibilityLabel={playing ? t('media.pause') : t('media.play')}>
              <GlassSurface radius={36} level="thick" fill="strong" tint={colors.accent} elevation="md">
                <View style={{ width: 72, height: 72, alignItems: 'center', justifyContent: 'center' }}>
                  {status === 'loading' && !isImage ? (
                    <Icon name="hourglass-outline" size={30} color={colors.accentText} />
                  ) : (
                    <Icon name={playing ? 'pause' : 'play'} size={32} color={colors.accentText} />
                  )}
                </View>
              </GlassSurface>
            </PressableScale>
            {!isImage ? (
              <GlassIconButton icon="play-forward" accessibilityLabel={t('media.forward10')} onPress={() => seekTo(posMs + 10000)} />
            ) : null}
            <GlassIconButton icon="play-skip-forward" accessibilityLabel={t('media.next')} disabled={index >= items.length - 1 && repeat !== 'all'} onPress={() => go(index >= items.length - 1 ? 0 : index + 1)} />
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <GlassButton size="sm" icon="speedometer-outline" title={`${rate}×`} disabled={isImage} onPress={(e) => speedMenu({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })} />
            <GlassButton
              size="sm"
              icon={repeatIcon}
              title={t(`media.repeat.${repeat}` as const)}
              onPress={cycleRepeat}
            />
            {isVideo && Platform.OS === 'android' ? <GlassButton size="sm" icon="albums-outline" title={t('media.pip')} onPress={() => void pip()} /> : null}
            {isVideo ? (
              <GlassButton size="sm" icon="expand-outline" title={t('media.fullscreen')} onPress={() => void viewRef.current?.enterFullscreen()} />
            ) : null}
          </View>
        </View>
      </GlassSurface>
    </Screen>
  );
}
