import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { ErrorView, LoadingView } from '@/components/ui/States';
import { GlassButton, GlassIconButton } from '@/components/glass/GlassButton';
import { GlassCard } from '@/components/glass/GlassCard';
import { GlassChip } from '@/components/glass/GlassControls';
import { GlassInput } from '@/components/glass/GlassInput';
import { useUI } from '@/components/glass/UIProvider';
import { pickTags } from '@/components/domain/pickers';
import { useLive } from '@/db/events';
import { noteLabels } from '@/db/noteLabels';
import { createNote, deleteNote, getNote, listTags, updateNote } from '@/db/user';
import { errorMessage } from '@/services/network';
import { shareText } from '@/services/share';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, markColors, spacing } from '@/theme/tokens';
import type { Location } from '@/types';
import { formatDate } from '@/utils/format';
import { param, readerHref } from '@/utils/nav';
import { useLang, useT } from '@/i18n';
import type { Key } from '@/i18n';

interface Form {
  title: string;
  content: string;
  color: number;
  tagIds: number[];
}

const snapshot = (f: Form) => JSON.stringify({ ...f, tagIds: [...f.tagIds].sort((a, b) => a - b) });

export default function NoteEditor() {
  const t = useT();
  const lang = useLang();
  const ui = useUI();
  const router = useRouter();
  const navigation = useNavigation();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ id: string; pubId?: string; docKey?: string; blockIdx?: string; ref?: string; quote?: string }>();
  const idParam = param(params.id) ?? 'new';
  const noteId = idParam === 'new' || Number.isNaN(Number(idParam)) ? null : Number(idParam);
  const isNew = noteId == null;
  const quote = param(params.quote);
  const refLabel = param(params.ref);

  const existing = useLive(['notes', 'tags'], () => (noteId != null ? getNote(noteId) : Promise.resolve(null)), [noteId]);
  const tags = useLive(['tags'], listTags);

  const [form, setForm] = useState<Form>(() => ({ title: refLabel ?? '', content: '', color: 0, tagIds: [] }));
  const [loc, setLoc] = useState<Location | null>(() => {
    const pubId = param(params.pubId);
    const docKey = param(params.docKey);
    if (!pubId || !docKey) return null;
    const b = param(params.blockIdx);
    return { pubId, docKey, blockIdx: b != null && !Number.isNaN(Number(b)) ? Number(b) : null };
  });
  const [label, setLabel] = useState<string | undefined>(refLabel);
  const [saving, setSaving] = useState(false);
  const initial = useRef<string>(snapshot(form));
  const loaded = useRef(isNew);
  const leaving = useRef(false);

  // Load the stored note once.
  useEffect(() => {
    const n = existing.data;
    if (!n || loaded.current) return;
    loaded.current = true;
    const f: Form = { title: n.title, content: n.content, color: n.color, tagIds: (n.tags ?? []).map((x) => x.id) };
    initial.current = snapshot(f);
    setForm(f);
    if (n.pubId && n.docKey) {
      setLoc({ pubId: n.pubId, docKey: n.docKey, blockIdx: n.blockIdx ?? null });
      void noteLabels([n]).then((m) => setLabel(m[n.id]));
    }
  }, [existing.data]);

  const dirty = loaded.current && snapshot(form) !== initial.current;

  // Ask before discarding unsaved changes (header back, system back, gesture).
  useEffect(() => {
    const sub = navigation.addListener('beforeRemove', (e) => {
      if (leaving.current || !dirty) return;
      e.preventDefault();
      ui.confirm({
        title: t('personal.discardTitle'),
        message: t('personal.discardMessage'),
        confirmLabel: t('personal.discard'),
        destructive: true,
        onConfirm: () => {
          leaving.current = true;
          navigation.dispatch(e.data.action);
        },
      });
    });
    return sub;
  }, [navigation, dirty, ui, t]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const tagById = useMemo(() => new Map((tags.data ?? []).map((x) => [x.id, x] as const)), [tags.data]);

  const close = () => {
    leaving.current = true;
    router.back();
  };

  const save = async () => {
    if (!form.title.trim() && !form.content.trim()) {
      ui.toast(t('personal.noteEmpty'), 'error');
      return;
    }
    setSaving(true);
    try {
      if (noteId == null) {
        await createNote({ loc, title: form.title.trim(), content: form.content, color: form.color, tagIds: form.tagIds });
      } else {
        await updateNote(noteId, { title: form.title.trim(), content: form.content, color: form.color, tagIds: form.tagIds });
      }
      ui.toast(t('personal.noteSaved'), 'success');
      close();
    } catch (e) {
      ui.alert({ title: t('common.error'), message: errorMessage(e) });
    } finally {
      setSaving(false);
    }
  };

  if (!isNew && existing.loading && !existing.data) {
    return (
      <Screen title={t('personal.editNote')} back>
        <LoadingView />
      </Screen>
    );
  }
  if (existing.error) {
    return (
      <Screen title={t('personal.editNote')} back>
        <ErrorView error={existing.error} onRetry={existing.refresh} />
      </Screen>
    );
  }
  if (!isNew && !existing.data && !existing.loading) {
    return (
      <Screen title={t('common.notFound')} back>
        <ErrorView error={t('personal.noteMissing')} onRetry={close} />
      </Screen>
    );
  }

  return (
    <Screen
      title={isNew ? t('personal.newNote') : t('personal.editNote')}
      subtitle={existing.data ? formatDate(existing.data.updatedAt, lang, { day: 'numeric', month: 'short', year: 'numeric' }) : undefined}
      back
      keyboard
      right={
        <>
          {!isNew ? (
            <GlassIconButton
              bare
              icon="share-outline"
              accessibilityLabel={t('common.share')}
              onPress={() => void shareText([form.title, form.content].filter(Boolean).join('\n\n'), form.title || undefined)}
            />
          ) : null}
          {!isNew ? (
            <GlassIconButton
              bare
              icon="trash-outline"
              accessibilityLabel={t('common.delete')}
              onPress={() =>
                ui.confirm({
                  title: t('common.confirmDelete', { name: form.title || t('common.untitled') }),
                  message: t('common.cannotUndo'),
                  confirmLabel: t('common.delete'),
                  destructive: true,
                  onConfirm: async () => {
                    await deleteNote(noteId as number);
                    close();
                  },
                })
              }
            />
          ) : null}
          <GlassIconButton bare icon="checkmark" active={dirty || isNew} accessibilityLabel={t('common.save')} onPress={() => void save()} />
        </>
      }
    >
      {loc && label ? (
        <GlassCard
          padding={spacing.md}
          onPress={() => router.push(readerHref(loc.pubId, loc.docKey, { block: loc.blockIdx ?? undefined }))}
          accessibilityLabel={label}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <Icon name="book-outline" size={20} tone="accent" />
            <View style={{ flex: 1 }}>
              <Text variant="caption" tone="secondary">
                {t('personal.attachedTo')}
              </Text>
              <Text variant="callout" weight="600" numberOfLines={2}>
                {label}
              </Text>
            </View>
            <Icon name="chevron-forward" size={18} tone="tertiary" />
          </View>
        </GlassCard>
      ) : null}

      {isNew && quote ? (
        <GlassCard padding={spacing.md} contentStyle={{ gap: spacing.sm }}>
          <Text variant="body" style={{ fontFamily: fonts.serif, fontStyle: 'italic' }} numberOfLines={6}>
            “{quote}”
          </Text>
          <GlassButton
            size="sm"
            icon="arrow-down-circle-outline"
            title={t('personal.insertQuote')}
            onPress={() => set('content', (form.content ? form.content + '\n\n' : '') + `“${quote}”`)}
          />
        </GlassCard>
      ) : null}

      <GlassInput label={t('personal.noteTitle')} value={form.title} onChangeText={(v) => set('title', v)} placeholder={t('personal.noteTitlePlaceholder')} maxLength={160} />

      <GlassInput
        label={t('personal.noteContent')}
        value={form.content}
        onChangeText={(v) => set('content', v)}
        placeholder={t('personal.noteContentPlaceholder')}
        multiline
        minHeight={220}
        textAlignVertical="top"
      />

      <View style={{ gap: spacing.sm }}>
        <Text variant="footnote" tone="secondary">
          {t('personal.color')}
        </Text>
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          {markColors.map((c) => (
            <PressableScale
              key={c.id}
              haptic
              onPress={() => set('color', c.id)}
              accessibilityRole="button"
              accessibilityLabel={t(`color.${c.name}` as Key)}
              accessibilityState={{ selected: form.color === c.id }}
            >
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 19,
                  backgroundColor: c.solid,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: form.color === c.id ? 3 : 1,
                  borderColor: form.color === c.id ? colors.text : 'rgba(255,255,255,0.4)',
                }}
              >
                {form.color === c.id ? <Icon name="checkmark" size={18} color="#FFFFFF" /> : null}
              </View>
            </PressableScale>
          ))}
        </View>
      </View>

      <View style={{ gap: spacing.sm }}>
        <Text variant="footnote" tone="secondary">
          {t('personal.tags')}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {form.tagIds.map((id) => (
            <GlassChip key={id} label={tagById.get(id)?.name ?? '…'} icon="pricetag" selected onPress={() => set('tagIds', form.tagIds.filter((x) => x !== id))} />
          ))}
          <GlassChip label={t('personal.editTags')} icon="add" onPress={() => pickTags(ui, form.tagIds, (ids) => set('tagIds', ids))} />
        </View>
      </View>

      <GlassButton variant="primary" size="lg" fullWidth icon="checkmark" title={t('common.save')} loading={saving} onPress={() => void save()} />
    </Screen>
  );
}
