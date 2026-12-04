import "./style.css";
import "@fontsource/space-grotesk/latin-700.css";
import "@fontsource/space-grotesk/latin-ext-700.css";
import "@fontsource/space-grotesk/latin-400.css";
import "@fontsource/space-mono/latin-400.css";
import { Gamepad2, FlaskConical } from "lucide-react";
import Link from "next/link";
export const metadata = {
  title: "Piksel Arena · Gizemli Görsel",
  description:
    "Görselleri tanı, puan topla ve görüntü işleme tekniklerini keşfet.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>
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
                <Gamepad2 size={18} /> Oyun salonu
              </Link>
              <Link href="/lab">
                <FlaskConical size={17} /> Laboratuvar
              </Link>
            </nav>
          </div>
        </header>
        {children}
        <footer>
          <span className="footicon">▦</span> Piksel Arena{" "}
          <span className="footsep">/</span> Dijital Görüntü İşleme
        </footer>
      </body>
    </html>
  );
}
