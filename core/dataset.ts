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
  {
    id: "bonus",
    title: "Bonus Tur (?)",
    kind: "pixel",
    method: "Pikselleştirme",
    names: ["Shahram", "Zahra", "Aslı Bay", "Hilal", "Cafer Çalışkan"],
  },
] as const;
export const questions = groups.flatMap((g, category) =>
  Array.from(g.names, (name, index) => ({
    name,
    category,
    index,
    asset: `assets/${g.id}-${index}.png`,
  })),
);
export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
export function deck() {
  const normal = questions.filter(q => groups[q.category].id !== "bonus");
  const bonus = questions.filter(q => groups[q.category].id === "bonus");
  return [...shuffle(normal), ...shuffle(bonus)].map((q) => ({
    ...q,
    choices: shuffle([
      q.name,
      ...shuffle<string>(
        groups[q.category].names.filter((n) => n !== q.name),
      ).slice(0, 3),
    ]),
  }));
}
