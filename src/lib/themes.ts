// The palettes a salon can choose. The wash of each lives in design/foundation.css under the same id;
// `color` is what is saved as the salon's brand colour (also used for its app icon).
export const THEMES = [
  { id: "orchid", name: "یاسی و نعنا", hint: "روشن و مدرن", color: "#6b4f7a", a: "#e7b4f0", b: "#a9efe3", c: "#eef3d6" },
  { id: "rose", name: "هلو و رز", hint: "گرم و لطیف", color: "#8a4f58", a: "#f6bccf", b: "#ffd6b8", c: "#f8efdc" },
  { id: "sky", name: "آسمان و یاس", hint: "خنک و آرام", color: "#3f5578", a: "#cbc3f7", b: "#b3dafc", c: "#e5f4ee" },
  { id: "pearl", name: "مروارید و سبز", hint: "طبیعی و ساده", color: "#46655a", a: "#d9e4df", b: "#bce8ce", c: "#f2eedc" },
] as const;

/** Palettes that were withdrawn: a salon that saved one gets the default instead. */
const RETIRED = ["#1f4d45", "#4a2147", "#7d2e5c", "#b4376b", "#2d2729", "#5b3a32", "#22335a"];
export const themeByColor = (color: string) => {
  const c = color.toLowerCase();
  return RETIRED.includes(c) ? THEMES[0] : THEMES.find((t) => t.color === c);
};
