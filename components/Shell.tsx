"use client";
import { useLanguage } from "@/components/Language";
import { Gamepad2, FlaskConical } from "lucide-react";
import Link from "next/link";
import { LanguageMenu } from "./Language";
export function Shell({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage();
  return (
    <>
      <header>
        <div className="bar">
          <Link href="/" className="brand">
            <i className="brandmark">
              <b />
              <b />
              <b />
              <b />
            </i>
            Piksel<span>Arena</span>
          </Link>
          <nav>
            <Link href="/">
              <Gamepad2 size={18} /> {t("Oyun salonu")}
            </Link>
            <Link href="/lab">
              <FlaskConical size={17} /> {t("Laboratuvar")}
            </Link>
            <LanguageMenu />
          </nav>
        </div>
      </header>
      {children}
      <footer>
        <span className="footicon">▦</span> Piksel Arena{" "}
        <span className="footsep">/</span> {t("Dijital Görüntü İşleme")}
      </footer>
    </>
  );
}
