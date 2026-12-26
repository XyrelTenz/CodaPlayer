export function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

export function formatHoursMinutes(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Deterministic normalized harmonic bar heights (0.18..1.0) per track ID */
export function generateWaveform(seed: string, barCount = 56): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < barCount; i++) {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    const raw = ((hash >>> 0) % 1000) / 1000;
    const pos = i / Math.max(1, barCount - 1);
    // Natural song envelope: softer intro/outro, energetic chorus valleys
    const envelope =
      0.34 +
      0.56 * Math.sin(pos * Math.PI) +
      0.16 * Math.sin(pos * Math.PI * 3.2 + 0.4);
    const val = Math.max(0.16, Math.min(1, envelope * (0.45 + raw * 0.68)));
    bars.push(val);
  }
  return bars;
}
