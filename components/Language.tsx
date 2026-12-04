"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { english } from "@/core/english";
type Locale = "tr" | "en";
const LanguageContext = createContext<Locale>("tr");
export function useLanguage() {
  const locale = useContext(LanguageContext);
  return {
    locale,
    t: (source: string) =>
      locale === "en" ? (english[source] ?? source) : source,
  };
}
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, change] = useState<Locale>("tr");
  useEffect(() => {
    try {
      if (localStorage.getItem("piksel-language") === "en") change("en");
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale;
    const title = "Piksel Arena · Gizemli Görsel";
    const description =
      "Görselleri tanı, puan topla ve görüntü işleme tekniklerini keşfet.";
    document.title = locale === "en" ? english[title] : title;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute(
        "content",
        locale === "en" ? english[description] : description,
      );
  }, [locale]);
  function select(value: Locale) {
    change(value);
    try {
      localStorage.setItem("piksel-language", value);
    } catch {}
  }
  return (
    <LanguageContext.Provider value={locale}>
      <LanguageSetter.Provider value={select}>
        {children}
      </LanguageSetter.Provider>
    </LanguageContext.Provider>
  );
}
const LanguageSetter = createContext<(locale: Locale) => void>(() => {});
export function LanguageMenu() {
  const { locale } = useLanguage();
  const select = useContext(LanguageSetter);
  return (
    <select
      className="language-menu"
      aria-label={locale === "tr" ? "Dil" : "Language"}
      value={locale}
      onChange={(e) => select(e.target.value as Locale)}
    >
      <option value="tr" lang="tr">
        Türkçe
      </option>
      <option value="en" lang="en">
        English
      </option>
    </select>
  );
}
