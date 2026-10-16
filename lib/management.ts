import type { Prisma, PrismaClient } from '@prisma/client';
import { prisma } from './prisma';
import { localDate, slotIsFuture, validDate } from './catalog';
import { minutes, sessionTimes, weekSchema, ruleSchema, type ScheduleRule } from './operations';
type DB = Prisma.TransactionClient;
export async function dateSchedule(db:DB,date:string):Promise<ScheduleRule> {
  const override=await db.scheduleOverride.findUnique({where:{date}});
  if(override)return override;
  const weekday=new Date(`${date}T12:00:00Z`).getUTCDay();
  const rule=await db.operatingHours.findUnique({where:{weekday}});
  if(!rule)throw new Error('Operating hours have not been initialized.');
  return rule;
}
// Retain slot IDs and capacity settings. Never move or hide a confirmed race.
export async function synchronizeSlots(db:DB,date:string) {
  const schedule=await dateSchedule(db,date);
  const desired=sessionTimes(schedule).filter(t=>slotIsFuture(date,t.startTime));
  const existing=await db.timeSlot.findMany({where:{date},include:{bookings:{where:{status:{in:['CONFIRMED','COMPLETED']}},select:{id:true}}}});
  for(const slot of existing) {
    if(!slotIsFuture(date,slot.startTime))continue;
    const replacement=desired.find(t=>t.startTime===slot.startTime);
    if(slot.bookings.length && (!replacement || replacement.endTime!==slot.endTime)) {
      throw new Error(`Schedule conflicts with a confirmed booking on ${date} at ${slot.startTime}. Cancel or complete that booking before changing these hours.`);
    }
  }
  for(const slot of existing) {
    if(!slotIsFuture(date,slot.startTime))continue;
    const replacement=desired.find(t=>t.startTime===slot.startTime);
    const invalid=await db.booking.findMany({where:{slotId:slot.id,status:'PENDING',...(!replacement?{}:{packageMinutes:{gt:minutes(replacement.endTime)-minutes(replacement.startTime)}})},select:{id:true,userId:true,code:true}});
    if(invalid.length){
      await db.booking.updateMany({where:{id:{in:invalid.map(b=>b.id)},status:'PENDING'},data:{status:'REJECTED'}});
      await db.notification.createMany({data:invalid.map(b=>({userId:b.userId,titleEn:'Booking request declined — schedule changed',titleAr:'تم رفض طلب الحجز — تغير الجدول',bodyEn:`${b.code}: this session is no longer offered. Please choose another time.`,bodyAr:`${b.code}: هذه الجلسة لم تعد متاحة. يرجى اختيار موعد آخر.`}))});
    }
    await db.timeSlot.update({where:{id:slot.id},data:{isActive:!!replacement,...(replacement?{endTime:replacement.endTime}:{})}});
  }
  for(const time of desired) {
    await db.timeSlot.upsert({where:{date_startTime:{date,startTime:time.startTime}},create:{date,...time,maxCapacity:10},update:{isActive:true,endTime:time.endTime}});
  }
  return schedule;
}
export async function saveWeek(input:unknown,db:PrismaClient=prisma) {
  const rules=weekSchema.parse(input);
  return db.$transaction(async tx=>{
    for(const rule of rules)await tx.operatingHours.upsert({where:{weekday:rule.weekday},create:rule,update:rule});
    const dates=await tx.timeSlot.findMany({where:{date:{gte:localDate()}},distinct:['date'],select:{date:true}});
    for(const {date} of dates)await synchronizeSlots(tx,date);
  },{timeout:20000});
}
export async function saveDateRule(date:string,input:unknown,db:PrismaClient=prisma) {
  if(!validDate(date))throw new Error('Choose a date in the next 30 days.');
  const rule=ruleSchema.parse(input);
  await db.$transaction(async tx=>{
    await tx.scheduleOverride.upsert({where:{date},create:{date,...rule},update:rule});
    await synchronizeSlots(tx,date);
  });
}
export async function removeDateRule(date:string,db:PrismaClient=prisma) {
  if(!validDate(date))throw new Error('Choose a date in the next 30 days.');
  await db.$transaction(async tx=>{
    await tx.scheduleOverride.deleteMany({where:{date}});
    await synchronizeSlots(tx,date);
  });
}
