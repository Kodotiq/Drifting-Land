'use server';
import { prisma } from '@/lib/prisma';
import { currentUser, requireUser, signIn, signOut } from '@/lib/auth';
import { reserveRace, changeBookingStatus, type BookingInput } from '@/lib/booking-service';
import { hash } from 'bcryptjs';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import {headers} from 'next/headers';
import {phoneSchema,normalizePhone,findPhoneUser} from '@/lib/phone';
import {limitPublicRequests} from '@/lib/request-limit';
import { AuthError } from 'next-auth';
const identity = z.object({fullName:z.string().trim().min(2).max(80), phone:phoneSchema,email:z.union([z.email(),z.literal('')]).optional(),password:z.string().min(8).max(128)});
export async function registerAction(_: unknown, form: FormData) {
  const data = identity.safeParse(Object.fromEntries(form));
  if (!data.success) return {error:'Enter your name, a valid phone number and a password of at least 8 characters.'};
  try { await prisma.user.create({data:{...data.data,email:data.data.email || null,password:await hash(data.data.password,12)}}); }
  catch { return {error:'An account or booking history already exists for this phone or email. Use Phone history sign-in with a code from staff.'}; }
  await signIn('credentials',{phone:data.data.phone,password:data.data.password,redirectTo:'/dashboard'});
  return {error:''};
}
export async function loginAction(_: unknown, form: FormData) {
  try { const user=await findPhoneUser(prisma,normalizePhone(String(form.get('phone')??''))); await signIn('credentials',{phone:form.get('phone'),password:form.get('password'),redirectTo:user&&['ADMIN','STAFF'].includes(user.role)?'/admin/dashboard':'/dashboard'}); }
  catch (error) { if (error instanceof AuthError) return {error:'Phone number or password is incorrect. After repeated attempts, wait 15 minutes.'}; throw error; }
  return {error:''};
}
export async function logoutAction() { await signOut({redirectTo:'/'}); }
export async function createBooking(input: BookingInput) {
  try {
    const user=input.office?await requireUser(true):await currentUser();
    if(!input.office){const phone=phoneSchema.parse(input.phone??user?.phone??'');const h=await headers();await limitPublicRequests('booking-phone',phone,6,3600000);await limitPublicRequests('booking-ip',(h.get('x-forwarded-for')??h.get('x-real-ip')??'unknown').split(',')[0].trim(),40,600000);}
    const booking=await reserveRace(input,user?.id??null);
    revalidatePath('/dashboard');revalidatePath('/admin/dashboard');
    return {success:true,code:booking.code,id:booking.id,status:booking.status,waiting:booking.waiting};
  } catch(e) {return {error:e instanceof z.ZodError?'Enter a valid driver name and phone number.':e instanceof Error?e.message:'Could not create booking.'};}
}
export async function updateBooking(id:string,status:string) {
  try {
    const user=await requireUser();
    await changeBookingStatus(id,status,user.id);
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
    const bookings=await tx.booking.aggregate({where:{slotId,status:{in:['CONFIRMED','COMPLETED']}},_sum:{driverCount:true}});
    if(capacity<(bookings._sum.driverCount??0))return {error:'Capacity cannot be below confirmed drivers.'};
    await tx.timeSlot.update({where:{id:slotId},data:{maxCapacity:capacity}});revalidatePath('/admin/dashboard');return {success:true};
  });
}
export async function markRead() {
  const user=await requireUser();
  await prisma.notification.updateMany({where:{userId:user.id,isRead:false},data:{isRead:true}});
  revalidatePath('/dashboard');
}

export async function phoneLoginAction(_:unknown,form:FormData){
  try {
    const phone=phoneSchema.parse(form.get('phone'));
    await limitPublicRequests('phone-login',phone,15,600000);
    await signIn('phone-code',{phone,code:form.get('code'),redirectTo:'/dashboard'});
  }catch(e){if(e instanceof AuthError)return {error:'The code is invalid or expired. Ask staff for a new code.'};if(e instanceof z.ZodError)return {error:'Enter a valid phone number and the six-digit code from staff.'};if(e instanceof Error&&e.message.startsWith('Too many'))return {error:e.message};throw e;}
  return {error:''};
}
