// app/utils/storage.ts
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Alert, Platform } from "react-native";

export const MESSAGES_KEY = "messages";
export const PROFILE_KEY = "profile";
export const THEME_KEY = "theme";
export const BOT_SETTINGS_KEY = "botSettings";

export async function loadMessagesFromStorage() {
  try {
    const j = await AsyncStorage.getItem(MESSAGES_KEY);
    return j ? JSON.parse(j) : [];
  } catch (e) { console.warn(e); return []; }
}

export async function saveMessagesToStorage(messages: any[]) {
  try { await AsyncStorage.setItem(MESSAGES_KEY, JSON.stringify(messages)); } catch (e) { console.warn(e); }
}

export async function loadProfile() {
  try { const j = await AsyncStorage.getItem(PROFILE_KEY); return j ? JSON.parse(j) : { name: "You", avatar: null }; } catch { return { name: "You", avatar: null }; }
}
export async function saveProfile(profile: any) { try { const cur = await loadProfile(); await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify({ ...cur, ...profile })); } catch (e) { console.warn(e); } }

export async function loadTheme() { try { const t = await AsyncStorage.getItem(THEME_KEY); return t as "light" | "dark" | null; } catch { return null; } }
export async function saveTheme(theme: "light"|"dark") { try { await AsyncStorage.setItem(THEME_KEY, theme); } catch { } }

export async function loadBotSettings() { try { const j = await AsyncStorage.getItem(BOT_SETTINGS_KEY); return j ? JSON.parse(j) : { enabled: true, autoReplyDelayMs: 1200, useExternalAI: false, aiApiKey: null }; } catch { return { enabled: true, autoReplyDelayMs: 1200, useExternalAI: false, aiApiKey: null }; } }
export async function saveBotSettings(s: any) { try { await AsyncStorage.setItem(BOT_SETTINGS_KEY, JSON.stringify(s)); } catch (e) { console.warn(e); } }

// migration from expo-sqlite (native only and only if no messages stored)
export async function migrateSqliteToAsyncStorageIfNeeded() {
  try {
    const existing = await loadMessagesFromStorage();
    if (existing && existing.length > 0) return;
    if (Platform.OS === "web") return;

    let SQLite;
    try { SQLite = require("expo-sqlite"); } catch { return; }
    if (!SQLite?.openDatabase) return;

    const db = SQLite.openDatabase("chat.db");
    db.transaction((tx) => {
      tx.executeSql("SELECT * FROM messages ORDER BY id ASC;", [], async (_, res) => {
        const rows = res.rows ? res.rows._array : [];
        if (!rows || rows.length === 0) return;
        const migrated = rows.map((r: any) => ({
          id: r.id ?? Date.now() + Math.floor(Math.random() * 1000),
          message: r.message ?? "",
          sender: r.sender ?? "them",
          timestamp: r.timestamp ?? new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        }));
        await saveMessagesToStorage(migrated);
        Alert.alert("Migration complete", `Migrated ${migrated.length} messages.`);
      }, (_, err) => { console.warn("sqlite read failed", err); return true; });
    });
  } catch (e) { console.warn(e); }
}

export async function exportMessages() {
  const messages = await loadMessagesFromStorage();
  const json = JSON.stringify({ exportedAt: new Date().toISOString(), messages }, null, 2);
  if (Platform.OS === "web") {
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chat-backup-${new Date().toISOString()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }
  const path = `${FileSystem.documentDirectory}chat-backup-${Date.now()}.json`;
  await FileSystem.writeAsStringAsync(path, json, { encoding: FileSystem.EncodingType.UTF8 });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(path);
  } else {
    Alert.alert("Export saved", path);
  }
}

export async function importMessagesFromFile(content: string) {
  const parsed = JSON.parse(content);
  if (!parsed?.messages) throw new Error("Invalid backup");
  const existing = await loadMessagesFromStorage();
  const existingIds = new Set(existing.map((m:any) => m.id));
  const normalized = parsed.messages.map((m:any) => ({ ...m, id: existingIds.has(m.id) ? Date.now() + Math.floor(Math.random() * 100000) : m.id }));
  const merged = [...existing, ...normalized];
  await saveMessagesToStorage(merged);
  return merged;
}