// MessageBubble.tsx
// Draws ONE chat bubble. Your messages sit on the right in purple,
// Poga's sit on the left in white.

import { StyleSheet, Text, View } from 'react-native';

import type { Message } from '../logic/pogaReplies';
import { colors } from '../theme';

type Props = {
  message: Message;
};

export default function MessageBubble({ message }: Props) {
  const isUser = message.from === 'user';

  // Turn the time into something like "9:41 PM".
  const timeLabel = new Date(message.time).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <View style={[styles.row, isUser ? styles.rowUser : styles.rowPoga]}>
      <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubblePoga]}>
        <Text style={[styles.text, isUser && styles.textUser]}>{message.text}</Text>
        <Text style={[styles.time, isUser && styles.timeUser]}>{timeLabel}</Text>
      </View>
    </View>
  );
}

// Styles are like CSS: they say how things look.
const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    marginVertical: 4,
    paddingHorizontal: 12,
  },
  rowUser: { justifyContent: 'flex-end' },
  rowPoga: { justifyContent: 'flex-start' },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
  },
  bubbleUser: {
    backgroundColor: colors.userBubble,
    borderBottomRightRadius: 6, // little "tail" corner
  },
  bubblePoga: {
    backgroundColor: colors.pogaBubble,
    borderBottomLeftRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  text: {
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
  },
  textUser: { color: colors.userText },
  time: {
    fontSize: 11,
    marginTop: 4,
    color: colors.subtleText,
    alignSelf: 'flex-end',
  },
  timeUser: { color: '#E4DCFF' },
});
