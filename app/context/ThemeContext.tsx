// app/context/ThemeContext.tsx
import React, { createContext, useContext, useEffect, useState } from "react";
import { loadTheme, saveTheme } from "../utils/storage";

type ThemeType = "light" | "blue";

type ThemeContextValue = {
  theme: ThemeType;
  setTheme: (t: ThemeType) => void;
};

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProviderWrapper({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeType>("light");

  useEffect(() => {
    (async () => {
      const t = await loadTheme();
      if (t === "dark" || t === "light") setThemeState(t);
      else setThemeState("light");
    })();
  }, []);

  const setTheme = (t: ThemeType) => {
    setThemeState(t);
    saveTheme(t).catch((e) => console.warn("saveTheme failed", e));
  };

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useAppTheme must be used inside ThemeProviderWrapper");
  return ctx;
}