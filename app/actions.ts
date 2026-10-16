'use server';
import { prisma } from '@/lib/prisma';
import { requireUser, signIn, signOut } from '@/lib/auth';
import { bookingPrice, slotIsFuture, validDate } from '@/lib/catalog';
import { hash } from 'bcryptjs';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { AuthError } from 'next-auth';
const identity = z.object({fullName:z.string().trim().min(2).max(80), phone:z.string().trim().regex(/^\+?\d{9,15}$/),email:z.union([z.email(),z.literal('')]).optional(),password:z.string().min(8).max(128)});
export async function registerAction(_: unknown, form: FormData) {
  const data = identity.safeParse(Object.fromEntries(form));
  if (!data.success) return {error:'Enter your name, a valid phone number and a password of at least 8 characters.'};
  try { await prisma.user.create({data:{...data.data,email:data.data.email || null,password:await hash(data.data.password,12)}}); }
  catch { return {error:'An account with this phone or email already exists.'}; }
  await signIn('credentials',{phone:data.data.phone,password:data.data.password,redirectTo:'/dashboard'});
  return {error:''};
}
export async function loginAction(_: unknown, form: FormData) {
  try { await signIn('credentials',{phone:form.get('phone'),password:form.get('password'),redirectTo:'/dashboard'}); }
  catch (error) { if (error instanceof AuthError) return {error:'Phone number or password is incorrect. After repeated attempts, wait 15 minutes.'}; throw error; }
  return {error:''};
}
export async function logoutAction() { await signOut({redirectTo:'/'}); }
export async function createBooking(input: {slotId:string;packageId:string;driverCount:number;fullName?:string;phone?:string;office?:boolean}) {
  try {
    const user = await requireUser(!!input.office);
    const totalPrice = bookingPrice(input.packageId,input.driverCount);
    const result = await prisma.$transaction(async tx => {
      const slot = await tx.timeSlot.findUnique({where:{id:input.slotId},include:{bookings:{where:{status:'CONFIRMED'}}}});
      if (!slot || !validDate(slot.date) || !slotIsFuture(slot.date,slot.startTime)) throw new Error('This session is no longer available.');
      const fleet = await tx.kart.count({where:{isOperational:true}});
      const available = Math.min(slot.maxCapacity,fleet)-slot.bookings.reduce((sum,b)=>sum+b.driverCount,0);
      if (input.driverCount>available) throw new Error('Not enough karts in this session. Please choose another time.');
      let userId = user.id;
      if (input.office) {
        const guest = identity.omit({password:true,email:true}).parse({fullName:input.fullName,phone:input.phone});
        const found = await tx.user.upsert({where:{phone:guest.phone},create:guest,update:{}});
        userId = found.id;
      }
      const booking = await tx.booking.create({data:{code:`DL-${crypto.randomUUID().slice(0,8).toUpperCase()}`,userId,slotId:slot.id,driverCount:input.driverCount,packageId:input.packageId,totalPrice,createdInOffice:!!input.office}});
      await tx.notification.create({data:{userId,titleEn:'You’re on the starting grid!',titleAr:'أنت على خط الانطلاق!',bodyEn:`Booking ${booking.code} · ${slot.date} at ${slot.startTime}. Pay ${totalPrice} LYD at the desk.`,bodyAr:`الحجز ${booking.code} · ${slot.date} الساعة ${slot.startTime}. الدفع في المكتب: ${totalPrice} د.ل.`}});
      return booking;
    });
    revalidatePath('/dashboard'); revalidatePath('/admin/dashboard');
    return {success:true,code:result.code};
  } catch(e) { return {error:e instanceof z.ZodError?'Enter a valid driver name and phone number.':e instanceof Error?e.message:'Could not create booking.'}; }
}
export async function updateBooking(id:string,status:string) {
  try {
    const user=await requireUser();
    const booking=await prisma.booking.findUnique({where:{id},include:{slot:true}});
    if (!booking || (booking.userId!==user.id && !['ADMIN','STAFF'].includes(user.role))) throw new Error('Booking not found.');
    const staff=['ADMIN','STAFF'].includes(user.role);
    if (!['CANCELLED','COMPLETED'].includes(status) || (!staff && status!=='CANCELLED')) throw new Error('Not authorized.');
    if (!staff && !slotIsFuture(booking.slot.date,booking.slot.startTime)) throw new Error('Past sessions cannot be cancelled.');
    const changed=await prisma.booking.updateMany({where:{id,status:'CONFIRMED'},data:{status}});
    if(!changed.count) throw new Error('This booking has already been updated.');
    revalidatePath('/dashboard');revalidatePath('/admin/dashboard'); return {success:true};
  } catch(e) {return {error:e instanceof Error?e.message:'Unable to update booking.'};}
}
export async function publishEvent(form:FormData) {
  try {
    const user=await requireUser(true);
    const data=z.object({titleEn:z.string().trim().min(3).max(100),titleAr:z.string().trim().min(3).max(100),descEn:z.string().trim().min(10).max(2000),descAr:z.string().trim().min(10).max(2000),eventDate:z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).refine(v=>!Number.isNaN(Date.parse(v+'+02:00'))&&new Date(v+'+02:00')>new Date()),entryFee:z.coerce.number().int().min(0).max(10000)}).parse(Object.fromEntries(form));
    await prisma.$transaction(async tx=>{
      const event=await tx.event.create({data:{...data,eventDate:new Date(data.eventDate+'+02:00'),createdById:user.id}});
      const users=await tx.user.findMany({where:{role:'CUSTOMER'},select:{id:true}});
      await tx.notification.createMany({data:users.map(u=>({userId:u.id,titleEn:`New event: ${event.titleEn}`,titleAr:`فعالية جديدة: ${event.titleAr}`,bodyEn:event.descEn,bodyAr:event.descAr}))});
    });
    revalidatePath('/events');revalidatePath('/admin/events');revalidatePath('/dashboard');return {success:true};
  } catch(e) {return {error:e instanceof z.ZodError?'Complete both languages and choose a future date.':e instanceof Error?e.message:'Could not publish event.'};}
}
export async function updateKart(id:string,operational:boolean,notes:string) {
  await requireUser(true);
  await prisma.kart.update({where:{id},data:{isOperational:operational,notes:notes.slice(0,500)}});
  revalidatePath('/admin/karts');revalidatePath('/admin/dashboard');
}
export async function updateCapacity(slotId:string,capacity:number) {
  await requireUser(true);
  if(!Number.isInteger(capacity)||capacity<0||capacity>10)return {error:'Capacity must be between 0 and 10.'};
  return prisma.$transaction(async tx=>{
    const bookings=await tx.booking.aggregate({where:{slotId,status:'CONFIRMED'},_sum:{driverCount:true}});
    if(capacity<(bookings._sum.driverCount??0))return {error:'Capacity cannot be below confirmed drivers.'};
    await tx.timeSlot.update({where:{id:slotId},data:{maxCapacity:capacity}});revalidatePath('/admin/dashboard');return {success:true};
  });
}
export async function markRead() {
  const user=await requireUser();
  await prisma.notification.updateMany({where:{userId:user.id,isRead:false},data:{isRead:true}});
  revalidatePath('/dashboard');
}
