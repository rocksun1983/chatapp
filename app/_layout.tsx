import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React from "react";
import { ThemeProviderWrapper } from "./context/ThemeContext";

export default function RootLayout() {
  return (
    <ThemeProviderWrapper>
      <Stack
        screenOptions={{
          headerShown: false,   // ✅ HIDE ALL HEADERS INCLUDING (tab)/index
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="settings" />
      </Stack>

      <StatusBar style="auto" />
    </ThemeProviderWrapper>
  );
}