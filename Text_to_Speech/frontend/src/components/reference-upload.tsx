"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Upload, X } from "lucide-react";
import { formatDuration, useAudioUrl, validateReference } from "@/lib/audio";

export type ReferenceRecording = { file: File; duration: number };

export function ReferenceUpload({ value, onChange, disabled }: {
  value: ReferenceRecording | null;
  onChange: (recording: ReferenceRecording | null) => void;
  disabled: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const requestRef = useRef(0);
  const [checking, setChecking] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const url = useAudioUrl(value?.file ?? null);
  useEffect(() => () => { requestRef.current++; }, []);

  async function select(file?: File) {
    if (!file || disabled) return;
    const request = ++requestRef.current;
    setChecking(true);
    setError("");
    onChange(null);
    try {
      const duration = await validateReference(file);
      if (request === requestRef.current) onChange({ file, duration });
    } catch (error) {
      if (request === requestRef.current) setError(error instanceof Error ? error.message : "Unable to read this recording.");
    } finally {
      if (request === requestRef.current) setChecking(false);
    }
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={(event) => { event.preventDefault(); if (!disabled) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => { event.preventDefault(); setDragging(false); void select(event.dataTransfer.files[0]); }}
        className={`rounded-xl border border-dashed p-4 transition ${dragging ? "border-primary bg-accent" : "border-border bg-background/50"}`}
      >
        <input ref={inputRef} type="file" accept=".wav,audio/wav,audio/x-wav" disabled={disabled || checking} className="sr-only" aria-label="Reference WAV recording" onChange={(event) => { void select(event.target.files?.[0]); event.target.value = ""; }} />
        {value ? (
          <div className="flex min-w-0 items-center gap-3">
            <Mic size={20} aria-hidden="true" className="shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{value.file.name}</p>
              <p className="mt-1 font-mono text-xs text-muted-foreground">{(value.file.size / 1024 / 1024).toFixed(2)} MB · {formatDuration(value.duration)}</p>
            </div>
            <button type="button" disabled={disabled} onClick={() => inputRef.current?.click()} className="text-xs text-accent-foreground hover:underline disabled:opacity-40">Replace</button>
            <button type="button" disabled={disabled} aria-label="Remove reference recording" onClick={() => { requestRef.current++; onChange(null); setError(""); }} className="rounded-lg p-2 text-muted-foreground hover:bg-muted disabled:opacity-40"><X size={17} aria-hidden="true" /></button>
          </div>
        ) : (
          <button type="button" disabled={disabled || checking} onClick={() => inputRef.current?.click()} className="flex min-h-20 w-full flex-col items-center justify-center gap-2 text-sm disabled:opacity-50">
            {checking ? <Loader2 size={22} aria-hidden="true" className="animate-spin motion-reduce:animate-none text-primary" /> : <Upload size={22} aria-hidden="true" className="text-primary" />}
            <span>{checking ? "Checking recording..." : "Choose a recording or drop it here"}</span>
            <span className="text-xs text-muted-foreground">WAV · Up to 10 MB · Up to 30 seconds</span>
          </button>
        )}
      </div>
      {url && <audio src={url} controls preload="metadata" aria-label="Reference recording preview" className="h-10 w-full" />}
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
    </div>
  );
}
