import type {Prisma} from '@prisma/client';
import {z} from 'zod';
export function normalizePhone(value:string) {
  let phone=value.trim().replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-1632)).replace(/[۰-۹]/g,d=>String(d.charCodeAt(0)-1776)).replace(/[\s()\-]/g,'').replace(/^00/,'+');
  if(/^\+218\d{9}$/.test(phone))phone=`0${phone.slice(4)}`;
  return phone;
}
export const phoneSchema=z.string().max(50).transform(normalizePhone).pipe(z.string().regex(/^\+?\d{9,15}$/,'Enter a valid phone number.'));
export async function findPhoneUser(db:Prisma.TransactionClient,phone:string) {
  const canonical=normalizePhone(phone);
  const variants=[canonical];
  if(/^0\d{9}$/.test(canonical))variants.push(`+218${canonical.slice(1)}`);
  const users=await db.user.findMany({where:{phone:{in:variants}},take:2});
  if(users.length>1)throw new Error('Please ask arena staff to resolve the duplicate phone profiles.');
  return users[0]??null;
}
