import {createHmac,randomInt,timingSafeEqual} from 'node:crypto';
import type {PrismaClient} from '@prisma/client';
import {prisma} from './prisma';
import {findPhoneUser,phoneSchema} from './phone';
function digest(userId:string,code:string,secret:string){return createHmac('sha256',secret).update(`${userId}:${code}`).digest('hex');}
export async function issuePhoneCode(phone:string,actorId:string,db:PrismaClient=prisma,secret=process.env.AUTH_SECRET,now=new Date()) {
  if(!secret)throw new Error('Phone access is unavailable.');
  const canonical=phoneSchema.parse(phone);
  return db.$transaction(async tx=>{
    const actor=await tx.user.findUnique({where:{id:actorId}});
    if(!actor||!['ADMIN','STAFF'].includes(actor.role))throw new Error('Only staff can issue history access codes.');
    const user=await findPhoneUser(tx,canonical);
    if(!user)throw new Error('No bookings or customer profile found for this phone.');
    if(user.role!=='CUSTOMER')throw new Error('Staff accounts must use their password.');
    const code=String(randomInt(100000,1000000)),expiresAt=new Date(now.getTime()+10*60*1000);
    const data={codeHash:digest(user.id,code,secret),expiresAt,attempts:0,usedAt:null};
    await tx.phoneAccessCode.upsert({where:{userId:user.id},create:{userId:user.id,...data},update:data});
    return {code,expiresAt:expiresAt.toISOString(),phone:user.phone};
  });
}
export async function verifyPhoneCode(phone:string,code:string,db:PrismaClient=prisma,secret=process.env.AUTH_SECRET,now=new Date()) {
  if(!secret||!/^\d{6}$/.test(code))return null;
  const parsed=phoneSchema.safeParse(phone);if(!parsed.success)return null;
  return db.$transaction(async tx=>{
    const user=await findPhoneUser(tx,parsed.data);
    if(!user||user.role!=='CUSTOMER')return null;
    const row=await tx.phoneAccessCode.findUnique({where:{userId:user.id}});
    if(!row||row.usedAt||row.expiresAt<=now||row.attempts>=5)return null;
    const valid=timingSafeEqual(Buffer.from(row.codeHash,'hex'),Buffer.from(digest(user.id,code,secret),'hex'));
    await tx.phoneAccessCode.update({where:{userId:user.id},data:{attempts:{increment:1},...(valid?{usedAt:now}:{})}});
    return valid?user:null;
  });
}
