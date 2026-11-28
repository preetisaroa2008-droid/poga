// ChatScreen.tsx
// The main screen: a list of chat bubbles, and a box at the bottom
// where you type to Poga.

import { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import MessageBubble from '../components/MessageBubble';
import { getPogaReply, Message, WELCOME_MESSAGE } from '../logic/pogaReplies';
import { colors } from '../theme';

// Makes a unique id for each message.
function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function ChatScreen() {
  // "State" is data that can change while the app runs.
  // When state changes, the screen redraws automatically.
  const [messages, setMessages] = useState<Message[]>([
    { id: 'welcome', text: WELCOME_MESSAGE, from: 'poga', time: Date.now() },
  ]);
  const [draft, setDraft] = useState(''); // what's typed in the box right now
  const [pogaIsTyping, setPogaIsTyping] = useState(false);

  // A handle on the list, so we can scroll it to the newest message.
  const listRef = useRef<FlatList<Message>>(null);

  // Remembers Poga's pending reply timer, so we can cancel it if the screen closes.
  const replyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (replyTimer.current) clearTimeout(replyTimer.current);
    };
  }, []);

  // Runs when you tap the send button.
  function handleSend() {
    const text = draft.trim();
    if (text === '') return; // don't send empty messages

    const userMessage: Message = { id: makeId(), text, from: 'user', time: Date.now() };
    setMessages((old) => [...old, userMessage]);
    setDraft('');

    // Pretend Poga is thinking for a moment, then reply.
    setPogaIsTyping(true);
    replyTimer.current = setTimeout(() => {
      const pogaMessage: Message = {
        id: makeId(),
        text: getPogaReply(text),
        from: 'poga',
        time: Date.now(),
      };
      setMessages((old) => [...old, pogaMessage]);
      setPogaIsTyping(false);
    }, 800);
  }

  const canSend = draft.trim() !== '';

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      {/* Header at the top */}
      <View style={styles.header}>
        <Text style={styles.avatar}>🌙</Text>
        <View>
          <Text style={styles.title}>Poga</Text>
          <Text style={styles.subtitle}>{pogaIsTyping ? 'typing…' : 'your AI friend'}</Text>
        </View>
      </View>

      {/* KeyboardAvoidingView pushes the typing box up when the keyboard opens. */}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* The list of messages */}
        <FlatList
          ref={listRef}
          style={styles.flex}
          contentContainerStyle={styles.listContent}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <MessageBubble message={item} />}
          // Whenever a new message arrives, scroll to the bottom.
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        />

        {/* The typing box and send button */}
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={draft}
            onChangeText={setDraft}
            placeholder="Talk to Poga…"
            placeholderTextColor={colors.subtleText}
            multiline
          />
          <Pressable
            onPress={handleSend}
            disabled={!canSend}
            style={[styles.sendButton, !canSend && styles.sendButtonDisabled]}
            accessibilityLabel="Send message"
          >
            <Text style={styles.sendIcon}>➤</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.header,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  avatar: { fontSize: 32 },
  title: { fontSize: 20, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 13, color: colors.subtleText },
  listContent: { paddingVertical: 12 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: 16,
    color: colors.text,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.userBubble,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: { opacity: 0.4 },
  sendIcon: { color: '#FFFFFF', fontSize: 18 },
});
