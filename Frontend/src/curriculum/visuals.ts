export const labs = [
  "Plant growth",
  "Planet orbit",
  "Water cycle",
  "Counting seeds",
  "Shape matching",
  "Alphabet sounds",
];

export function labSummary(mode: string, v: number, childText: string) {
  const summaries: Record<string, string> = {
    "Plant growth": childText,
    "Planet orbit": "The planet has completed " + v * 10 + "% of one orbit.",
    "Water cycle": [
      "Sunlight warms water, turning some into vapour.",
      "Cooling vapour gathers into cloud droplets.",
      "Droplets fall as rain.",
      "Water collects in lakes and rivers.",
    ][v % 4],
    "Counting seeds":
      "There " + (v === 1 ? "is one seed." : "are " + v + " seeds."),
  };
  return summaries[mode];
}

export const figures = ["Circle", "Triangle", "Square"];
export const abc = ["Apple", "Book", "Cat", "Duck", "Egg", "Fish"];
