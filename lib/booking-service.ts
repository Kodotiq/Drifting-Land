import type {PrismaClient} from '@prisma/client';
import {prisma} from './prisma';
import {bookingPrice,slotIsFuture,validDate} from './catalog';
import {synchronizeSlots} from './management';
import {minutes} from './operations';
import {phoneSchema,findPhoneUser} from './phone';
import {availability} from './availability';
import {z} from 'zod';
export type BookingInput={slotId:string;packageId:string;driverCount:number;fullName?:string;phone?:string;office?:boolean;collectPayment?:boolean;expectedPrice?:number;expectedMinutes?:number};
const optionalName=z.string().trim().max(80).optional();
export async function reserveRace(input:BookingInput,actorId:string|null,db:PrismaClient=prisma) {
  return db.$transaction(async tx=>{
    const actor=actorId?await tx.user.findUnique({where:{id:actorId}}):null;
    const staff=actor&&['ADMIN','STAFF'].includes(actor.role);
    if(input.office&&!staff)throw new Error('Not authorized to create this booking.');
    const phone=phoneSchema.parse(input.phone??actor?.phone??'');
    const fullName=optionalName.parse(input.fullName);
    const selected=await tx.racePackage.findUnique({where:{id:input.packageId}});
    if(!selected?.isActive)throw new Error('This package is no longer available. Refresh the page and choose another.');
    if((input.expectedPrice!==undefined&&input.expectedPrice!==selected.price)||(input.expectedMinutes!==undefined&&input.expectedMinutes!==selected.minutes))throw new Error('This package has changed. Refresh the page to review the latest price and duration before booking.');
    const totalPrice=bookingPrice(selected,input.driverCount);
    const original=await tx.timeSlot.findUnique({where:{id:input.slotId}});
    if(!original||!validDate(original.date)||!slotIsFuture(original.date,original.startTime))throw new Error('This session is no longer available.');
    await synchronizeSlots(tx,original.date);
    const slot=await tx.timeSlot.findUniqueOrThrow({where:{id:original.id},include:{bookings:{where:{status:{in:['CONFIRMED','COMPLETED','PENDING']}}}}});
    if(!slot.isActive)throw new Error('This session is no longer available.');
    if(selected.minutes>minutes(slot.endTime)-minutes(slot.startTime))throw new Error('This package is longer than the selected session. Choose a longer session or another package.');
    const fleet=await tx.kart.count({where:{isOperational:true}});
    const counts=availability(Math.min(slot.maxCapacity,fleet),slot.bookings.filter(b=>b.status!=='PENDING').reduce((s,b)=>s+b.driverCount,0),slot.bookings.filter(b=>b.status==='PENDING').reduce((s,b)=>s+b.driverCount,0));
    if(input.driverCount>counts.confirmable)throw new Error('Not enough karts in this session. Please choose another time.');
    const existing=await findPhoneUser(tx,phone);
    const customer=existing??await tx.user.create({data:{phone,fullName:fullName||`Driver ${phone.slice(-4)}`}});
    if(!input.office&&await tx.booking.findFirst({where:{userId:customer.id,slotId:slot.id,status:'PENDING'}}))throw new Error('There is already a pending request for this phone and session. Contact the desk or sign in to view its status.');
    const status=input.office?'CONFIRMED':'PENDING';
    const booking=await tx.booking.create({data:{code:`DL-${crypto.randomUUID().slice(0,8).toUpperCase()}`,userId:customer.id,slotId:slot.id,driverCount:input.driverCount,packageId:selected.id,packageName:selected.name,packageNameAr:selected.ar,packageMinutes:selected.minutes,totalPrice,status,createdInOffice:!!input.office}});
    if(input.office&&input.collectPayment)await tx.payment.create({data:{bookingId:booking.id,amount:booking.totalPrice,receivedById:actor!.id}});
    await tx.notification.create({data:{userId:customer.id,titleEn:input.office?'Your race is confirmed':'Booking request received — awaiting approval',titleAr:input.office?'تم تأكيد سباقك':'تم استلام طلب الحجز — بانتظار الموافقة',bodyEn:`${booking.code} · ${slot.date} at ${slot.startTime}. ${input.office?'Pay at the desk.':'This is not a confirmed place. Arena staff must approve your request.'}`,bodyAr:`${booking.code} · ${slot.date} الساعة ${slot.startTime}. ${input.office?'الدفع في المكتب.':'هذا ليس مكانًا مؤكدًا. يجب موافقة إدارة الحلبة.'}`}});
    return {...booking,waiting:!input.office&&input.driverCount>counts.available};
  },{timeout:15000});
}
export async function changeBookingStatus(id:string,status:string,actorId:string,db:PrismaClient=prisma) {
  return db.$transaction(async tx=>{
    const actor=await tx.user.findUnique({where:{id:actorId}});
    const booking=await tx.booking.findUnique({where:{id},include:{slot:true}});
    const staff=!!actor&&['ADMIN','STAFF'].includes(actor.role);
    if(!actor||!booking||(!staff&&booking.userId!==actor.id))throw new Error('Booking not found.');
    if(!staff&&(status!=='CANCELLED'||!slotIsFuture(booking.slot.date,booking.slot.startTime)))throw new Error('You can only cancel your own future requests or races.');
    const transitions:Record<string,string[]>={PENDING:['CONFIRMED','REJECTED','CANCELLED'],CONFIRMED:['COMPLETED','CANCELLED']};
    if(!transitions[booking.status]?.includes(status))throw new Error('This booking has already been updated, or this change is not allowed.');
    if(status==='CONFIRMED'){
      if(!slotIsFuture(booking.slot.date,booking.slot.startTime))throw new Error('This session has already started.');
      await synchronizeSlots(tx,booking.slot.date);
      const slot=await tx.timeSlot.findUniqueOrThrow({where:{id:booking.slotId}});
      if(!slot.isActive||booking.packageMinutes>minutes(slot.endTime)-minutes(slot.startTime))throw new Error('This session no longer fits the requested race.');
      const [fleet,used]=await Promise.all([tx.kart.count({where:{isOperational:true}}),tx.booking.aggregate({where:{slotId:slot.id,status:{in:['CONFIRMED','COMPLETED']}},_sum:{driverCount:true}})]);
      if(booking.driverCount>Math.min(slot.maxCapacity,fleet)-(used._sum.driverCount??0))throw new Error('Not enough karts to approve this request. Another booking already holds those places.');
    }
    const changed=await tx.booking.updateMany({where:{id,status:booking.status},data:{status}});
    if(!changed.count)throw new Error('This booking has already been updated.');
    const title=status==='CONFIRMED'?'Booking approved — your place is confirmed':status==='REJECTED'?'Booking request declined':status==='CANCELLED'?'Booking cancelled':'Race completed';
    const titleAr=status==='CONFIRMED'?'تمت الموافقة — مكانك مؤكد':status==='REJECTED'?'تم رفض طلب الحجز':status==='CANCELLED'?'تم إلغاء الحجز':'اكتمل السباق';
    await tx.notification.create({data:{userId:booking.userId,titleEn:title,titleAr,bodyEn:`${booking.code} · ${booking.slot.date} at ${booking.slot.startTime}.`,bodyAr:`${booking.code} · ${booking.slot.date} الساعة ${booking.slot.startTime}.`}});
  },{timeout:15000});
}
