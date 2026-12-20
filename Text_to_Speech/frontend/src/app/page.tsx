"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, AudioLines, Check, Clock3, History, Loader2, Mic, Sparkles } from "lucide-react";
import { AudioPlayer } from "@/components/audio-player";
import { GenerationHistory } from "@/components/generation-history";
import { ReferenceUpload, type ReferenceRecording } from "@/components/reference-upload";
import { formatDuration, useAudioUrl, wavDuration } from "@/lib/audio";
import { clearHistory, deleteGeneration, readHistory, saveGeneration, type Generation } from "@/lib/history";

type Health = {
  state: "initializing" | "loading_model" | "preparing_audio" | "ready" | "generating" | "error";
  ready: boolean;
  message: string;
  default_voice_available: boolean;
};

const EXAMPLES = [
  "សួស្តីអ្នកទាំងអស់គ្នា។ ថ្ងៃនេះខ្ញុំកំពុងរៀនអំពីបញ្ញាសិប្បនិម្មិត។",
  "សូមស្វាគមន៍មកកាន់កម្មវិធីបម្លែងអត្ថបទជាសំឡេងភាសាខ្មែរ។",
  "ភាសាខ្មែរគឺជាបេតិកភណ្ឌដ៏មានតម្លៃរបស់យើង។",
];

export default function Home() {
  const [mode, setMode] = useState<"tts" | "clone">("tts");
  const [text, setText] = useState("");
  const [reference, setReference] = useState<ReferenceRecording | null>(null);
  const [permission, setPermission] = useState(false);
  const [health, setHealth] = useState<Health | null>(null);
  const [healthVersion, setHealthVersion] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<Generation | null>(null);
  const [replay, setReplay] = useState(0);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<Generation[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const requestRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(false);
  const startedRef = useRef(0);
  const exampleRef = useRef(0);
  const resultUrl = useAudioUrl(result?.audio ?? null);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; requestRef.current?.abort(); };
  }, []);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    let controller: AbortController;
    async function poll() {
      controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      let delay = 5000;
      try {
        const response = await fetch("/api/health", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("Engine unavailable");
        const data = await response.json();
        // Keep the studio compatible while an existing backend is being upgraded.
        const state = data.state ?? (data.model_loaded ? "ready" : "initializing");
        if (active) setHealth({ ...data, state, ready: data.ready ?? (data.model_loaded && data.default_voice_available), message: data.message ?? "" });
        delay = state === "ready" ? 10000 : 3000;
      } catch {
        if (active) setHealth(null);
      } finally {
        clearTimeout(timeout);
        if (active) timer = setTimeout(poll, document.hidden ? 30000 : delay);
      }
    }
    void poll();
    return () => { active = false; clearTimeout(timer); controller?.abort(); };
  }, [healthVersion]);

  useEffect(() => {
    let active = true;
    readHistory().then((entries) => { if (active) setHistory(entries); }).catch(() => {
      if (active) setHistoryError("Local history is unavailable. You can still generate and download audio.");
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!generating) return;
    const timer = setInterval(() => setElapsed((performance.now() - startedRef.current) / 1000), 250);
    return () => clearInterval(timer);
  }, [generating]);

  async function generateSpeech(event: FormEvent) {
    event.preventDefault();
    if (requestRef.current) return;
    setError("");
    if (!text.trim()) { setError("Enter some Khmer text first."); return; }
    if (!health?.ready) { setError("The speech engine is not ready yet. Please try again shortly."); return; }
    if (mode === "clone" && (!reference || !permission)) { setError("Choose a valid recording and confirm you have permission to use it."); return; }
    const controller = new AbortController();
    requestRef.current = controller;
    const inputText = text.trim();
    const inputMode = mode;
    startedRef.current = performance.now();
    setElapsed(0);
    setGenerating(true);
    setResult(null);
    setReplay(0);
    try {
      const form = new FormData();
      form.append("text", inputText);
      if (inputMode === "clone" && reference) {
        form.append("reference_audio", reference.file);
        form.append("reference_permission", "true");
      }
      const response = await fetch("/api/generate", { method: "POST", body: form, signal: controller.signal });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(typeof data?.detail === "string" ? data.detail : `Speech generation failed (${response.status}). Please try again.`);
      }
      const audio = await response.blob();
      const duration = wavDuration(await audio.arrayBuffer());
      if (controller.signal.aborted || !mountedRef.current) return;
      const serverElapsed = Number(response.headers.get("X-Generation-Seconds"));
      const entry: Generation = {
        id: crypto.randomUUID(), text: inputText, mode: inputMode, createdAt: Date.now(), audio, duration,
        elapsedSeconds: serverElapsed > 0 && Number.isFinite(serverElapsed) ? serverElapsed : (performance.now() - startedRef.current) / 1000,
      };
      setResult(entry);
      setElapsed(entry.elapsedSeconds);
      try {
        const entries = await saveGeneration(entry);
        if (mountedRef.current) { setHistory(entries); setHistoryError(""); }
      } catch {
        if (mountedRef.current) setHistoryError("This clip could not be saved locally. Download it to keep a copy. Browser storage may be full or unavailable.");
      }
    } catch (error) {
      if (!controller.signal.aborted && mountedRef.current) setError(error instanceof Error ? error.message : "Unable to generate speech. Please check your connection.");
    } finally {
      if (requestRef.current === controller) requestRef.current = null;
      if (!controller.signal.aborted && mountedRef.current) { setGenerating(false); setHealthVersion((value) => value + 1); }
    }
  }

  async function changeHistory(action: () => Promise<void>) {
    if (historyBusy) return;
    setHistoryBusy(true);
    try {
      await action();
      const entries = await readHistory();
      if (mountedRef.current) { setHistory(entries); setHistoryError(""); }
    } catch {
      if (mountedRef.current) setHistoryError("History could not be updated. Please try again.");
    } finally {
      if (mountedRef.current) setHistoryBusy(false);
    }
  }

  const characterCount = [...text].length;
  const engineLabel = !health ? "Engine offline" : health.state === "generating" ? "Engine busy" : health.ready ? "Engine ready" : health.state === "error" ? "Engine needs attention" : "Preparing engine";
  const engineMessage = !health ? "Reconnecting to the speech engine..." : health.state === "error" ? health.message || "The engine could not initialize. Check the backend and try again." : health.state === "generating" ? "The engine is processing a request. Please wait." : !health.ready ? health.message || "The speech engine is getting ready. This can take a moment." : "";
  const canGenerate = health?.ready && !generating && text.trim() && (mode === "tts" || (reference && permission));

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="border-b border-border/70">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-8">
          <Link href="/" aria-label="KhmerVoice AI home" className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground"><AudioLines size={23} aria-hidden="true" /></span>
            <span className="text-lg font-semibold tracking-tight">KhmerVoice <span className="text-primary">AI</span></span>
          </Link>
          <div className="flex items-center gap-3 sm:gap-5">
            <span role="status" className="flex items-center gap-2 text-[11px] text-muted-foreground sm:text-xs">
              <span className={`h-1.5 w-1.5 rounded-full ${health?.ready ? "bg-primary" : health?.state === "error" || !health ? "bg-red-400" : "bg-amber-400"}`} />
              {engineLabel}
            </span>
            <button type="button" onClick={() => setHistoryOpen(true)} aria-label="Open generation history" className="flex min-h-10 items-center gap-2 rounded-xl border border-border px-3 text-xs text-muted-foreground transition hover:bg-card hover:text-foreground"><History size={16} aria-hidden="true" /><span className="hidden sm:inline">History</span>{history.length > 0 && <span className="font-mono text-primary">{history.length}</span>}</button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-10 pt-10 sm:px-8 sm:pt-14">
        <section className="mb-8 max-w-2xl sm:mb-10">
          <p className="mb-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-accent-foreground"><span className="h-px w-6 bg-primary" />Made for the Khmer language</p>
          <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">Bring Khmer words <span className="text-primary">to life.</span></h1>
          <p className="mt-4 max-w-lg text-sm leading-6 text-muted-foreground sm:text-base">Your words, spoken in Khmer. Create speech with the default voice or explore a voice of your own.</p>
        </section>

        <div className="grid items-start gap-6 lg:grid-cols-[1.25fr_1fr]">
          <section aria-labelledby="studio-title" className="min-w-0 rounded-2xl border border-border bg-card p-5 sm:p-7">
            <div className="mb-5 flex items-center justify-between"><h2 id="studio-title" className="text-lg font-semibold tracking-tight">Speech studio</h2><span className="rounded-md border border-border px-2 py-1 text-[10px] font-medium tracking-widest text-muted-foreground">ខ្មែរ / KH</span></div>
            <div role="group" aria-label="Generation mode" className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-background p-1">
              {([{ value: "tts", label: "Text to Speech", icon: AudioLines }, { value: "clone", label: "Voice Cloning", icon: Mic }] as const).map(({ value, label, icon: Icon }) => (
                <button key={value} type="button" disabled={generating} aria-pressed={mode === value} onClick={() => { setMode(value); setError(""); }} className={`flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-xs font-medium transition sm:text-sm ${mode === value ? "bg-accent text-accent-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"} disabled:opacity-50`}><Icon size={16} aria-hidden="true" />{label}</button>
              ))}
            </div>

            <form onSubmit={generateSpeech} className="space-y-5">
              <div>
                <div className="mb-2.5 flex items-center justify-between"><label htmlFor="speech-text" className="text-sm font-medium">What would you like to say?</label><button type="button" disabled={generating || !text} onClick={() => setText("")} className="px-1 py-1 text-xs text-muted-foreground hover:text-foreground disabled:opacity-40">Clear</button></div>
                <textarea id="speech-text" lang="km" value={text} disabled={generating} onChange={(event) => setText([...event.target.value].slice(0, 200).join(""))} rows={5} placeholder="សូមបញ្ចូលអត្ថបទភាសាខ្មែរនៅទីនេះ..." aria-describedby="text-count" className="min-h-44 w-full resize-y rounded-xl border border-border bg-background/70 p-4 text-base outline-none transition placeholder:text-muted-foreground/50 focus:border-primary disabled:opacity-60" />
                <div className="mt-2 flex items-center justify-between gap-2"><button type="button" disabled={generating} onClick={() => { setText(EXAMPLES[exampleRef.current++ % EXAMPLES.length]); setError(""); }} className="flex items-center gap-1.5 py-1 text-xs text-accent-foreground hover:underline disabled:opacity-40"><Sparkles size={12} aria-hidden="true" />Try an example</button><span id="text-count" className={`font-mono text-[11px] ${characterCount === 200 ? "text-accent-foreground" : "text-muted-foreground"}`}>{characterCount} / 200</span></div>
              </div>

              {mode === "tts" ? (
                <div className="flex items-center gap-3 rounded-xl border border-border bg-background/40 p-4"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-primary"><Mic size={18} aria-hidden="true" /></span><div className="min-w-0 flex-1"><p className="text-sm font-medium">Default Khmer voice</p><p className="mt-0.5 text-xs text-muted-foreground">Ready when you are. No upload needed.</p></div>{health?.default_voice_available && <Check size={17} aria-hidden="true" className="shrink-0 text-primary" />}</div>
              ) : (
                <div className="space-y-3"><label className="block text-sm font-medium">Reference voice</label><ReferenceUpload value={reference} disabled={generating} onChange={(recording) => { setReference(recording); setPermission(false); }} /><label className="flex cursor-pointer items-start gap-2.5 text-xs leading-5 text-muted-foreground"><input type="checkbox" checked={permission} disabled={generating || !reference} onChange={(event) => setPermission(event.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-primary" /><span>I have permission to use this recording and the speaker’s voice.</span></label></div>
              )}

              {engineMessage && !generating && <p role="status" className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">{health && health.state !== "error" ? <Loader2 size={15} aria-hidden="true" className="mt-0.5 shrink-0 animate-spin motion-reduce:animate-none text-primary" /> : <AlertCircle size={15} aria-hidden="true" className="mt-0.5 shrink-0" />}{engineMessage}</p>}
              {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-500/25 bg-red-500/5 p-3 text-sm text-red-400"><AlertCircle size={17} aria-hidden="true" className="mt-0.5 shrink-0" />{error}</div>}
              <button type="submit" disabled={!canGenerate} className="group flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-sm font-semibold text-primary-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40">
                {generating ? <><Loader2 size={18} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />Generating speech<span className="ml-1 font-mono text-xs">{elapsed.toFixed(1)}s</span></> : <>Generate Speech<ArrowRight size={17} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none" /></>}
              </button>
            </form>
          </section>

          <section aria-labelledby="output-title" className="min-w-0 rounded-2xl border border-border bg-card p-5 sm:p-7">
            <div className="flex items-center justify-between gap-3"><h2 id="output-title" className="text-lg font-semibold tracking-tight">Your audio</h2>{result && !generating && <span className="flex items-center gap-1.5 text-[11px] text-accent-foreground"><Check size={13} aria-hidden="true" />{replay ? "From history" : "Generated"}</span>}</div>
            <p className="mt-1 text-xs text-muted-foreground">Listen, fine-tune your words, make it yours.</p>
            {result && resultUrl ? <div className="mt-6 space-y-5"><AudioPlayer key={`${result.id}-${replay}`} src={resultUrl} autoPlay={replay > 0} /><div className="border-t border-border pt-4"><p lang="km" className="line-clamp-3 break-words text-sm text-muted-foreground">{result.text}</p><div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[10px] text-muted-foreground"><span>{formatDuration(result.duration)} audio</span><span className="flex items-center gap-1"><Clock3 size={11} aria-hidden="true" />{result.elapsedSeconds.toFixed(1)}s generation</span><span>WAV · 16 kHz</span></div></div></div> : <div role="status" className="mt-6 flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/40 px-6 py-10 text-center sm:min-h-72">
              <span className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-border bg-card text-primary">{generating ? <Loader2 size={28} aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <AudioLines size={30} aria-hidden="true" />}</span>
              <p className="text-sm font-medium">{generating ? "Giving your words a voice" : "A little text. A new voice."}</p><p className="mt-2 max-w-52 text-xs leading-5 text-muted-foreground">{generating ? "Your audio will appear here when it’s ready." : "Enter Khmer text and generate your first audio clip."}</p>{generating && <span className="mt-4 font-mono text-xs text-accent-foreground">{elapsed.toFixed(1)}s elapsed</span>}
            </div>}
            {historyError && <p role="status" className="mt-4 text-xs leading-5 text-muted-foreground">{historyError}</p>}
          </section>
        </div>
        <p className="mt-6 max-w-2xl text-[11px] leading-5 text-muted-foreground/80">Experimental speech model. Pronunciation and wording may vary. Listen before sharing, and use voice cloning responsibly.</p>
      </main>

      <GenerationHistory open={historyOpen} onOpenChange={setHistoryOpen} entries={history} busy={historyBusy} error={historyError} onReplay={(entry) => { setResult(entry); setReplay((value) => value + 1); setHistoryOpen(false); }} onDelete={(id) => void changeHistory(() => deleteGeneration(id))} onClear={() => void changeHistory(clearHistory)} />
    </div>
  );
}
