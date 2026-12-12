export type Q = { id?: string; materialId: string; front: string; answer: string; options: string[]; bookmarked: boolean; wrongCount: number };
export type Raw = { front: string; answer: string };

export function shuffle<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

// One per line: "question :: answer"
export function parsePairs(text: string): Raw[] {
  return text.split("\n").map((l) => l.split("::"))
    .filter((p) => p.length === 2 && p[0].trim() && p[1].trim())
    .map((p) => ({ front: p[0].trim().slice(0, 500), answer: p[1].trim().slice(0, 500) }))
    .slice(0, 200);
}

// Each sentence becomes a fill-in-the-blank question (its longest word is hidden)
export function clozeCards(text: string, max = 40): Raw[] {
  const sentences = text.replace(/\s+/g, " ").match(/[^.!?]+[.!?]/g) ?? [];
  const all: Raw[] = [];
  for (const raw of sentences) {
    const s = raw.trim();
    if (s.length < 40 || s.length > 220) continue;
    const words = s.match(/[A-Za-z][A-Za-z'-]{5,}/g);
    if (!words) continue;
    const target = words.reduce((a, b) => (b.length > a.length ? b : a));
    all.push({ front: s.replace(target, "_____"), answer: target });
  }
  if (all.length <= max) return all;
  const step = all.length / max;
  return Array.from({ length: max }, (_, i) => all[Math.floor(i * step)]);
}

// Multiple choice: wrong options come from the other questions' answers
export function withOptions(cards: Raw[]) {
  const answers = [...new Set(cards.map((c) => c.answer))];
  return cards.map((c) => {
    const d = shuffle(answers.filter((a) => a !== c.answer)).slice(0, 3);
    return { ...c, options: d.length === 3 ? shuffle([c.answer, ...d]) : [] };
  });
}
