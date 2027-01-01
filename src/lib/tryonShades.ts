// Shared by the server and the browser: what can be tried on, and the colours a salon starts with.
export const TRYON_KINDS = ["LIP", "BLUSH", "HAIR", "NAIL"] as const;
export type TryOnKind = (typeof TRYON_KINDS)[number];
export const KIND_LABEL: Record<TryOnKind, string> = { LIP: "رژ لب", BLUSH: "رژگونه", HAIR: "رنگ مو", NAIL: "رنگ ناخن" };
export type Shade = { id: string; kind: TryOnKind; title: string; color: string };

const set = (kind: TryOnKind, list: [string, string][]): Shade[] => list.map(([title, color], i) => ({ id: `default-${kind}-${i}`, kind, title, color }));
export const DEFAULT_SHADES: Record<TryOnKind, Shade[]> = {
  LIP: set("LIP", [["قرمز کلاسیک", "#b3122e"], ["گلبهی", "#d9606b"], ["رز ملایم", "#c0697f"], ["آجری", "#a34a34"], ["آلبالویی", "#751f3d"]]),
  BLUSH: set("BLUSH", [["هلویی", "#f08a6e"], ["صورتی", "#e8708f"], ["مرجانی", "#e2685a"], ["رز", "#b85c74"]]),
  HAIR: set("HAIR", [["شرابی", "#7a1f3d"], ["مسی", "#a9502a"], ["شکلاتی", "#4b2a1c"], ["عسلی", "#b07a34"], ["دودی", "#6d6a72"], ["بلوطی", "#6a3220"]]),
  NAIL: set("NAIL", [["قرمز", "#b00e2f"], ["نود", "#c89580"], ["صورتی شیری", "#e9b7c0"], ["یاسی", "#9b86c4"], ["زرشکی", "#5e1830"], ["مشکی", "#161318"]]),
};
