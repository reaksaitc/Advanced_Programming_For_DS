"use client";

import { useState } from "react";
import { Download, History, Play, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDuration, useAudioUrl } from "@/lib/audio";
import { type Generation, HISTORY_LIMIT } from "@/lib/history";

function HistoryEntry({ entry, onReplay, onDelete, busy }: {
  entry: Generation; onReplay: (entry: Generation) => void; onDelete: (id: string) => void; busy: boolean;
}) {
  const url = useAudioUrl(entry.audio);
  return (
    <li className="space-y-3 border-b border-border py-5 last:border-0">
      <div className="flex items-center justify-between gap-3 text-[11px] text-muted-foreground">
        <span className="rounded-full bg-accent px-2 py-1 text-accent-foreground">{entry.mode === "tts" ? "Text to Speech" : "Voice Cloning"}</span>
        <time dateTime={new Date(entry.createdAt).toISOString()}>{new Date(entry.createdAt).toLocaleString()}</time>
      </div>
      <p lang="km" className="line-clamp-3 break-words text-sm">{entry.text}</p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-xs text-muted-foreground">{formatDuration(entry.duration)} audio · {entry.elapsedSeconds.toFixed(1)}s generation</p>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Replay this generation" onClick={() => onReplay(entry)} className="rounded-lg p-2.5 text-primary hover:bg-accent"><Play size={16} aria-hidden="true" /></button>
          {url && <a href={url} download={`khmervoice-${entry.id}.wav`} aria-label="Download this generation as WAV" className="rounded-lg p-2.5 text-muted-foreground hover:bg-accent hover:text-accent-foreground"><Download size={16} aria-hidden="true" /></a>}
          <button type="button" disabled={busy} aria-label="Delete this generation" onClick={() => onDelete(entry.id)} className="rounded-lg p-2.5 text-muted-foreground hover:bg-red-500/10 hover:text-red-400 disabled:opacity-40"><Trash2 size={16} aria-hidden="true" /></button>
        </div>
      </div>
    </li>
  );
}

export function GenerationHistory({ open, onOpenChange, entries, onReplay, onDelete, onClear, busy, error }: {
  open: boolean; onOpenChange: (open: boolean) => void; entries: Generation[];
  onReplay: (entry: Generation) => void; onDelete: (id: string) => void; onClear: () => void; busy: boolean; error: string;
}) {
  const [confirmClear, setConfirmClear] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(value) => { setConfirmClear(false); onOpenChange(value); }}>
      <DialogContent className="max-h-[85dvh] gap-0 overflow-hidden border border-border p-6 sm:max-w-xl">
        <DialogHeader className="pr-7">
          <DialogTitle className="flex items-center gap-2 text-lg"><History size={20} aria-hidden="true" className="text-primary" />Generation history</DialogTitle>
          <DialogDescription>Saved in this browser only. Up to {HISTORY_LIMIT} clips or 50 MB. Reference recordings are never saved.</DialogDescription>
        </DialogHeader>
        {error && <p role="alert" className="mt-4 text-sm text-red-400">{error}</p>}
        <div className="mt-4 max-h-[55dvh] overflow-y-auto overscroll-contain pr-1">
          {entries.length ? <ul>{entries.map((entry) => <HistoryEntry key={entry.id} entry={entry} onReplay={onReplay} onDelete={onDelete} busy={busy} />)}</ul> : <p className="py-14 text-center text-sm text-muted-foreground">Your next generation starts your history.</p>}
        </div>
        {entries.length > 0 && <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs">
          {confirmClear ? <><p role="alert" className="text-muted-foreground">Permanently remove all saved clips?</p><div className="flex gap-4"><button type="button" onClick={() => setConfirmClear(false)} className="py-2">Cancel</button><button type="button" disabled={busy} onClick={() => { onClear(); setConfirmClear(false); }} className="py-2 text-red-400 disabled:opacity-40">Clear all clips</button></div></> : <><span className="text-muted-foreground">{entries.length} saved {entries.length === 1 ? "clip" : "clips"}</span><button type="button" disabled={busy} onClick={() => setConfirmClear(true)} className="flex items-center gap-2 py-2 text-muted-foreground hover:text-red-400 disabled:opacity-40"><Trash2 size={14} aria-hidden="true" />Clear history</button></>}
        </div>}
      </DialogContent>
    </Dialog>
  );
}
