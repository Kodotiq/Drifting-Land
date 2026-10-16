export const packages = [
  { id: 'sprint', name: 'The Sprint', ar: 'السباق السريع', minutes: 10, price: 40, min: 1, desc: 'Your first taste of the racing line.', descAr: 'خطوتك الأولى على خط السباق.' },
  { id: 'grand-prix', name: 'Grand Prix', ar: 'الجائزة الكبرى', minutes: 20, price: 65, min: 1, desc: 'More laps. More time to find your limit.', descAr: 'لفات أكثر. ووقت أطول لتتحدى نفسك.' },
  { id: 'crew', name: 'The Crew', ar: 'تحدي الأصدقاء', minutes: 20, price: 60, min: 2, desc: 'Bring your rivals. Leave as legends.', descAr: 'اجمع أصدقاءك وانطلقوا نحو التحدي.' },
] as const;
export function localDate(offset = 0) {
  const now = new Date(); now.setUTCDate(now.getUTCDate() + offset);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Tripoli', year:'numeric', month:'2-digit', day:'2-digit' }).format(now);
}
export function validDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T12:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0,10) === date && date >= localDate() && date <= localDate(30);
}
export function slotIsFuture(date: string, time: string) { return new Date(`${date}T${time}:00+02:00`).getTime() > Date.now(); }
export function bookingPrice(packageId: string, drivers: number) {
  const selected = packages.find(p => p.id === packageId);
  if (!selected || !Number.isInteger(drivers) || drivers < selected.min || drivers > 10) throw new Error('Choose a valid package and driver count.');
  return selected.price * drivers;
}
