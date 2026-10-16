import { prisma } from './prisma';
import { validDate, slotIsFuture } from './catalog';
import { synchronizeSlots } from './management';
export async function getSlots(date: string) {
  if (!validDate(date)) return [];
  return prisma.$transaction(async tx=>{
    await synchronizeSlots(tx,date);
    const fleet=await tx.kart.count({where:{isOperational:true}});
    const slots=await tx.timeSlot.findMany({where:{date,isActive:true},orderBy:{startTime:'asc'},include:{bookings:{where:{status:'CONFIRMED'},select:{driverCount:true}}}});
    return slots.map(({bookings,...slot})=>({...slot,available:slotIsFuture(date,slot.startTime)?Math.max(0,Math.min(slot.maxCapacity,fleet)-bookings.reduce((n,b)=>n+b.driverCount,0)):0}));
  },{timeout:15000});
}
