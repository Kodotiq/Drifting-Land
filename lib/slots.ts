import type {PrismaClient} from '@prisma/client';
import { prisma } from './prisma';
import { validDate, slotIsFuture } from './catalog';
import {availability} from './availability';
import { synchronizeSlots } from './management';
export async function getSlots(date: string,db:PrismaClient=prisma) {
  if (!validDate(date)) return [];
  return db.$transaction(async tx=>{
    await synchronizeSlots(tx,date);
    const fleet=await tx.kart.count({where:{isOperational:true}});
    const slots=await tx.timeSlot.findMany({where:{date,isActive:true},orderBy:{startTime:'asc'},include:{bookings:{where:{status:{in:['CONFIRMED','COMPLETED','PENDING']}},select:{driverCount:true,status:true}}}});
    return slots.map(({bookings,...slot})=>{
      const counts=availability(Math.min(slot.maxCapacity,fleet),bookings.filter(b=>b.status!=='PENDING').reduce((n,b)=>n+b.driverCount,0),bookings.filter(b=>b.status==='PENDING').reduce((n,b)=>n+b.driverCount,0));
      return {...slot,...counts,...(!slotIsFuture(date,slot.startTime)?{available:0,confirmable:0}:{})};
    });
  },{timeout:15000});
}
