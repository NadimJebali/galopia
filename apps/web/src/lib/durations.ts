/** 2 h 05 min 09 s as "2:05:09", 4 min 05 s as "4:05": how timing sheets write durations. */
export function formatDuration(ms: number) {
  const total = Math.round(Math.abs(ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}
