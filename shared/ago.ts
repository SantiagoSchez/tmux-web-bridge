/** «ahora», «hace 3 min», «hace 2 h», «hace 3 d»: how long ago `t` was at `now` (both epoch ms). */
export function agoText(t: number, now: number): string {
  const s = Math.max(0, (now - t) / 1000);
  if (s < 60) return 'ahora';
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86_400) return `hace ${Math.floor(s / 3600)} h`;
  return `hace ${Math.floor(s / 86_400)} d`;
}
