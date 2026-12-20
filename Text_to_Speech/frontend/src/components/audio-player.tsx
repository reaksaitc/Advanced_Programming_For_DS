"use client";

import { useEffect, useRef, useState } from "react";
import type WaveSurfer from "wavesurfer.js";
import {
  AlertCircle,
  Download,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";

type AudioPlayerProps = {
  /** The caller owns this URL and must keep it valid until the player unmounts. */
  src: string;
  downloadName?: string;
  autoPlay?: boolean;
};

function formatTime(seconds: number) {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export function AudioPlayer({
  src,
  downloadName = "khmer_speech.wav",
  autoPlay = false,
}: AudioPlayerProps) {
  // A new source gets fresh state and resources, including after a fallback.
  return <AudioPlayerSource key={`${src}:${autoPlay}`} src={src} downloadName={downloadName} autoPlay={autoPlay} />;
}

function AudioPlayerSource({ src, downloadName, autoPlay }: AudioPlayerProps) {
  const waveformRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const wavesurferRef = useRef<WaveSurfer | null>(null);
  const lastVolumeRef = useRef(1);
  const [phase, setPhase] = useState<"loading" | "ready" | "fallback">("loading");
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [nativeLoading, setNativeLoading] = useState(true);
  const [playbackError, setPlaybackError] = useState("");
  const [nativeError, setNativeError] = useState(false);
  const [waveformError, setWaveformError] = useState("");

  useEffect(() => {
    const container = waveformRef.current;
    const audio = audioRef.current;
    if (!container || !audio) return;

    let disposed = false;
    let failed = false;
    let instance: WaveSurfer | null = null;
    const subscriptions: (() => void)[] = [];

    function destroyWaveform() {
      subscriptions.splice(0).forEach((unsubscribe) => unsubscribe());
      wavesurferRef.current = null;
      instance?.destroy();
      instance = null;
    }

    const showNativePlayer = (error?: unknown) => {
      if (disposed || failed) return;
      failed = true;
      // The media element belongs to us, so WaveSurfer leaves it intact.
      audio.pause();
      destroyWaveform();
      console.error("WaveSurfer initialization or playback failed", error);
      setWaveformError(error instanceof Error ? error.message : "Audio visualization could not load.");
      // WaveSurfer may have owned and revoked an internal playback URL.
      audio.src = src;
      audio.load();
      setPlaybackError("");
      setPhase("fallback");
    };

    const syncTime = () => setCurrentTime(audio.currentTime);
    const syncDuration = () => {
      if (Number.isFinite(audio.duration)) setDuration(audio.duration);
    };
    const syncVolume = () => {
      setVolume(audio.volume);
      setMuted(audio.muted);
      if (audio.volume > 0) lastVolumeRef.current = audio.volume;
    };
    const onPlay = () => {
      setPlaying(true);
      setPlaybackError("");
    };
    const onPause = () => setPlaying(false);
    const onCanPlay = () => setNativeLoading(false);
    const onMediaError = () => {
      showNativePlayer(new Error(audio.error?.message || "The browser could not read this audio."));
      setNativeLoading(false);
      setNativeError(true);
    };
    const mediaListeners = {
      timeupdate: syncTime,
      loadedmetadata: syncDuration,
      durationchange: syncDuration,
      volumechange: syncVolume,
      play: onPlay,
      pause: onPause,
      ended: onPause,
      canplay: onCanPlay,
      error: onMediaError,
    };
    for (const [event, listener] of Object.entries(mediaListeners)) {
      audio.addEventListener(event, listener);
    }

    // Leave media.src empty: v8 auto-loads a populated external media element.
    // Calling load() as well would supersede that automatic load.

    const initializeWaveform = async () => {
      try {
        const { default: WaveSurfer } = await import("wavesurfer.js");
        if (disposed || failed) return;

        instance = WaveSurfer.create({
          container,
          media: audio,
          backend: "MediaElement",
          height: 96,
          waveColor: "#14B8A6",
          progressColor: "#2DD4BF",
          cursorColor: "#F1F5F9",
          cursorWidth: 2,
          barWidth: 3,
          barGap: 2,
          barRadius: 3,
          normalize: true,
          interact: false,
          dragToSeek: true,
          hideScrollbar: true,
        });
        wavesurferRef.current = instance;
        subscriptions.push(
          instance.on("ready", (seconds) => {
            if (disposed || failed) return;
            if (!Number.isFinite(seconds) || seconds <= 0) {
              showNativePlayer(new Error("Audio duration is invalid."));
              return;
            }
            setDuration(seconds);
            instance?.toggleInteraction(true);
            setPhase("ready");
            if (autoPlay) {
              void instance?.play().catch(() => {
                if (!disposed && !failed) setPlaybackError("Press play to listen to this clip.");
              });
            }
          }),
          instance.on("timeupdate", setCurrentTime),
          instance.on("error", showNativePlayer),
        );
        // No synthetic peaks: WaveSurfer fetches and decodes the generated audio.
        await instance.load(src);
      } catch (error) {
        showNativePlayer(error);
      }
    };

    void initializeWaveform();

    return () => {
      // Ignore pending imports/loads before removing listeners or aborting work.
      disposed = true;
      for (const [event, listener] of Object.entries(mediaListeners)) {
        audio.removeEventListener(event, listener);
      }
      destroyWaveform();
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      // src is borrowed; only its caller may revoke it (downloads need it too).
    };
  }, [src, autoPlay]);

  async function play(restart = false) {
    const instance = wavesurferRef.current;
    if (!instance || phase !== "ready") return;
    setPlaybackError("");
    try {
      if (restart || instance.getCurrentTime() >= instance.getDuration()) {
        instance.setTime(0);
      }
      await instance.play();
    } catch {
      if (wavesurferRef.current === instance) {
        setPlaybackError("Playback could not start. Press play to try again or download the WAV.");
      }
    }
  }

  const ready = phase === "ready";
  const silent = muted || volume === 0;
  const iconButton = "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border text-muted-foreground transition hover:bg-accent hover:text-accent-foreground disabled:opacity-40";

  return (
    <div className="min-w-0 space-y-4" role="group" aria-label="Generated speech audio player">
      <div
        hidden={phase === "fallback"}
        className="relative overflow-hidden rounded-xl border border-border bg-background p-3"
        aria-busy={phase === "loading"}
      >
        <div ref={waveformRef} aria-hidden="true" className="min-h-28" />
        {phase === "loading" && (
          <div role="status" className="absolute inset-0 flex items-center justify-center gap-2 bg-background/90 text-sm text-muted-foreground">
            <Loader2 size={18} aria-hidden="true" className="animate-spin motion-reduce:animate-none text-primary" />
            Loading waveform...
          </div>
        )}
      </div>

      {phase === "fallback" && (
        <p role="status" className="flex items-start gap-2 text-sm text-muted-foreground">
          <AlertCircle size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
          <span>Waveform unavailable. Use the audio controls below or download the WAV.
            <span className="mt-1 block text-xs">{waveformError}</span>
          </span>
        </p>
      )}

      <audio
        ref={audioRef}
        controls={phase === "fallback"}
        hidden={phase !== "fallback"}
        preload="metadata"
        aria-label="Generated speech"
        className="w-full min-w-0"
      />

      {phase === "fallback" && nativeLoading && (
        <p role="status" className="text-xs text-muted-foreground">Loading audio...</p>
      )}

      {phase !== "fallback" && (
        <>
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.1}
            value={Math.min(currentTime, duration)}
            disabled={!ready}
            aria-label="Playback position"
            aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`}
            onChange={(event) => wavesurferRef.current?.setTime(Number(event.target.value))}
            className="block h-6 w-full cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-40"
          />

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={!ready}
              aria-label={playing ? "Pause audio" : "Play audio"}
              onClick={() => playing ? wavesurferRef.current?.pause() : void play()}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition hover:brightness-110 disabled:opacity-40"
            >
              {playing ? <Pause size={20} aria-hidden="true" /> : <Play size={20} aria-hidden="true" />}
            </button>
            <button type="button" disabled={!ready} aria-label="Restart audio" onClick={() => void play(true)} className={iconButton}>
              <RotateCcw size={18} aria-hidden="true" />
            </button>
            <span className="ml-auto whitespace-nowrap text-sm tabular-nums text-muted-foreground" aria-label={`Elapsed ${formatTime(currentTime)}, duration ${formatTime(duration)}`}>
              <span className="text-foreground">{formatTime(currentTime)}</span> / {formatTime(duration)}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={!ready}
              aria-label={silent ? "Unmute audio" : "Mute audio"}
              aria-pressed={silent}
              className={iconButton}
              onClick={() => {
                const audio = audioRef.current;
                if (!audio) return;
                if (silent) {
                  if (audio.volume === 0) audio.volume = lastVolumeRef.current;
                  audio.muted = false;
                } else {
                  audio.muted = true;
                }
              }}
            >
              {silent ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              disabled={!ready}
              aria-label="Volume"
              aria-valuetext={`${Math.round((muted ? 0 : volume) * 100)} percent`}
              onChange={(event) => {
                const audio = audioRef.current;
                if (!audio) return;
                audio.volume = Number(event.target.value);
                audio.muted = audio.volume === 0;
              }}
              className="h-6 min-w-0 flex-1 cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-40"
            />
            <span aria-hidden="true" className="w-10 text-right text-xs tabular-nums text-muted-foreground">
              {Math.round((muted ? 0 : volume) * 100)}%
            </span>
          </div>
          <p className="text-xs text-muted-foreground">Click the waveform or use the timeline to seek.</p>
        </>
      )}

      {(playbackError || nativeError) && (
        <p role="alert" className="text-sm text-red-400">
          {nativeError ? "This browser could not play the audio. Download the WAV to listen locally." : playbackError}
        </p>
      )}

      <a
        href={src}
        download={downloadName}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-primary/40 px-4 py-3 text-sm font-medium text-primary transition hover:bg-accent"
      >
        <Download size={17} aria-hidden="true" />
        Download WAV
      </a>
    </div>
  );
}
