// app/(tabs)/index.tsx
import * as DocumentPicker from "expo-document-picker";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Button,
  Easing,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import EditModal from "../components/EditModal";
import ProfileAvatar from "../components/ProfileAvatar";
import { useAppTheme } from "../context/ThemeContext";
import { generateBotReply } from "../utils/ai";
import {
  exportMessages,
  importMessagesFromFile,
  loadBotSettings,
  loadMessagesFromStorage,
  loadProfile,
  migrateSqliteToAsyncStorageIfNeeded,
  saveMessagesToStorage,
  saveProfile
} from "../utils/storage";

type Message = {
  id: number;
  message: string;
  sender: "me" | "bot" | "them";
  timestamp: string;
  edited?: boolean;
  editedAt?: string;
  reactions?: string[]; // simple array of emoji
};

const REACTIONS = ["❤️", "😂", "👍", "😮", "😢", "😡"];

function groupByDay(messages: Message[]) {
  const groups: { title: string; data: Message[] }[] = [];
  let map = new Map<string, Message[]>();
  messages.forEach((m) => {
    const d = new Date(m.id);
    const key = d.toLocaleDateString();
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(m);
  });
  for (const [k, arr] of map) {
    // sort inside group by id (time ascending)
    arr.sort((a, b) => a.id - b.id);
    groups.push({ title: k, data: arr });
  }
  // sort groups by date ascending
  groups.sort((a, b) => new Date(a.title).getTime() - new Date(b.title).getTime());
  return groups;
}

export default function ChatScreen() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [editVisible, setEditVisible] = useState(false);
  const [editing, setEditing] = useState<Message | null>(null);
  const [profile, setProfileState] = useState<{ name?: string; avatar?: string }>({});
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const scrollAnim = useRef(new Animated.Value(0)).current;

  const flatRef = useRef<FlatList<any> | null>(null);
  const router = useRouter();
  const { theme } = useAppTheme();

  useEffect(() => {
    (async () => {
      await migrateSqliteToAsyncStorageIfNeeded();
      await refresh();
      const p = await loadProfile();
      setProfileState(p);
    })();
  }, []);

  useEffect(() => {
    // animate show/hide
    Animated.timing(scrollAnim, {
      toValue: showScrollBtn ? 1 : 0,
      duration: 250,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: true,
    }).start();
  }, [showScrollBtn]);

  const refresh = async () => {
    const loaded = await loadMessagesFromStorage();
    setMessages(loaded);
    setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 100);
  };

  const persist = async (arr: Message[]) => {
    setMessages(arr);
    await saveMessagesToStorage(arr);
  };

  const send = async () => {
    if (!text.trim()) return;
    const m: Message = {
      id: Date.now(),
      message: text.trim(),
      sender: "me",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    const updated = [...messages, m];
    await persist(updated);
    setText("");
    setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 80);

    const botSettings = await loadBotSettings();
    if (botSettings?.enabled) {
      setTimeout(async () => {
        const replyText = await generateBotReply(m.message);
        const botMsg: Message = {
          id: Date.now() + 1,
          message: replyText,
          sender: "bot",
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };
        await persist([...updated, botMsg]);
      }, botSettings?.autoReplyDelayMs ?? 1200);
    }
  };

  const onLongPress = (item: Message) => {
    Alert.alert("Message actions", undefined, [
      {
        text: "React",
        onPress: () => showReactionPicker(item),
      },
      {
        text: "Edit",
        onPress: () => {
          setEditing(item);
          setEditVisible(true);
        },
      },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await persist(messages.filter((m) => m.id !== item.id));
        },
      },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const showReactionPicker = (item: Message) => {
    // simple action sheet using Alert + options for each emoji
    const options = REACTIONS.map((r) => ({
      text: r,
      onPress: async () => {
        const updated = messages.map((m) => {
          if (m.id === item.id) {
            const reactions = m.reactions ? [...m.reactions, r] : [r];
            return { ...m, reactions };
          }
          return m;
        });
        await persist(updated);
      },
    }));
    options.push({ text: "Remove all reactions", style: "destructive", onPress: async () => {
      const updated = messages.map((m) => (m.id === item.id ? { ...m, reactions: [] } : m));
      await persist(updated);
    }});
    options.push({ text: "Cancel", style: "cancel" });
    // show as alert options
    Alert.alert("React", undefined, options as any);
  };

  const saveEdit = async (newText: string) => {
    if (!editing) return;
    if (!newText) {
      await persist(messages.filter((m) => m.id !== editing.id));
    } else {
      const editedAt = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      await persist(messages.map((m) => (m.id === editing.id ? { ...m, message: newText, edited: true, editedAt } : m)));
    }
    setEditing(null);
    setEditVisible(false);
  };

  const clearAll = () => {
    Alert.alert("Clear chat", "Delete entire chat history?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await persist([]);
        },
      },
    ]);
  };

  const filtered = messages.filter((m) => (search.trim() === "" ? true : m.message.toLowerCase().includes(search.toLowerCase())));
  const groups = groupByDay(filtered);

  // handle file import similar to earlier
  const importBackup = async () => {
    try {
      if (Platform.OS === "web") {
        const picker = document.createElement("input") as HTMLInputElement;
        picker.type = "file";
        picker.accept = ".json,application/json";
        picker.onchange = async () => {
          if (!picker.files || !picker.files.length) return;
          const f = picker.files[0];
          const txt = await f.text();
          await importMessagesFromFile(txt);
          await refresh();
          Alert.alert("Import done");
        };
        picker.click();
        return;
      }
      const res = await DocumentPicker.getDocumentAsync({ type: "application/json" });
      if (res.type === "cancel") return;
      const uri = (res as any).uri ?? (res as any).assets?.[0]?.uri;
      if (!uri) return Alert.alert("Import failed", "Couldn't read file");
      const content = await (await fetch(uri)).text();
      await importMessagesFromFile(content);
      await refresh();
      Alert.alert("Import done");
    } catch (e) {
      Alert.alert("Import failed", String(e));
    }
  };

  // scroll handlers: detect if user scrolled up
  const onScroll = (ev: any) => {
    const offsetY = ev.nativeEvent.contentOffset.y;
    // if user scrolled up (offsetY < contentHeight - visibleHeight), show button
    // simpler heuristic: if offsetY < -100 (top negative on inverted lists) show button false/true
    // We'll show button if offsetY < 0 (scrolled up) – adjust per UX
    if (offsetY < 0) {
      // near bottom? hide
      setShowScrollBtn(false);
      return;
    }
    // show button if not at bottom — compute distance from bottom
    const layoutHeight = ev.nativeEvent.layoutMeasurement.height;
    const contentHeight = ev.nativeEvent.contentSize.height;
    const distanceFromBottom = contentHeight - (offsetY + layoutHeight);
    setShowScrollBtn(distanceFromBottom > 120); // show when > 120px from bottom
  };

  const scrollToBottom = () => {
    flatRef.current?.scrollToEnd({ animated: true });
  };

  // pick avatar properly
  const onPickAvatar = async (uri: string | null) => {
    try {
      await saveProfile({ avatar: uri });
      const p = await loadProfile();
      setProfileState(p);
    } catch (e) {
      console.warn("save avatar failed", e);
    }
  };

  const headerBg = theme === "dark" ? "#022" : "#075E54";
  const bg = theme === "dark" ? "#001212" : "#e6f3ea";

  return (
    <KeyboardAvoidingView behavior={Platform.select({ ios: "padding", android: undefined })} style={[styles.root, { backgroundColor: bg }]}>
      <View style={[styles.header, { backgroundColor: headerBg }]}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <ProfileAvatar uri={profile.avatar} size={40} onPick={onPickAvatar} />
          <View style={{ marginLeft: 10 }}>
            <Text style={[styles.title, theme === "dark" && { color: "#fff" }]}>{profile.name || "You"}</Text>
            <Text style={[styles.subtitle, theme === "dark" && { color: "#cde" }]}>{messages.length} messages</Text>
          </View>
        </View>

        <View style={{ flexDirection: "row", gap: 8 }}>
          <Button title="Settings" onPress={() => router.push("/settings")} />
          <Button title="Export" onPress={() => exportMessages()} />
          <Button title="Import" onPress={() => importBackup()} />
        </View>
      </View>

      <TextInput placeholder="Search messages..." style={[styles.search, theme === "dark" && { backgroundColor: "#123" }]} value={search} onChangeText={setSearch} />

      <FlatList
        ref={flatRef}
        data={groups}
        keyExtractor={(g) => g.title}
        onScroll={onScroll}
        scrollEventThrottle={100}
        renderItem={({ item }) => {
          return (
            <View>
              <View style={styles.dateHeader}>
                <Text style={styles.dateHeaderText}>{item.title}</Text>
              </View>
              {item.data.map((msg) => (
                <TouchableOpacity key={msg.id} onLongPress={() => onLongPress(msg)} activeOpacity={0.85}>
                  <View style={[styles.bubble, msg.sender === "me" ? styles.my : styles.their]}>
                    <Text style={styles.msg}>{msg.message}</Text>
                    <View style={{ flexDirection: "row", justifyContent: "flex-end", alignItems: "center" }}>
                      {msg.reactions?.length ? <Text style={{ marginRight: 8 }}>{msg.reactions.join(" ")}</Text> : null}
                      <Text style={styles.ts}>{msg.timestamp} {msg.edited ? "(edited)" : ""}</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          );
        }}
        contentContainerStyle={{ paddingVertical: 12 }}
      />

      <View style={styles.composerRow}>
        <TextInput style={styles.input} placeholder="Message" value={text} onChangeText={setText} multiline />
        <TouchableOpacity style={styles.fab} onPress={send}>
          <Text style={{ color: "#fff", fontWeight: "700" }}>Send</Text>
        </TouchableOpacity>
      </View>

      <View style={{ padding: 10 }}>
        <Button color="#d9534f" title="Clear Chat" onPress={clearAll} />
      </View>

      {/* Animated scroll-to-bottom */}
      <Animated.View
        pointerEvents={showScrollBtn ? "auto" : "none"}
        style={[
          {
            position: "absolute",
            right: 16,
            bottom: 120,
            transform: [
              {
                translateY: scrollAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [20, 0],
                }),
              },
              {
                scale: scrollAnim.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }),
              },
            ],
            opacity: scrollAnim,
          },
        ]}
      >
        <TouchableOpacity onPress={scrollToBottom} style={{ backgroundColor: "#25D366", padding: 12, borderRadius: 24 }}>
          <Text style={{ color: "#fff", fontWeight: "700" }}>↓</Text>
        </TouchableOpacity>
      </Animated.View>

      <EditModal visible={editVisible} initialText={editing?.message} onCancel={() => { setEditVisible(false); setEditing(null); }} onSave={saveEdit} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { padding: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { color: "#fff", fontWeight: "700" },
  subtitle: { color: "#d0f0de", fontSize: 12 },
  search: { margin: 10, padding: 8, borderRadius: 8, backgroundColor: "#fff" },
  dateHeader: { alignSelf: "center", backgroundColor: "#e2e2e2", padding: 6, borderRadius: 12, marginVertical: 8 },
  dateHeaderText: { fontSize: 12, color: "#333" },
  bubble: { marginVertical: 6, marginHorizontal: 12, padding: 10, borderRadius: 14, maxWidth: "80%" },
  my: { alignSelf: "flex-end", backgroundColor: "#DCF8C6" },
  their: { alignSelf: "flex-start", backgroundColor: "#fff" },
  msg: { fontSize: 16 },
  ts: { fontSize: 11, color: "#666", marginTop: 6, textAlign: "right" },
  composerRow: { borderTopWidth: 1, borderTopColor: "#ddd", padding: 8, flexDirection: "row", alignItems: "flex-end", gap: 8 },
  input: { flex: 1, minHeight: 40, maxHeight: 120, backgroundColor: "#fff", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
  fab: { backgroundColor: "#25D366", paddingVertical: 10, paddingHorizontal: 16, borderRadius: 20, marginLeft: 8, alignItems: "center", justifyContent: "center" },
});