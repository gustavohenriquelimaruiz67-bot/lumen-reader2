import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { GlassButton, GlassIconButton } from '@/components/glass/GlassButton';
import { GlassCard } from '@/components/glass/GlassCard';
import { useLive } from '@/db/events';
import { listNews, markNewsRead } from '@/db/misc';
import { useUI } from '@/components/glass/UIProvider';
import { assertHttpsUrl, errorMessage } from '@/services/network';
import { spacing } from '@/theme/tokens';
import { formatDate } from '@/utils/format';
import { useLang, useT } from '@/i18n';

export default function News() {
  const t = useT();
  const lang = useLang();
  const ui = useUI();
  const router = useRouter();
  const news = useLive(['news'], listNews);
  const list = news.data ?? [];
  const unread = list.filter((n) => !n.read).length;

  return (
    <Screen
      title={t('home.menu.news')}
      back
      right={
        unread ? (
          <GlassIconButton bare icon="checkmark-done" accessibilityLabel={t('home.markAllRead')} onPress={() => void markNewsRead()} />
        ) : undefined
      }
    >
      {news.loading && !news.data ? <LoadingView /> : null}
      {news.error ? <ErrorView error={news.error} onRetry={news.refresh} /> : null}
      {news.data && !list.length ? (
        <EmptyState
          icon="notifications-outline"
          title={t('home.newsEmptyTitle')}
          message={t('home.newsEmptyMessage')}
          actionLabel={t('home.menu.catalogs')}
          onAction={() => router.push('/catalog')}
        />
      ) : null}
      {list.map((n) => (
        <GlassCard
          key={n.id}
          padding={spacing.lg}
          onPress={() => void markNewsRead(n.id)}
          accessibilityLabel={n.title}
          contentStyle={{ gap: spacing.sm }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            {!n.read ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#0A84FF' }} /> : null}
            <Text variant="caption" tone="secondary">
              {formatDate(n.date, lang, { day: 'numeric', month: 'long', year: 'numeric' })}
            </Text>
          </View>
          <Text variant="headline">{n.title}</Text>
          {n.body ? (
            <Text variant="callout" tone="secondary">
              {n.body}
            </Text>
          ) : null}
          {n.url ? (
            <GlassButton
              size="sm"
              icon="open-outline"
              title={t('home.openLink')}
              onPress={() => {
                try {
                  void markNewsRead(n.id);
                  void WebBrowser.openBrowserAsync(assertHttpsUrl(n.url as string));
                } catch (e) {
                  ui.alert({ title: t('common.error'), message: errorMessage(e) });
                }
              }}
            />
          ) : null}
        </GlassCard>
      ))}
    </Screen>
  );
}
