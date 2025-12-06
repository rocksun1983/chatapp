// app/settings.tsx
import * as DocumentPicker from "expo-document-picker";
import React, { useEffect, useState } from "react";
import { Alert, Button, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import ProfileAvatar from "./components/ProfileAvatar";
import { useAppTheme } from "./context/ThemeContext";
import {
  exportMessages,
  importMessagesFromFile,
  loadBotSettings,
  loadProfile,
  loadTheme,
  saveBotSettings,
  saveProfile,
  saveTheme,
} from "./utils/storage";

export default function SettingsScreen() {
  const [profile, setProfile] = useState<{ name?: string; avatar?: string }>({ name: "You", avatar: null });
  const [botSettings, setBotSettings] = useState<any>({ enabled: true, autoReplyDelayMs: 1200, useExternalAI: false });
  const { theme, setTheme } = useAppTheme();

  useEffect(() => {
    (async () => {
      const p = await loadProfile();
      setProfile(p || { name: "You", avatar: null });
      const b = await loadBotSettings();
      setBotSettings(b);
      const t = await loadTheme();
      if (t) setTheme(t);
    })();
  }, []);

  const onPickAvatar = async (uri: string | null) => {
    await saveProfile({ avatar: uri });
    setProfile((cur) => ({ ...cur, avatar: uri }));
    Alert.alert("Avatar saved");
  };

  const saveName = async () => {
    await saveProfile({ name: profile.name });
    Alert.alert("Saved name");
  };

  const toggleBot = async (val: boolean) => {
    const n = { ...botSettings, enabled: val };
    setBotSettings(n);
    await saveBotSettings(n);
    Alert.alert("Bot settings saved");
  };

  const setDelay = async (val: number) => {
    const n = { ...botSettings, autoReplyDelayMs: val };
    setBotSettings(n);
    await saveBotSettings(n);
  };

  const toggleTheme = async (val: boolean) => {
    const t = val ? "dark" : "light";
    setTheme(t); // immediate re-render via ThemeContext
    await saveTheme(t);
  };

  const doExport = async () => {
    try {
      await exportMessages();
    } catch (e) {
      Alert.alert("Export failed", String(e));
    }
  };

  const doImport = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: "application/json" });
      if (res.type === "cancel") return;
      const uri = (res as any).uri ?? (res as any).assets?.[0]?.uri;
      if (!uri) return Alert.alert("Import failed", "Could not read file URI");
      const content = await (await fetch(uri)).text();
      await importMessagesFromFile(content);
      Alert.alert("Import complete");
    } catch (e) {
      Alert.alert("Import failed", String(e));
    }
  };

  return (
    <View style={[styles.container, theme === "dark" && styles.containerDark]}>
      <Text style={[styles.heading, theme === "dark" && styles.headingDark]}>Profile</Text>
      <ProfileAvatar uri={profile.avatar} size={96} onPick={onPickAvatar} />
      <TextInput
        style={[styles.input, theme === "dark" && styles.inputDark]}
        placeholder="Your name"
        value={profile.name}
        onChangeText={(t) => setProfile((p) => ({ ...p, name: t }))}
      />
      <Button title="Save name" onPress={saveName} />

      <View style={{ height: 20 }} />

      <Text style={[styles.heading, theme === "dark" && styles.headingDark]}>Auto-reply Bot</Text>
      <View style={styles.row}>
        <Text style={theme === "dark" ? styles.textDark : undefined}>Enabled</Text>
        <Switch value={!!botSettings.enabled} onValueChange={toggleBot} />
      </View>

      <View style={{ height: 12 }} />
      <Text style={[styles.small, theme === "dark" && styles.textDark]}>Auto-reply delay (ms)</Text>
      <TextInput
        style={[styles.input, theme === "dark" && styles.inputDark]}
        value={String(botSettings.autoReplyDelayMs ?? 1200)}
        onChangeText={(v) => setDelay(Number(v) || 1200)}
        keyboardType="numeric"
      />

      <View style={{ height: 20 }} />

      <Text style={[styles.heading, theme === "dark" && styles.headingDark]}>Theme</Text>
      <View style={styles.row}>
        <Text style={theme === "dark" ? styles.textDark : undefined}>Dark</Text>
        <Switch value={theme === "dark"} onValueChange={toggleTheme} />
      </View>

      <View style={{ height: 20 }} />
      <Text style={[styles.heading, theme === "dark" && styles.headingDark]}>Backup</Text>
      <Button title="Export backup" onPress={doExport} />
      <View style={{ height: 8 }} />
      <Button title="Import backup" onPress={doImport} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: "#fff" },
  containerDark: { backgroundColor: "#0b1a1a" },
  heading: { fontSize: 16, fontWeight: "700", marginBottom: 8 },
  headingDark: { color: "#fff" },
  input: { borderWidth: 1, borderColor: "#ddd", padding: 8, borderRadius: 8, marginBottom: 8, backgroundColor: "#fff" },
  inputDark: { backgroundColor: "#122222", color: "#fff", borderColor: "#234" },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  small: { fontSize: 13, marginBottom: 6 },
  textDark: { color: "#e6f3ea" },
});