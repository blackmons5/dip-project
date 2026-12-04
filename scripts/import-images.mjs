// Refresh the private image bank and its attribution ledger from the source files.
import sharp from "sharp";
import { writeFile } from "node:fs/promises";
import dataset from "../core/dataset.ts";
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
const crops = [
  [171, 116, 91, 118],
  [580, 52, 118, 153],
  [480, 69, 105, 136],
  [319, 120, 85, 110],
  [246, 117, 84, 109],
  [390, 112, 88, 114],
];
const ids = [25, 1, 4, 7, 39, 133],
  credits = [];
const plain = (s) =>
  String(s || "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .replaceAll("&amp;", "&")
    .trim();
for (const [category, g] of groups.entries())
  for (const [idx, name] of g.names.entries()) {
    let url,
      source,
      artist,
      license,
      licenseUrl = "",
      crop;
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
    } else {
      let title = "File:Manifest Bursa 050626.jpg";
      if (category !== 0) {
        const summary = await (
          await get(
            "https://en.wikipedia.org/api/rest_v1/page/summary/" +
              encodeURIComponent(name.replaceAll(" ", "_")),
          )
        ).json();
        const original = summary.originalimage?.source;
        if (!original) throw Error("Portre bulunamadı: " + name);
        title =
          "File:" +
          decodeURIComponent(
            new URL(original).pathname
              .split("/")
              .at(original.includes("/thumb/") ? -2 : -1),
          );
      }
      const info = await commons(title),
        m = info.extmetadata;
      url = category === 0 ? info.url : info.thumburl || info.url;
      source = info.descriptionurl;
      artist = plain(m.Artist?.value);
      license = plain(m.LicenseShortName?.value);
      licenseUrl = m.LicenseUrl?.value || "";
      if (category === 0) crop = crops[idx];
    }
    if (!fileCache.has(url))
      fileCache.set(url, Buffer.from(await (await get(url)).arrayBuffer()));
    const buf = fileCache.get(url),
      pipeline = sharp(buf);
    if (crop) {
      const scale = (await pipeline.metadata()).width / 850;
      const [left, top, width, height] = crop.map((x) => Math.round(x * scale));
      pipeline.extract({ left, top, width, height });
    }
    await pipeline
      .resize({
        width: 420,
        height: 460,
        fit: "inside",
        withoutEnlargement: true,
      })
      .png({ palette: true, colours: 256 })
      .toFile("assets/" + g.kind + "-" + idx + ".png");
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
  "# Görsel kaynakları\n\nFotoğraflar oyun için küçültülüp PNG biçimine dönüştürüldü. Manifest portreleri Bursa konser karesinden kırpıldı. Üye sırası [grup maddesindeki fotoğraf açıklamasına](https://tr.wikipedia.org/wiki/Manifest_(m%C3%BCzik_grubu)) dayanır. Oyun sırasında uygulanan görüntü işleme aşamaları türetilmiş gösterimlerdir. Her fotoğraf kendi kaynak lisansını korur.\n\n" +
    credits.join("\n") +
    "\n",
);
