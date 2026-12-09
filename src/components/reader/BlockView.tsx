import React, { memo, useMemo } from 'react';
import { Pressable, Text as RNText, View } from 'react-native';
import { Icon } from '@/components/ui/Icon';
import { useTheme } from '@/theme/ThemeProvider';
import { bookmarkColors, markColors, radius as R, spacing } from '@/theme/tokens';
import type { ReaderStyle } from '@/hooks/useReaderStyle';
import type { Block } from '@/types';
import { useT } from '@/i18n';

export interface BlockViewProps {
  block: Block;
  rs: ReaderStyle;
  /** Highlight color index (0-5) or undefined. */
  mark?: number;
  selected: boolean;
  flash: boolean;
  hasNote: boolean;
  /** Bookmark slot (0-9) placed on this block. */
  bookmarkSlot?: number;
  query?: string;
  onPress: (b: Block) => void;
  onLongPress: (b: Block) => void;
  onNote: (b: Block) => void;
  onFootnotes: (b: Block) => void;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Text with the search query highlighted (case-insensitive). */
function Highlighted({ text, query, color }: { text: string; query?: string; color: string }) {
  const parts = useMemo(() => {
    if (!query || query.trim().length < 2) return null;
    return text.split(new RegExp(`(${escapeRe(query.trim())})`, 'ig'));
  }, [text, query]);
  if (!parts) return <>{text}</>;
  const q = query!.trim().toLowerCase();
  return (
    <>
      {parts.map((p, i) =>
        p.toLowerCase() === q ? (
          <RNText key={i} style={{ backgroundColor: color }}>
            {p}
          </RNText>
        ) : (
          p
        ),
      )}
    </>
  );
}

function BlockViewImpl({
  block,
  rs,
  mark,
  selected,
  flash,
  hasNote,
  bookmarkSlot,
  query,
  onPress,
  onLongPress,
  onNote,
  onFootnotes,
}: BlockViewProps) {
  const t = useT();
  const { colors, isDark } = useTheme();
  const markBg = mark != null ? (isDark ? markColors[mark]?.dark : markColors[mark]?.light) : undefined;
  const bg = selected ? colors.accentSoft : flash ? colors.accentSoft : markBg;
  const searchColor = isDark ? 'rgba(255,214,10,0.45)' : 'rgba(255,214,10,0.65)';
  const hasFootnotes = block.footnotes.length > 0;

  let content: React.ReactNode;
  switch (block.type) {
    case 'heading':
      content = (
        <RNText style={[rs.heading, { marginTop: spacing.md }]} accessibilityRole="header">
          <Highlighted text={block.text} query={query} color={searchColor} />
        </RNText>
      );
      break;
    case 'quote':
      content = (
        <View style={{ borderLeftWidth: 3, borderLeftColor: colors.accent, paddingLeft: spacing.md }}>
          <RNText style={rs.quote}>
            <Highlighted text={block.text} query={query} color={searchColor} />
          </RNText>
        </View>
      );
      break;
    case 'list':
      content = (
        <View style={{ gap: spacing.xs }}>
          {block.text.split('\n').map((line, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: spacing.sm }}>
              <RNText style={[rs.body, { color: colors.accent }]}>•</RNText>
              <RNText style={[rs.body, { flex: 1 }]}>
                <Highlighted text={line} query={query} color={searchColor} />
              </RNText>
            </View>
          ))}
        </View>
      );
      break;
    case 'verse':
      content = (
        <RNText style={rs.body}>
          {block.num != null ? <RNText style={rs.verseNum}>{block.num}&#8201;</RNText> : null}
          <Highlighted text={block.text} query={query} color={searchColor} />
        </RNText>
      );
      break;
    default:
      content = (
        <RNText style={rs.body}>
          <Highlighted text={block.text} query={query} color={searchColor} />
        </RNText>
      );
  }

  return (
    <Pressable
      onPress={() => onPress(block)}
      onLongPress={() => onLongPress(block)}
      delayLongPress={350}
      accessibilityRole="button"
      accessibilityLabel={block.text.slice(0, 80)}
      accessibilityState={{ selected }}
    >
      <View
        style={{
          borderRadius: R.sm,
          paddingHorizontal: spacing.sm,
          paddingVertical: block.type === 'heading' ? 2 : 3,
          backgroundColor: bg,
          borderWidth: selected ? 1 : 0,
          borderColor: colors.accent,
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: spacing.xs,
        }}
      >
        <View style={{ flex: 1 }}>{content}</View>
        {(hasNote || hasFootnotes || bookmarkSlot != null) && (
          <View style={{ alignItems: 'center', gap: 6, paddingTop: 4 }}>
            {bookmarkSlot != null ? <Icon name="bookmark" size={16} color={bookmarkColors[bookmarkSlot] ?? colors.accent} /> : null}
            {hasNote ? (
              <Pressable hitSlop={10} onPress={() => onNote(block)} accessibilityRole="button" accessibilityLabel={t('reader.openNote')}>
                <Icon name="create" size={16} tone="accent" />
              </Pressable>
            ) : null}
            {hasFootnotes ? (
              <Pressable hitSlop={10} onPress={() => onFootnotes(block)} accessibilityRole="button" accessibilityLabel={t('reader.footnotes')}>
                <Icon name="information-circle-outline" size={17} tone="secondary" />
              </Pressable>
            ) : null}
          </View>
        )}
      </View>
    </Pressable>
  );
}

export const BlockView = memo(BlockViewImpl);
