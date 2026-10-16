'use server';
import { requireUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { packageSchema } from '@/lib/operations';
import { saveWeek, saveDateRule, removeDateRule } from '@/lib/management';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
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
  if(!/^\+?\d{9,15}$/.test(phone))return null;
  return prisma.user.findUnique({where:{phone},select:{fullName:true,phone:true}});
}
