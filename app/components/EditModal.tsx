// app/components/EditModal.tsx
import React, { useEffect, useState } from "react";
import { Button, Modal, StyleSheet, Text, TextInput, View } from "react-native";

export default function EditModal({ visible, initialText = "", onCancel, onSave }: any) {
  const [v, setV] = useState(initialText);
  useEffect(() => setV(initialText), [initialText, visible]);
  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>Edit Message</Text>
          <TextInput value={v} onChangeText={setV} style={styles.input} multiline />
          <View style={styles.row}>
            <Button title="Cancel" onPress={onCancel} />
            <Button title="Save" onPress={() => onSave(v.trim())} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "center", padding: 16 },
  card: { backgroundColor: "#fff", padding: 12, borderRadius: 8 },
  title: { fontWeight: "700", marginBottom: 8 },
  input: { minHeight: 80, borderWidth: 1, borderColor: "#ddd", borderRadius: 6, padding: 8, textAlignVertical: "top" },
  row: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
});