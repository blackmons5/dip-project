// Refresh the private image bank and its attribution ledger from the source files.
import sharp from "sharp";
import { writeFile } from "node:fs/promises";
import dataset from "../core/dataset.ts";
import clubPortraits from "./club-portraits.json" with { type: "json" };
const { groups } = dataset;
const headers = {
  "User-Agent": "PikselArena/1.0 (https://github.com/blackmons5/dip-project)",
};
async function get(url) {
  for (let n = 0; n < 4; n++) {
    const res = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(45000),
    });
    if (res.ok) return res;
    if (![429, 500, 502, 503, 504].includes(res.status) || n === 3)
      throw Error(res.status + " " + url);
    await new Promise((r) => setTimeout(r, 3000 * (n + 1)));
  }
}
const fileCache = new Map(),
  infoCache = new Map();
async function commons(title) {
  if (infoCache.has(title)) return infoCache.get(title);
  const u = new URL("https://commons.wikimedia.org/w/api.php");
  u.search = new URLSearchParams({
    action: "query",
    format: "json",
    titles: title,
    prop: "imageinfo",
    iiprop: "url|extmetadata",
    iiurlwidth: "600",
  });
  const result = await (await get(u)).json(),
    info = Object.values(result.query.pages)[0].imageinfo?.[0];
  if (!info) throw Error("Commons kaynağı bulunamadı: " + title);
  infoCache.set(title, info);
  return info;
}
const ids = [25, 1, 4, 7, 39, 150],
  credits = [];
const plain = (s) =>
  String(s || "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .replaceAll("&amp;", "&")
    .trim();
for (const [category, g] of groups.entries())
  for (const [idx, name] of g.names.entries()) {
    if (category === 0 || g.id === "bonus") {
      credits.push(
        "- **" + name + "** · Proje sahibi tarafından sağlanan portre.",
      );
      continue;
    }
    let url,
      source,
      artist,
      license,
      licenseUrl = "";
    if (category === 1) {
      url =
        "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/" +
        ids[idx] +
        ".png";
      source =
        "https://github.com/PokeAPI/sprites/blob/master/sprites/pokemon/other/official-artwork/" +
        ids[idx] +
        ".png";
      artist = "Pokémon / Nintendo / Creatures / GAME FREAK";
      license =
        "Resmî Pokémon çizimi. Karakter ve görsel hakları sahiplerine aittir.";
    } else if (clubPortraits[name]) {
      const portrait = clubPortraits[name];
      url = portrait.image;
      source = portrait.page;
      artist = portrait.club;
      license = "Resmî kulüp portresi. Tüm hakları saklıdır.";
    } else {
      const summary = await (
        await get(
          "https://en.wikipedia.org/api/rest_v1/page/summary/" +
            encodeURIComponent(name.replaceAll(" ", "_")),
        )
      ).json();
      const original = summary.originalimage?.source;
      if (!original) throw Error("Portre bulunamadı: " + name);
      const title =
        "File:" +
        decodeURIComponent(
          new URL(original).pathname
            .split("/")
            .at(original.includes("/thumb/") ? -2 : -1),
        );
      const info = await commons(title),
        m = info.extmetadata;
      url = info.thumburl || info.url;
      source = info.descriptionurl;
      artist = plain(m.Artist?.value);
      license = plain(m.LicenseShortName?.value);
      licenseUrl = m.LicenseUrl?.value || "";
    }
    if (!fileCache.has(url))
      fileCache.set(url, Buffer.from(await (await get(url)).arrayBuffer()));
    const buf = fileCache.get(url),
      pipeline = sharp(buf);
    await pipeline
      .resize({
        width: 420,
        height: 460,
        fit: "inside",
        withoutEnlargement: true,
      })
      .png({ palette: true, colours: 256 })
      .toFile("assets/" + g.id + "-" + idx + ".png");
    credits.push(
      "- **" +
        name +
        "** · " +
        artist +
        " · " +
        (licenseUrl ? "[" + license + "](" + licenseUrl + ")" : license) +
        " · [Kaynak](" +
        source +
        ")",
    );
    console.log(name);
  }
await writeFile(
  "GÖRSEL-KAYNAKLARI.md",
  "# Görsel kaynakları\n\nFotoğraflar oyun için küçültülüp PNG biçimine dönüştürüldü. Manifest portreleri proje sahibi tarafından sağlandı. Özgün yayıncı ve lisans bilgisi belirtilmedi. Oyun sırasında uygulanan görüntü işleme aşamaları türetilmiş gösterimlerdir. Her fotoğraf kendi kaynak lisansını korur. Pokémon fonu proje sahibi tarafından sağlandı ve altı Pokémon sorusunda kullanılıyor.\n\n" +
    credits.join("\n") +
    "\n",
);
