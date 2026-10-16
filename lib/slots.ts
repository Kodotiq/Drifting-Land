import { prisma } from './prisma';
import { validDate, slotIsFuture } from './catalog';
export async function getSlots(date: string) {
  if (!validDate(date)) return [];
  const fleet = await prisma.kart.count({where:{isOperational:true}});
  const capacity = Math.min(10, fleet);
  const times = Array.from({length:18}, (_,i) => {
    const h = 16 + Math.floor(i/3), m = (i%3)*20;
    return { startTime: `${h.toString().padStart(2,'0')}:${m.toString().padStart(2,'0')}`, endTime:`${(m===40?h+1:h).toString().padStart(2,'0')}:${(m===40?0:m+20).toString().padStart(2,'0')}` };
  });
  await prisma.$transaction(times.filter(t=>slotIsFuture(date,t.startTime)).map(t=>prisma.timeSlot.upsert({where:{date_startTime:{date,startTime:t.startTime}},create:{date,...t,maxCapacity:10},update:{}})));
  const slots = await prisma.timeSlot.findMany({where:{date},orderBy:{startTime:'asc'},include:{bookings:{where:{status:'CONFIRMED'},select:{driverCount:true}}}});
  return slots.map(({bookings,...s})=>({...s,available:slotIsFuture(date,s.startTime)?Math.max(0,Math.min(s.maxCapacity,capacity)-bookings.reduce((n,b)=>n+b.driverCount,0)):0}));
}
