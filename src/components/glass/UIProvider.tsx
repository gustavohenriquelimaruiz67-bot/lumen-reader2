import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  BackHandler,
  Dimensions,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassSurface } from './GlassSurface';
import { GlassButton } from './GlassButton';
import { GlassInput } from './GlassInput';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/Icon';
import { useTheme } from '@/theme/ThemeProvider';
import { animation, dimensions, radius as R, spacing } from '@/theme/tokens';
import { useT } from '@/i18n';

/* ---------------------------------------------------------------- types */

export interface AlertAction {
  label: string;
  role?: 'default' | 'cancel' | 'destructive' | 'primary';
  onPress?: () => void | Promise<void>;
}

export interface MenuItem {
  label: string;
  icon?: IconName;
  destructive?: boolean;
  checked?: boolean;
  disabled?: boolean;
  /** Draws a separator above the item. */
  separator?: boolean;
  onPress: () => void;
}

export interface ChooseOption<T> {
  label: string;
  value: T;
  description?: string;
  icon?: IconName;
}

export interface UIApi {
  alert(o: { title: string; message?: string; actions?: AlertAction[] }): void;
  confirm(o: {
    title: string;
    message?: string;
    confirmLabel?: string;
    destructive?: boolean;
    onConfirm: () => void | Promise<void>;
  }): void;
  prompt(o: {
    title: string;
    message?: string;
    placeholder?: string;
    initial?: string;
    multiline?: boolean;
    submitLabel?: string;
    validate?: (v: string) => string | null;
    onSubmit: (v: string) => void | Promise<void>;
  }): void;
  /** `anchor` = window coordinates of the touch (pageX/pageY of the press event). */
  menu(items: MenuItem[], anchor?: { x: number; y: number }): void;
  sheet(render: (close: () => void) => React.ReactNode, o?: { title?: string; fullHeight?: boolean }): void;
  choose<T>(o: {
    title: string;
    options: ChooseOption<T>[];
    selected?: T;
    onSelect: (v: T) => void;
  }): void;
  toast(message: string, kind?: 'info' | 'success' | 'error'): void;
  dismissAll(): void;
}

const UIContext = createContext<UIApi | null>(null);

export function useUI(): UIApi {
  const ui = useContext(UIContext);
  if (!ui) throw new Error('useUI must be used inside <UIProvider>');
  return ui;
}

/* ------------------------------------------------------------ internals */

interface Entry {
  id: number;
  kind: 'dialog' | 'sheet' | 'menu';
  render: (close: () => void) => React.ReactNode;
  title?: string;
  anchor?: { x: number; y: number };
  fullHeight?: boolean;
}

interface ToastState {
  id: number;
  message: string;
  kind: 'info' | 'success' | 'error';
}

function Layer({
  entry,
  onRemove,
  registerClose,
}: {
  entry: Entry;
  onRemove: (id: number) => void;
  registerClose: (id: number, fn: () => void) => void;
}) {
  const { colors, isDark } = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const v = useRef(new Animated.Value(0)).current;
  const closing = useRef(false);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(v, { toValue: 0, duration: animation.fast, useNativeDriver: true }).start(() => onRemove(entry.id));
  }, [v, onRemove, entry.id]);

  useEffect(() => {
    registerClose(entry.id, close);
    Animated.spring(v, { toValue: 1, useNativeDriver: true, speed: 18, bounciness: 4 }).start();
  }, [v, entry.id, registerClose, close]);

  const win = Dimensions.get('window');
  const scrim = (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: isDark ? '#000' : '#0E1630', opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0, 0.38] }) },
      ]}
    />
  );

  let body: React.ReactNode;
  if (entry.kind === 'dialog') {
    body = (
      <KeyboardAvoidingView behavior="padding" style={styles.center} pointerEvents="box-none">
        <Animated.View
          style={{
            width: '88%',
            maxWidth: dimensions.dialogMaxWidth,
            opacity: v,
            transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }],
          }}
        >
          <GlassSurface radius={R.xl} level="thick" fill="strong" elevation="lg">
            <View style={{ padding: spacing.xl, gap: spacing.md }}>{entry.render(close)}</View>
          </GlassSurface>
        </Animated.View>
      </KeyboardAvoidingView>
    );
  } else if (entry.kind === 'sheet') {
    const maxH = win.height * (entry.fullHeight ? 0.94 : dimensions.sheetMaxHeight);
    body = (
      <View style={styles.bottom} pointerEvents="box-none">
        <Animated.View
          style={{
            width: '100%',
            maxWidth: dimensions.maxContentWidth,
            maxHeight: maxH,
            opacity: v,
            transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [win.height * 0.25, 0] }) }],
          }}
        >
          <GlassSurface corners={{ top: R.xl, bottom: 0 }} level="thick" fill="strong" elevation="lg" style={{ maxHeight: maxH }}>
            <View style={styles.grabberWrap}>
              <View style={[styles.grabber, { backgroundColor: colors.separator }]} />
            </View>
            {entry.title ? (
              <View style={styles.sheetTitle}>
                <Text variant="headline" style={{ flex: 1 }} numberOfLines={1}>
                  {entry.title}
                </Text>
                <PressableScale onPress={close} accessibilityLabel={t('common.close')} hitSlop={10}>
                  <Icon name="close-circle" size={26} tone="tertiary" />
                </PressableScale>
              </View>
            ) : null}
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: insets.bottom + spacing.lg, gap: spacing.md }}
            >
              {entry.render(close)}
            </ScrollView>
          </GlassSurface>
        </Animated.View>
      </View>
    );
  } else {
    const MENU_W = 248;
    const a = entry.anchor ?? { x: win.width - spacing.lg, y: insets.top + dimensions.headerHeight };
    const left = Math.max(spacing.md, Math.min(win.width - MENU_W - spacing.md, a.x - MENU_W + 24));
    const top = Math.max(insets.top + spacing.sm, Math.min(a.y + 8, win.height - 120));
    body = (
      <Animated.View
        style={{
          position: 'absolute',
          left,
          top,
          width: MENU_W,
          maxHeight: win.height - top - spacing.lg,
          opacity: v,
          transform: [
            { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) },
          ],
        }}
      >
        <GlassSurface radius={R.lg} level="thick" fill="strong" elevation="lg">
          <ScrollView bounces={false} contentContainerStyle={{ paddingVertical: spacing.xs }}>
            {entry.render(close)}
          </ScrollView>
        </GlassSurface>
      </Animated.View>
    );
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {scrim}
      <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel={t('common.close')} accessibilityRole="button" />
      {body}
    </View>
  );
}

function AlertBody({ o, close }: { o: { title: string; message?: string; actions?: AlertAction[] }; close: () => void }) {
  const t = useT();
  const actions = o.actions && o.actions.length ? o.actions : [{ label: t('common.ok'), role: 'primary' as const }];
  const [busy, setBusy] = useState<number | null>(null);
  return (
    <>
      <Text variant="title">{o.title}</Text>
      {o.message ? (
        <Text variant="body" tone="secondary">
          {o.message}
        </Text>
      ) : null}
      <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
        {actions.map((a, i) => (
          <GlassButton
            key={i}
            title={a.label}
            fullWidth
            loading={busy === i}
            variant={a.role === 'destructive' ? 'danger' : a.role === 'primary' ? 'primary' : a.role === 'cancel' ? 'plain' : 'glass'}
            onPress={async () => {
              try {
                setBusy(i);
                await a.onPress?.();
              } finally {
                setBusy(null);
                close();
              }
            }}
          />
        ))}
      </View>
    </>
  );
}

function PromptBody({
  o,
  close,
}: {
  o: {
    title: string;
    message?: string;
    placeholder?: string;
    initial?: string;
    multiline?: boolean;
    submitLabel?: string;
    validate?: (v: string) => string | null;
    onSubmit: (v: string) => void | Promise<void>;
  };
  close: () => void;
}) {
  const t = useT();
  const [value, setValue] = useState(o.initial ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const err = o.validate ? o.validate(value) : null;
    if (err) {
      setError(err);
      return;
    }
    try {
      setBusy(true);
      await o.onSubmit(value);
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Text variant="title">{o.title}</Text>
      {o.message ? (
        <Text variant="subhead" tone="secondary">
          {o.message}
        </Text>
      ) : null}
      <GlassInput
        autoFocus
        value={value}
        onChangeText={(v) => {
          setValue(v);
          setError(null);
        }}
        placeholder={o.placeholder}
        multiline={o.multiline}
        error={error}
        returnKeyType={o.multiline ? 'default' : 'done'}
        onSubmitEditing={o.multiline ? undefined : submit}
      />
      <View style={{ flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end', marginTop: spacing.xs }}>
        <GlassButton title={t('common.cancel')} variant="plain" onPress={close} />
        <GlassButton title={o.submitLabel ?? t('common.save')} variant="primary" loading={busy} onPress={submit} />
      </View>
    </>
  );
}

function MenuBody({ items, close }: { items: MenuItem[]; close: () => void }) {
  const { colors } = useTheme();
  return (
    <>
      {items.map((it, i) => (
        <View key={i}>
          {it.separator ? <View style={{ height: dimensions.hairline, backgroundColor: colors.separator, marginVertical: spacing.xs }} /> : null}
          <PressableScale
            scale={0.99}
            disabled={it.disabled}
            accessibilityRole="menuitem"
            accessibilityLabel={it.label}
            onPress={() => {
              close();
              // Run after the close animation starts so navigation feels instant.
              setTimeout(it.onPress, 0);
            }}
          >
            <View style={styles.menuRow}>
              {it.icon ? <Icon name={it.icon} size={19} color={it.destructive ? colors.danger : colors.text} /> : null}
              <Text variant="callout" tone={it.destructive ? 'danger' : 'primary'} style={{ flex: 1 }} numberOfLines={2}>
                {it.label}
              </Text>
              {it.checked ? <Icon name="checkmark" size={18} tone="accent" /> : null}
            </View>
          </PressableScale>
        </View>
      ))}
    </>
  );
}

function ChooseBody<T>({
  o,
  close,
}: {
  o: { options: ChooseOption<T>[]; selected?: T; onSelect: (v: T) => void };
  close: () => void;
}) {
  const { colors } = useTheme();
  return (
    <GlassSurface radius={R.lg} blur={false} fill="soft">
      {o.options.map((opt, i) => {
        const on = opt.value === o.selected;
        return (
          <View key={i}>
            <PressableScale
              scale={0.99}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={opt.label}
              onPress={() => {
                o.onSelect(opt.value);
                close();
              }}
            >
              <View style={[styles.chooseRow, on ? { backgroundColor: colors.accentSoft } : null]}>
                {opt.icon ? <Icon name={opt.icon} size={20} tone="accent" /> : null}
                <View style={{ flex: 1 }}>
                  <Text variant="callout">{opt.label}</Text>
                  {opt.description ? (
                    <Text variant="footnote" tone="secondary">
                      {opt.description}
                    </Text>
                  ) : null}
                </View>
                <Icon name={on ? 'radio-button-on' : 'radio-button-off'} size={22} tone={on ? 'accent' : 'tertiary'} />
              </View>
            </PressableScale>
            {i < o.options.length - 1 ? (
              <View style={{ height: dimensions.hairline, backgroundColor: colors.separator, marginLeft: spacing.lg }} />
            ) : null}
          </View>
        );
      })}
    </GlassSurface>
  );
}

function ToastView({ toast }: { toast: ToastState }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(v, { toValue: 1, useNativeDriver: true, speed: 18 }).start();
  }, [v, toast.id]);
  const icon: IconName = toast.kind === 'success' ? 'checkmark-circle' : toast.kind === 'error' ? 'alert-circle' : 'information-circle';
  const color = toast.kind === 'success' ? colors.success : toast.kind === 'error' ? colors.danger : colors.accent;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: spacing.lg,
        right: spacing.lg,
        bottom: insets.bottom + dimensions.tabBarHeight + spacing.xxl + spacing.lg,
        alignItems: 'center',
        opacity: v,
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }],
      }}
    >
      <GlassSurface radius={R.pill} level="thick" fill="dense" elevation="md" style={{ maxWidth: dimensions.dialogMaxWidth }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md }}>
          <Icon name={icon} size={20} color={color} />
          <Text variant="callout" style={{ flexShrink: 1 }} numberOfLines={3}>
            {toast.message}
          </Text>
        </View>
      </GlassSurface>
    </Animated.View>
  );
}

/* ------------------------------------------------------------ provider */

export function UIProvider({ children }: { children: React.ReactNode }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [toast, setToast] = useState<ToastState | null>(null);
  const seq = useRef(1);
  const closers = useRef(new Map<number, () => void>());
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const remove = useCallback((id: number) => {
    closers.current.delete(id);
    setEntries((e) => e.filter((x) => x.id !== id));
  }, []);
  const registerClose = useCallback((id: number, fn: () => void) => {
    closers.current.set(id, fn);
  }, []);

  const push = useCallback((e: Omit<Entry, 'id'>) => {
    const id = seq.current++;
    setEntries((list) => [...list, { ...e, id }]);
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const ids = Array.from(closers.current.keys());
      if (!ids.length) return false;
      closers.current.get(ids[ids.length - 1])?.();
      return true;
    });
    return () => sub.remove();
  }, []);

  const api = useMemo<UIApi>(
    () => ({
      alert: (o) => push({ kind: 'dialog', render: (close) => <AlertBody o={o} close={close} /> }),
      confirm: (o) =>
        push({
          kind: 'dialog',
          render: (close) => (
            <ConfirmBody o={o} close={close} />
          ),
        }),
      prompt: (o) => push({ kind: 'dialog', render: (close) => <PromptBody o={o} close={close} /> }),
      menu: (items, anchor) => push({ kind: 'menu', anchor, render: (close) => <MenuBody items={items} close={close} /> }),
      sheet: (render, o) => push({ kind: 'sheet', render, title: o?.title, fullHeight: o?.fullHeight }),
      choose: (o) =>
        push({
          kind: 'sheet',
          title: o.title,
          render: (close) => <ChooseBody o={o} close={close} />,
        }),
      toast: (message, kind = 'info') => {
        if (toastTimer.current) clearTimeout(toastTimer.current);
        setToast({ id: seq.current++, message, kind });
        toastTimer.current = setTimeout(() => setToast(null), 2600);
      },
      dismissAll: () => closers.current.forEach((fn) => fn()),
    }),
    [push],
  );

  return (
    <UIContext.Provider value={api}>
      <View style={{ flex: 1 }}>
        {children}
        {toast ? <ToastView toast={toast} /> : null}
        {entries.map((e) => (
          <Layer key={e.id} entry={e} onRemove={remove} registerClose={registerClose} />
        ))}
      </View>
    </UIContext.Provider>
  );
}

function ConfirmBody({
  o,
  close,
}: {
  o: {
    title: string;
    message?: string;
    confirmLabel?: string;
    destructive?: boolean;
    onConfirm: () => void | Promise<void>;
  };
  close: () => void;
}) {
  const t = useT();
  return (
    <AlertBody
      close={close}
      o={{
        title: o.title,
        message: o.message,
        actions: [
          {
            label: o.confirmLabel ?? t('common.continue'),
            role: o.destructive ? 'destructive' : 'primary',
            onPress: o.onConfirm,
          },
          { label: t('common.cancel'), role: 'cancel' },
        ],
      }}
    />
  );
}

const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  bottom: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end', alignItems: 'center' },
  grabberWrap: { alignItems: 'center', paddingTop: spacing.sm, paddingBottom: spacing.xs },
  grabber: { width: 40, height: 5, borderRadius: 3 },
  sheetTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    minHeight: 48,
    paddingVertical: spacing.sm,
  },
  chooseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: dimensions.rowMinHeight,
  },
});
