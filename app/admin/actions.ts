'use server';
import { requireUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { packageSchema } from '@/lib/operations';
import { saveWeek, saveDateRule, removeDateRule } from '@/lib/management';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {phoneSchema,findPhoneUser} from '@/lib/phone';
import {issuePhoneCode} from '@/lib/phone-access';
import {recordCashPayment,refundCashPayment} from '@/lib/payments';
type ActionResult={success?:boolean;error?:string};

async function admin() {
  const user=await requireUser(true);
  if(user.role!=='ADMIN')throw new Error('Only administrators can change packages and operating hours.');
  return user;
}
function errorResult(e:unknown) {return {error:e instanceof z.ZodError?e.issues.map(i=>i.message).join(' '):e instanceof Error?e.message:'Could not save changes.'};}
function refresh() {revalidatePath('/','layout');}
export async function savePackage(input:unknown):Promise<ActionResult> {
  try {
    await admin();
    const {id,...data}=packageSchema.parse(input);
    if(id)await prisma.racePackage.update({where:{id},data});
    else await prisma.racePackage.create({data});
    refresh();return {success:true};
  }catch(e){return errorResult(e);}
}
export async function saveOperatingWeek(input:unknown):Promise<ActionResult> {
  try {await admin();await saveWeek(input);refresh();return {success:true};}catch(e){return errorResult(e);}
}
export async function saveScheduleDate(date:string,input:unknown):Promise<ActionResult> {
  try {await admin();await saveDateRule(date,input);refresh();return {success:true};}catch(e){return errorResult(e);}
}
export async function resetScheduleDate(date:string):Promise<ActionResult> {
  try {await admin();await removeDateRule(date);refresh();return {success:true};}catch(e){return errorResult(e);}
}
export async function findDeskCustomer(phone:string) {
  await requireUser(true);
  const parsed=phoneSchema.safeParse(phone);if(!parsed.success)return null;
  const user=await findPhoneUser(prisma,parsed.data);
  return user?{fullName:user.fullName,phone:user.phone}:null;
}
export async function generateHistoryCode(phone:string):Promise<{error?:string;code?:string;phone?:string;expiresAt?:string}>{
  try{const user=await requireUser(true);return await issuePhoneCode(phone,user.id);}catch(e){return errorResult(e);}
}
export async function markCashPaid(bookingId:string):Promise<ActionResult>{
  try{const user=await requireUser(true);await recordCashPayment(bookingId,user.id);refresh();return {success:true};}catch(e){return errorResult(e);}
}
export async function markCashRefunded(bookingId:string):Promise<ActionResult>{
  try{const user=await requireUser(true);await refundCashPayment(bookingId,user.id);refresh();return {success:true};}catch(e){return errorResult(e);}
}
