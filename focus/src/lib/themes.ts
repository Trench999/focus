type Vars = Record<string, string>;
type Theme = { name: string; group: "Classic" | "Anime-inspired"; note: string; vars: Vars };

// [bg, card, fg, muted, accent, accent-soft, line, on-accent]
const t = (name: string, group: Theme["group"], note: string, c: string[]): Theme => ({
  name, group, note,
  vars: { bg: c[0], card: c[1], fg: c[2], muted: c[3], accent: c[4], "accent-soft": c[5], line: c[6], "on-accent": c[7] },
});

export const DEFAULT_THEME = "light";

export const THEMES: Record<string, Theme> = {
  light: t("Light", "Classic", "Clean and bright", ["#f8fafc", "#ffffff", "#0f172a", "#64748b", "#4f46e5", "#eef2ff", "#e2e8f0", "#ffffff"]),
  dark: t("Dark", "Classic", "Easy on the eyes", ["#0f172a", "#1e293b", "#f1f5f9", "#94a3b8", "#818cf8", "#312e81", "#334155", "#0f172a"]),
  naruto: t("Naruto", "Anime-inspired", "Ninja orange", ["#fff7ed", "#ffffff", "#1c1917", "#78716c", "#ea580c", "#ffedd5", "#fed7aa", "#ffffff"]),
  goku: t("Goku", "Anime-inspired", "Orange gi on deep blue", ["#0c1a3d", "#14264f", "#fff4e5", "#9db4e8", "#ff8a1f", "#2a3f7a", "#2a3f7a", "#0c1a3d"]),
  luffy: t("Luffy", "Anime-inspired", "Straw hat red and gold", ["#fffbeb", "#ffffff", "#1f1300", "#7c6a3a", "#dc2626", "#fee2e2", "#fcd34d", "#ffffff"]),
  tanjiro: t("Tanjiro", "Anime-inspired", "Forest green and black", ["#0d1f17", "#14301f", "#e8f5ec", "#8fb5a0", "#22a55b", "#1d4a30", "#24523a", "#04140b"]),
  gojo: t("Gojo", "Anime-inspired", "Midnight with ice blue", ["#0a0e1a", "#121a30", "#eaf2ff", "#8aa0c8", "#5cc8ff", "#1b2b52", "#24325a", "#04101e"]),
  usagi: t("Sailor Moon", "Anime-inspired", "Soft pink", ["#fff1f7", "#ffffff", "#3b0a24", "#9d5b7c", "#ec4899", "#fce7f3", "#f9a8d4", "#ffffff"]),
};

export function applyTheme(id: string) {
  const th = THEMES[id] ?? THEMES[DEFAULT_THEME];
  for (const [k, v] of Object.entries(th.vars)) document.documentElement.style.setProperty(`--${k}`, v);
  try { localStorage.setItem("focus-theme", id); } catch {}
}

// Runs before first paint so there is no flash of the wrong theme
const ALL = Object.fromEntries(Object.entries(THEMES).map(([id, th]) => [id, th.vars]));
export const themeBootScript = `(function(){try{var T=${JSON.stringify(ALL)};var v=T[localStorage.getItem('focus-theme')]||T['${DEFAULT_THEME}'];for(var k in v)document.documentElement.style.setProperty('--'+k,v[k])}catch(e){}})()`;
