export const groups = [
  {
    title: "Manifest",
    id: "blur",
    method: "Gauss bulanıklaştırma",
    kind: "blur",
    names: [
      "Hilal Yelekçi",
      "Lidya Pınar",
      "Mina Solak",
      "Sueda Uluca",
      "Zeynep Sude Oktay",
      "Esin Bahat",
    ],
  },
  {
    title: "Pokémon",
    id: "threshold",
    method: "Eşikleme",
    kind: "threshold",
    names: [
      "Pikachu",
      "Bulbasaur",
      "Charmander",
      "Squirtle",
      "Jigglypuff",
      "Mewtwo",
    ],
  },
  {
    title: "Futbolcular",
    id: "pixel",
    method: "Pikselleştirme",
    kind: "pixel",
    names: [
      "Lionel Messi",
      "Cristiano Ronaldo",
      "Kylian Mbappé",
      "Mason Greenwood",
      "Mohamed Salah",
      "Arda Güler",
      "Victor Osimhen",
      "Dušan Vlahović",
    ],
  },
  {
    title: "Film yıldızları",
    id: "noise",
    method: "Tuz-biber gürültüsü",
    kind: "noise",
    names: [
      "Zendaya",
      "Keanu Reeves",
      "Emma Stone",
      "Tom Cruise",
      "Margot Robbie",
      "Will Smith",
    ],
  },
] as const;
export type CategoryCounts = Record<(typeof groups)[number]["id"], number>;
export const LOBBY_SIZE = 15;
export const defaultCategoryCounts: Readonly<CategoryCounts> = {
  blur: 4,
  threshold: 4,
  pixel: 4,
  noise: 3,
};

export function categoryCountsTotal(counts: Readonly<CategoryCounts>) {
  return groups.reduce((total, { id }) => total + counts[id], 0);
}

export function validateCategoryCounts(value: unknown): Readonly<CategoryCounts> {
  if (value === undefined) return defaultCategoryCounts;
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    const counts = value as CategoryCounts;
    if (
      Object.keys(counts).length === groups.length &&
      groups.every(({ id, names }) =>
        Object.hasOwn(counts, id) &&
        Number.isInteger(counts[id]) &&
        counts[id] >= 0 &&
        counts[id] <= names.length,
      ) &&
      categoryCountsTotal(counts) === LOBBY_SIZE
    ) {
      return counts;
    }
  }
  throw Error("Kategori adetleri geçersiz. Toplam 15 görsel seç.");
}

export const questions = groups.flatMap((g, category) =>
  Array.from(g.names, (name, index) => ({
    name,
    category,
    index,
    asset: `assets/${g.id}-${index}.png`,
  })),
);
export function stageImageFilename(q: (typeof questions)[number], stage: number) {
  return `${groups[q.category].id}-${q.index}-${stage}.webp`;
}
export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
export function deck(counts?: Readonly<CategoryCounts>) {
  const selected = counts
    ? groups.flatMap(({ id }, category) =>
        shuffle(questions.filter((q) => q.category === category)).slice(0, counts[id]),
      )
    : questions;
  return shuffle(selected).map((q) => ({
    ...q,
    choices: shuffle([
      q.name,
      ...shuffle<string>(
        groups[q.category].names.filter((n) => n !== q.name),
      ).slice(0, 3),
    ]),
  }));
}
