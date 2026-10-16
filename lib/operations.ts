import { z } from 'zod';
export const dayNames = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
export const dayNamesAr = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
export const timeSchema = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
export const ruleSchema = z.object({
  opensAt: timeSchema, closesAt: timeSchema,
  slotMinutes: z.coerce.number().int().min(5).max(120), isClosed: z.boolean(),
}).refine(r => r.isClosed || minutes(r.closesAt) - minutes(r.opensAt) >= r.slotMinutes, {
  message: 'Closing must be later than opening, with room for at least one full session. Use same-day hours.',
});
export const weekSchema = z.array(ruleSchema.and(z.object({weekday:z.number().int().min(0).max(6)}))).length(7)
  .refine(rows => new Set(rows.map(r=>r.weekday)).size===7, 'Set each weekday exactly once.');
export const packageSchema = z.object({
  id:z.string().min(1).max(100).optional(),
  name:z.string().trim().min(2).max(80), ar:z.string().trim().min(2).max(80),
  desc:z.string().trim().min(3).max(300), descAr:z.string().trim().min(3).max(300),
  price:z.coerce.number().int().min(0).max(10000), minutes:z.coerce.number().int().min(5).max(120),
  min:z.coerce.number().int().min(1).max(10), isActive:z.boolean(),sortOrder:z.coerce.number().int().min(0).max(1000),
});
export type ScheduleRule = z.infer<typeof ruleSchema>;
export type WeeklyRule = ScheduleRule & {weekday:number};
export function minutes(time:string) { const [h,m]=time.split(':').map(Number);return h*60+m; }
function time(value:number) { return `${Math.floor(value/60).toString().padStart(2,'0')}:${(value%60).toString().padStart(2,'0')}`; }
export function sessionTimes(rule:ScheduleRule) {
  const valid=ruleSchema.parse(rule);
  if(valid.isClosed)return [];
  const result:{startTime:string;endTime:string}[]=[];
  for(let start=minutes(valid.opensAt);start+valid.slotMinutes<=minutes(valid.closesAt);start+=valid.slotMinutes) {
    result.push({startTime:time(start),endTime:time(start+valid.slotMinutes)});
  }
  return result;
}
