// app/components/ProfileAvatar.tsx
import * as ImagePicker from "expo-image-picker";
import React from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function ProfileAvatar({ uri, size = 64, onPick }: any) {
  const pick = async () => {
    const res = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!res.granted) return alert("Need permission");
    const p = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, aspect: [1, 1], quality: 0.7 });
    if (!p.cancelled) onPick?.(p.uri);
  };

  return (
    <TouchableOpacity onPress={pick} style={{ alignItems: "center" }}>
      {uri ? <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} /> : <View style={[styles.placeholder, { width: size, height: size, borderRadius: size / 2 }]}><Text style={styles.plus}>+</Text></View>}
      <Text style={{ fontSize: 12, marginTop: 6 }}>Change</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  placeholder: { backgroundColor: "#ddd", alignItems: "center", justifyContent: "center" },
  plus: { fontSize: 22, color: "#666" },
});