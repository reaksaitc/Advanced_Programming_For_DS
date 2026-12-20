"use client";

import { useEffect, useState } from "react";

export function formatDuration(seconds: number) {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

// Object URLs are browser resources: create/revoke them in the same effect.
// Matching the blob prevents a previous source appearing during a source change.
export function useAudioUrl(blob: Blob | null) {
  const [resource, setResource] = useState<{ blob: Blob; url: string } | null>(null);
  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Synchronize an external browser resource with its owner.
    setResource({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return resource?.blob === blob ? resource?.url ?? null : null;
}

export function wavDuration(buffer: ArrayBuffer) {
  const data = new DataView(buffer);
  const tag = (offset: number) => String.fromCharCode(...new Uint8Array(buffer, offset, 4));
  if (buffer.byteLength < 44 || tag(0) !== "RIFF" || tag(8) !== "WAVE") {
    throw new Error("Please choose a valid WAV recording.");
  }
  const end = data.getUint32(4, true) + 8;
  if (end > buffer.byteLength || end < 44) throw new Error("This WAV recording is incomplete or corrupted.");
  let byteRate = 0;
  let blockAlign = 0;
  let audioBytes = 0;
  for (let offset = 12; offset + 8 <= end;) {
    const size = data.getUint32(offset + 4, true);
    const start = offset + 8;
    if (start + size > end) throw new Error("This WAV recording is incomplete or corrupted.");
    if (tag(offset) === "fmt ") {
      if (size < 16) throw new Error("The WAV format header is invalid.");
      const format = data.getUint16(start, true);
      const channels = data.getUint16(start + 2, true);
      const sampleRate = data.getUint32(start + 4, true);
      byteRate = data.getUint32(start + 8, true);
      blockAlign = data.getUint16(start + 12, true);
      if (![1, 3, 65534].includes(format) || !channels || !sampleRate || !blockAlign || byteRate !== sampleRate * blockAlign) {
        throw new Error("Please use an uncompressed PCM or floating-point WAV recording.");
      }
    }
    if (tag(offset) === "data") audioBytes += size;
    offset = start + size + (size % 2);
  }
  if (!byteRate || !audioBytes || audioBytes % blockAlign) throw new Error("This WAV recording contains no valid audio.");
  return audioBytes / byteRate;
}

export async function validateReference(file: File) {
  if (!file.name.toLowerCase().endsWith(".wav")) throw new Error("Please upload a WAV recording.");
  if (!file.size) throw new Error("The recording is empty.");
  if (file.size > 10 * 1024 * 1024) throw new Error("The recording must be 10 MB or smaller.");
  const buffer = await file.arrayBuffer();
  const duration = wavDuration(buffer);
  if (duration > 30) throw new Error("The recording must be 30 seconds or shorter.");
  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(buffer);
    if (!decoded.length || decoded.duration > 30) throw new Error("The recording must contain up to 30 seconds of audio.");
    for (let channel = 0; channel < decoded.numberOfChannels; channel++) {
      if (!decoded.getChannelData(channel).every(Number.isFinite)) throw new Error("The recording contains invalid audio samples.");
    }
    return decoded.duration;
  } catch (error) {
    throw new Error(error instanceof Error && error.message.startsWith("The recording") ? error.message : "This recording could not be decoded. Try another WAV file.");
  } finally {
    await context.close();
  }
}
