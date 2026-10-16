import type { PrismaClient } from '@prisma/client';
import { prisma } from './prisma';
import { bookingPrice, slotIsFuture, validDate } from './catalog';
import { synchronizeSlots } from './management';
import { minutes } from './operations';
import { z } from 'zod';
export type BookingInput={slotId:string;packageId:string;driverCount:number;fullName?:string;phone?:string;office?:boolean;expectedPrice?:number;expectedMinutes?:number};
const guestSchema=z.object({fullName:z.string().trim().min(2).max(80),phone:z.string().trim().regex(/^\+?\d{9,15}$/)});
export async function reserveRace(input:BookingInput,actorId:string,db:PrismaClient=prisma) {
  return db.$transaction(async tx=>{
    const actor=await tx.user.findUnique({where:{id:actorId}});
    if(!actor || (input.office&&!['ADMIN','STAFF'].includes(actor.role)))throw new Error('Not authorized to create this booking.');
    const selected=await tx.racePackage.findUnique({where:{id:input.packageId}});
    if(!selected?.isActive)throw new Error('This package is no longer available. Refresh the page and choose another.');
    if((input.expectedPrice!==undefined&&input.expectedPrice!==selected.price)||(input.expectedMinutes!==undefined&&input.expectedMinutes!==selected.minutes))throw new Error('This package has changed. Refresh the page to review the latest price and duration before booking.');
    const totalPrice=bookingPrice(selected,input.driverCount);
    const original=await tx.timeSlot.findUnique({where:{id:input.slotId}});
    if(!original || !validDate(original.date)||!slotIsFuture(original.date,original.startTime))throw new Error('This session is no longer available.');
    await synchronizeSlots(tx,original.date);
    const slot=await tx.timeSlot.findUniqueOrThrow({where:{id:original.id},include:{bookings:{where:{status:'CONFIRMED'}}}});
    if(!slot.isActive)throw new Error('This session is no longer available.');
    if(selected.minutes>minutes(slot.endTime)-minutes(slot.startTime))throw new Error('This package is longer than the selected session. Choose a longer session or another package.');
    const fleet=await tx.kart.count({where:{isOperational:true}});
    const available=Math.min(slot.maxCapacity,fleet)-slot.bookings.reduce((sum,b)=>sum+b.driverCount,0);
    if(input.driverCount>available)throw new Error('Not enough karts in this session. Please choose another time.');
    let userId=actor.id;
    if(input.office){
      const guest=guestSchema.parse({fullName:input.fullName,phone:input.phone});
      const customer=await tx.user.upsert({where:{phone:guest.phone},create:guest,update:{}});
      userId=customer.id;
    }
    const booking=await tx.booking.create({data:{code:`DL-${crypto.randomUUID().slice(0,8).toUpperCase()}`,userId,slotId:slot.id,driverCount:input.driverCount,packageId:selected.id,packageName:selected.name,packageNameAr:selected.ar,packageMinutes:selected.minutes,totalPrice,createdInOffice:!!input.office}});
    await tx.notification.create({data:{userId,titleEn:'You’re on the starting grid!',titleAr:'أنت على خط الانطلاق!',bodyEn:`Booking ${booking.code} · ${slot.date} at ${slot.startTime}. Pay ${totalPrice} LYD at the desk.`,bodyAr:`الحجز ${booking.code} · ${slot.date} الساعة ${slot.startTime}. الدفع في المكتب: ${totalPrice} د.ل.`}});
    return booking;
  },{timeout:15000});
}
