import "./style.css";
import "@fontsource/space-grotesk/latin-700.css";
import "@fontsource/space-grotesk/latin-ext-700.css";
import "@fontsource/space-grotesk/latin-400.css";
import "@fontsource/space-mono/latin-400.css";
import { LanguageProvider } from "@/components/Language";
import { Shell } from "@/components/Shell";
export const metadata = {
  title: "Piksel Arena · Gizemli Görsel",
  description:
    "Görselleri tanı, puan topla ve görüntü işleme tekniklerini keşfet.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>
        <LanguageProvider>
          <Shell>{children}</Shell>
        </LanguageProvider>
      </body>
    </html>
  );
}
