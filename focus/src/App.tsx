import { useEffect, useRef, useState } from "react";
import { createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from "firebase/auth";
import { addDoc, collection, doc, increment, onSnapshot, updateDoc, writeBatch } from "firebase/firestore";
import { auth, db } from "./firebase";
import { THEMES, applyTheme, DEFAULT_THEME } from "./lib/themes";
import { clozeCards, parsePairs, shuffle, withOptions, type Q } from "./lib/questions";
import { fileToText } from "./lib/extract";

const card = "rounded-xl border bg-card p-4";
const btn = "rounded-lg bg-accent px-4 py-2 text-on-accent disabled:opacity-50";
const inp = "w-full rounded-lg border p-3";
const toEmail = (u: string) => `${u.trim().toLowerCase()}@focus.app`; // usernames are mapped to Firebase email logins
type Mat = { id: string; title: string; createdAt: number };
type Res = { id: string; mode: string; total: number; correct: number; seconds: number; at: number };
const Empty = () => <p className="text-muted">No questions yet. Add a material first.</p>;

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  if (user === undefined) return <p className="p-6 text-muted">Loading…</p>;
  return user ? <Main user={user} /> : <Login />;
}

function Login() {
  const [signup, setSignup] = useState(false);
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function go(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!/^[A-Za-z0-9_]{3,24}$/.test(u)) return setErr("Username: 3-24 letters, numbers or underscores");
    if (signup && p.length < 8) return setErr("Password must be at least 8 characters");
    setBusy(true);
    try {
      if (signup) await createUserWithEmailAndPassword(auth, toEmail(u), p);
      else await signInWithEmailAndPassword(auth, toEmail(u), p);
    } catch (x: any) {
      setErr(x.code === "auth/email-already-in-use" ? "That username is taken"
        : ["auth/invalid-credential", "auth/user-not-found", "auth/wrong-password"].includes(x.code) ? "Wrong username or password"
        : x.code === "auth/operation-not-allowed" ? "Enable Email/Password sign-in in Firebase Authentication"
        : x.code ?? "Something went wrong");
    }
    setBusy(false);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-5 p-6">
      <div><h1 className="text-3xl font-bold">Focus</h1><p className="text-muted">Study smarter. Works offline.</p></div>
      <form onSubmit={go} className="flex flex-col gap-3">
        <input className={inp} placeholder="Username" value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" />
        <input className={inp} type="password" placeholder="Password" value={p} onChange={(e) => setP(e.target.value)} autoComplete={signup ? "new-password" : "current-password"} />
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button className={btn} disabled={busy}>{signup ? "Create account" : "Log in"}</button>
      </form>
      <button className="text-sm text-accent" onClick={() => setSignup(!signup)}>{signup ? "Have an account? Log in" : "New here? Create an account"}</button>
    </main>
  );
}

const NAV = [["materials", "My Materials"], ["cards", "Flashcards"], ["practice", "CBT Practice"], ["study", "Study Mode"],
  ["mock", "Mock Exams"], ["bookmarks", "Bookmarks"], ["wrong", "Wrong Answers"], ["progress", "Progress"], ["settings", "Settings"]] as const;

function Main({ user }: { user: User }) {
  const uid = user.uid;
  const [view, setView] = useState<string>("materials");
  const [qs, setQs] = useState<Q[]>([]);
  const [mats, setMats] = useState<Mat[]>([]);
  const [res, setRes] = useState<Res[]>([]);

  useEffect(() => {
    const sub = (name: string, set: (x: any[]) => void) =>
      onSnapshot(collection(db, `users/${uid}/${name}`), (s) => set(s.docs.map((d) => ({ id: d.id, ...d.data() }))));
    const a = sub("questions", setQs);
    const b = sub("materials", setMats);
    const c = sub("results", (x) => setRes(x.sort((m, n) => n.at - m.at)));
    return () => { a(); b(); c(); };
  }, [uid]);

  const wrong = qs.filter((q) => q.wrongCount > 0);
  const marked = qs.filter((q) => q.bookmarked);

  return (
    <main className="mx-auto max-w-2xl space-y-5 p-4">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Focus</h1>
        <button className="text-sm text-muted" onClick={() => signOut(auth)}>Log out ({user.email?.split("@")[0]})</button>
      </header>
      <nav className="flex gap-2 overflow-x-auto pb-1">
        {NAV.map(([k, label]) => (
          <button key={k} onClick={() => setView(k)}
            className={`shrink-0 rounded-full border px-3 py-1 text-sm ${view === k ? "bg-accent text-on-accent" : "bg-card"}`}>{label}</button>
        ))}
      </nav>
      {view === "materials" && <Materials uid={uid} mats={mats} qs={qs} />}
      {view === "cards" && (qs.length ? <Cards uid={uid} qs={qs} /> : <Empty />)}
      {view === "practice" && <Runner uid={uid} pool={qs} mode="practice" />}
      {view === "study" && (qs.length ? <div className="space-y-2">{qs.map((q) => (
        <details key={q.id} className={card}><summary className="cursor-pointer">{q.front}</summary><p className="mt-2 text-accent">{q.answer}</p></details>))}</div> : <Empty />)}
      {view === "mock" && <Runner uid={uid} pool={qs} mode="mock" />}
      {view === "bookmarks" && (marked.length ? <List uid={uid} items={marked} /> : <p className="text-muted">No bookmarks yet. Bookmark questions from Flashcards or this list.</p>)}
      {view === "wrong" && (
        <div className="space-y-4">
          {wrong.length ? <><Runner uid={uid} pool={wrong} mode="practice" /><List uid={uid} items={wrong} showCount /></> : <p className="text-muted">No missed questions yet. Questions you get wrong in practice or mock exams collect here.</p>}
        </div>
      )}
      {view === "progress" && <Progress res={res} total={qs.length} />}
      {view === "settings" && <Settings />}
    </main>
  );
}

function Materials({ uid, mats, qs }: { uid: string; mats: Mat[]; qs: Q[] }) {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState<"cloze" | "pairs">("cloze");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const body = file ? await fileToText(file) : text;
      const raw = kind === "pairs" ? parsePairs(body) : clozeCards(body);
      if (!raw.length) return setMsg("No questions could be made. Use full sentences, or write one per line: question :: answer");
      const matRef = doc(collection(db, `users/${uid}/materials`));
      const b = writeBatch(db);
      b.set(matRef, { title: title.trim(), createdAt: Date.now(), text: body.slice(0, 150000) });
      withOptions(raw).forEach((q) => b.set(doc(collection(db, `users/${uid}/questions`)), { ...q, materialId: matRef.id, bookmarked: false, wrongCount: 0 }));
      b.commit().catch((x) => setMsg(x.message)); // queued automatically if offline
      setMsg(`Added ${raw.length} questions.`);
      setTitle(""); setText(""); setFile(null);
    } catch {
      setMsg("Could not read that file.");
    } finally {
      setBusy(false);
    }
  }

  function remove(m: Mat) {
    if (!confirm(`Delete "${m.title}" and its questions?`)) return;
    const b = writeBatch(db);
    qs.filter((q) => q.materialId === m.id).forEach((q) => b.delete(doc(db, `users/${uid}/questions`, q.id!)));
    b.delete(doc(db, `users/${uid}/materials`, m.id));
    b.commit();
  }

  return (
    <div className="space-y-5">
      <form onSubmit={add} className={card + " space-y-3"}>
        <input className={inp} placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={120} />
        <div className="flex gap-2 text-sm">
          {([["cloze", "Make questions from text"], ["pairs", "Write my own"]] as const).map(([k, l]) => (
            <button type="button" key={k} onClick={() => setKind(k)} className={`rounded-lg border px-3 py-1 ${kind === k ? "border-accent text-accent" : "text-muted"}`}>{l}</button>
          ))}
        </div>
        <input className={inp} type="file" accept=".pdf,.docx,.txt" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        {!file && <textarea className={inp + " h-40"} value={text} onChange={(e) => setText(e.target.value)}
          placeholder={kind === "pairs" ? "One per line:\nCapital of France :: Paris" : "Paste notes, or choose a PDF / DOCX above"} />}
        <button className={btn} disabled={busy}>{busy ? "Working…" : "Add material"}</button>
        {msg && <p className="text-sm text-muted">{msg}</p>}
      </form>
      <ul className="space-y-2">
        {mats.sort((a, b) => b.createdAt - a.createdAt).map((m) => (
          <li key={m.id} className={card + " flex items-center justify-between"}>
            <span>{m.title} <span className="text-sm text-muted">· {qs.filter((q) => q.materialId === m.id).length} questions</span></span>
            <button className="text-sm text-muted" onClick={() => remove(m)}>Delete</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

const toggleBm = (uid: string, q: Q) => updateDoc(doc(db, `users/${uid}/questions`, q.id!), { bookmarked: !q.bookmarked });

function Cards({ uid, qs }: { uid: string; qs: Q[] }) {
  const [i, setI] = useState(0);
  const [flip, setFlip] = useState(false);
  const q = qs[Math.min(i, qs.length - 1)];
  const go = (d: number) => { setFlip(false); setI((i + d + qs.length) % qs.length); };
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">{Math.min(i, qs.length - 1) + 1} / {qs.length} · tap the card to flip</p>
      <div onClick={() => setFlip(!flip)} className={card + " flex min-h-44 cursor-pointer items-center justify-center text-center text-lg"}>{flip ? q.answer : q.front}</div>
      <div className="flex gap-2">
        <button className={btn} onClick={() => go(-1)}>Prev</button>
        <button className={btn} onClick={() => go(1)}>Next</button>
        <button className="ml-auto rounded-lg border px-4 py-2" onClick={() => toggleBm(uid, q)}>{q.bookmarked ? "★ Bookmarked" : "☆ Bookmark"}</button>
      </div>
    </div>
  );
}

function List({ uid, items, showCount }: { uid: string; items: Q[]; showCount?: boolean }) {
  return (
    <div className="space-y-2">
      {items.map((q) => (
        <details key={q.id} className={card}>
          <summary className="cursor-pointer">{q.front}{showCount && <span className="text-sm text-muted"> · missed {q.wrongCount}×</span>}</summary>
          <p className="mt-2 text-accent">{q.answer}</p>
          <button className="mt-2 text-sm text-muted" onClick={() => toggleBm(uid, q)}>{q.bookmarked ? "Remove bookmark" : "Bookmark"}</button>
        </details>
      ))}
    </div>
  );
}

function Runner({ uid, pool, mode }: { uid: string; pool: Q[]; mode: "practice" | "mock" }) {
  const quiz = pool.filter((q) => q.options.length === 4);
  const [n, setN] = useState(10);
  const [run, setRun] = useState<Q[] | null>(null);
  if (run) return <Quiz uid={uid} qs={run} mode={mode} onExit={() => setRun(null)} />;
  if (!quiz.length) return <p className="text-muted">Add a material with at least 4 different answers to unlock multiple-choice questions.</p>;
  return (
    <div className={card + " space-y-3"}>
      <p>{quiz.length} multiple-choice questions available.</p>
      {mode === "mock" && (
        <label className="block text-sm">Questions:{" "}
          <select className="rounded border bg-card p-1" value={n} onChange={(e) => setN(+e.target.value)}>{[10, 20, 50].map((x) => <option key={x}>{x}</option>)}</select>
          {" "}(1 minute per question)
        </label>
      )}
      <button className={btn} onClick={() => setRun(shuffle(quiz).slice(0, mode === "mock" ? n : quiz.length))}>
        {mode === "mock" ? "Start timed exam" : "Start practice"}
      </button>
    </div>
  );
}

function Quiz({ uid, qs, mode, onExit }: { uid: string; qs: Q[]; mode: "practice" | "mock"; onExit: () => void }) {
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [left, setLeft] = useState(mode === "mock" ? qs.length * 60 : 0);
  const ans = useRef<Record<string, string>>({});
  const t0 = useRef(Date.now());

  function finish() {
    if (done) return;
    setDone(true);
    let correct = 0;
    qs.forEach((q) => {
      const a = ans.current[q.id!];
      const ref = doc(db, `users/${uid}/questions`, q.id!);
      if (a === q.answer) { correct++; if (q.wrongCount > 0) updateDoc(ref, { wrongCount: increment(-1) }); }
      else if (a !== undefined) updateDoc(ref, { wrongCount: increment(1) });
    });
    addDoc(collection(db, `users/${uid}/results`), { mode, total: qs.length, correct, seconds: Math.round((Date.now() - t0.current) / 1000), at: Date.now() });
  }

  useEffect(() => {
    if (mode !== "mock" || done) return;
    if (left <= 0) { finish(); return; }
    const t = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(t);
  }, [left, done]);

  const next = () => { setPick(null); if (i + 1 >= qs.length) finish(); else setI(i + 1); };
  const choose = (o: string) => { ans.current[qs[i].id!] = o; if (mode === "mock") next(); else setPick(o); };

  if (done) {
    const missed = qs.filter((q) => ans.current[q.id!] !== q.answer);
    const score = qs.length - missed.length;
    return (
      <div className={card + " space-y-3"}>
        <h2 className="text-xl font-bold">{score}/{qs.length} ({Math.round((100 * score) / qs.length)}%)</h2>
        {missed.map((q) => <div key={q.id} className="text-sm"><p>{q.front}</p><p className="text-accent">Answer: {q.answer}</p></div>)}
        <button className={btn} onClick={onExit}>Done</button>
      </div>
    );
  }

  const q = qs[i];
  return (
    <div className="space-y-3">
      <div className="flex justify-between text-sm text-muted">
        <span>{i + 1} / {qs.length}</span>
        {mode === "mock" && <span>{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span>}
        <button onClick={() => { if (confirm("Quit this session?")) onExit(); }}>Quit</button>
      </div>
      <p className={card}>{q.front}</p>
      {q.options.map((o) => {
        const s = pick === null ? "" : o === q.answer ? "border-green-500" : o === pick ? "border-red-500" : "";
        return <button key={o} disabled={pick !== null} onClick={() => choose(o)} className={`w-full rounded-lg border-2 bg-card p-3 text-left ${s}`}>{o}</button>;
      })}
      {pick !== null && <button className={btn} onClick={next}>{i + 1 >= qs.length ? "Finish" : "Next"}</button>}
    </div>
  );
}

function Progress({ res, total }: { res: Res[]; total: number }) {
  const pct = (r: Res) => Math.round((100 * r.correct) / r.total);
  const avg = res.length ? Math.round(res.reduce((a, r) => a + pct(r), 0) / res.length) : 0;
  const best = res.length ? Math.max(...res.map(pct)) : 0;
  const stat = (v: string | number, l: string) => <div className={card + " text-center"}><div className="text-2xl font-bold">{v}</div><div className="text-xs text-muted">{l}</div></div>;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">{stat(res.length, "tests done")}{stat(avg + "%", "average")}{stat(best + "%", "best")}</div>
      <p className="text-sm text-muted">{total} questions saved</p>
      <ul className="space-y-2">
        {res.slice(0, 15).map((r) => (
          <li key={r.id} className={card + " flex justify-between text-sm"}>
            <span>{new Date(r.at).toLocaleDateString()} · {r.mode === "mock" ? "Mock exam" : "Practice"}</span>
            <span>{r.correct}/{r.total} · {pct(r)}% · {Math.floor(r.seconds / 60)}m {r.seconds % 60}s</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Settings() {
  const [cur, setCur] = useState(() => { try { return localStorage.getItem("focus-theme") || DEFAULT_THEME; } catch { return DEFAULT_THEME; } });
  return (
    <div className="space-y-6">
      {(["Classic", "Anime-inspired"] as const).map((g) => (
        <section key={g} className="space-y-3">
          <h2 className="font-semibold">{g} themes</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {Object.entries(THEMES).filter(([, t]) => t.group === g).map(([id, t]) => (
              <button key={id} onClick={() => { applyTheme(id); setCur(id); }} aria-pressed={cur === id}
                className={`rounded-xl border-2 p-3 text-left ${cur === id ? "border-accent" : "border-line"}`} style={{ background: t.vars.card, color: t.vars.fg }}>
                <div className="mb-2 flex gap-1">
                  {[t.vars.bg, t.vars.accent, t.vars["accent-soft"]].map((c, k) => <span key={k} className="h-5 w-5 rounded-full" style={{ background: c, border: `1px solid ${t.vars.line}` }} />)}
                </div>
                <div className="font-medium">{t.name}</div>
                <div className="text-xs" style={{ color: t.vars.muted }}>{t.note}</div>
              </button>
            ))}
          </div>
        </section>
      ))}
      <p className="text-xs text-muted">Anime-inspired themes are color palettes only, not affiliated with any series. Saved on this device.</p>
    </div>
  );
}
