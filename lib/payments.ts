import type {PrismaClient} from '@prisma/client';
import {prisma} from './prisma';
export async function recordCashPayment(bookingId:string,actorId:string,db:PrismaClient=prisma) {
  return db.$transaction(async tx=>{
    const actor=await tx.user.findUnique({where:{id:actorId}});
    if(!actor||!['ADMIN','STAFF'].includes(actor.role))throw new Error('Only staff can record payments.');
    const booking=await tx.booking.findUnique({where:{id:bookingId},include:{payment:true}});
    if(!booking||!['CONFIRMED','COMPLETED'].includes(booking.status))throw new Error('Only confirmed or completed bookings can be marked paid.');
    if(booking.payment)throw new Error('A payment has already been recorded for this booking.');
    return tx.payment.create({data:{bookingId,amount:booking.totalPrice,receivedById:actor.id}});
  });
}
export async function refundCashPayment(bookingId:string,actorId:string,db:PrismaClient=prisma) {
  return db.$transaction(async tx=>{
    const actor=await tx.user.findUnique({where:{id:actorId}});
    if(actor?.role!=='ADMIN')throw new Error('Only administrators can record a refund.');
    const changed=await tx.payment.updateMany({where:{bookingId,refundedAt:null},data:{refundedAt:new Date(),refundedById:actor.id}});
    if(!changed.count)throw new Error('No unrefunded payment found.');
  });
}
export function incomePeriods(now=new Date()) {
  const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Tripoli',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
  const day=new Date(`${date}T00:00:00+02:00`),weekday=new Date(`${date}T12:00:00Z`).getUTCDay();
  const week=new Date(day.getTime()-((weekday+6)%7)*86400000);
  const [year,month]=date.split('-').map(Number);
  const monthStart=new Date(`${date.slice(0,7)}-01T00:00:00+02:00`);
  const nextMonth=new Date(Date.UTC(year,month,1)-2*3600000);
  return {day:{start:day,end:new Date(day.getTime()+86400000)},week:{start:week,end:new Date(week.getTime()+7*86400000)},month:{start:monthStart,end:nextMonth}};
}
export async function getIncomeStats(db:PrismaClient=prisma,now=new Date()) {
  const periods=incomePeriods(now);
  const results=await Promise.all(Object.entries(periods).map(async([key,range])=>{
    const [paid,refunded]=await Promise.all([db.payment.aggregate({where:{paidAt:{gte:range.start,lt:range.end}},_sum:{amount:true},_count:true}),db.payment.aggregate({where:{refundedAt:{gte:range.start,lt:range.end}},_sum:{amount:true}})]);
    const collected=paid._sum.amount??0,refunds=refunded._sum.amount??0;
    return [key,{collected,refunds,net:collected-refunds,payments:paid._count}] as const;
  }));
  return Object.fromEntries(results) as Record<'day'|'week'|'month',{collected:number;refunds:number;net:number;payments:number}>;
}
