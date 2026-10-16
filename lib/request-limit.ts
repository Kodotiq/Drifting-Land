import {createHmac} from 'node:crypto';
import {prisma} from './prisma';
export async function limitPublicRequests(kind:string,value:string,maximum:number,windowMs:number) {
  const secret=process.env.AUTH_SECRET;
  if(!secret)throw new Error('Booking is temporarily unavailable.');
  const key=createHmac('sha256',secret).update(`${kind}:${value}`).digest('hex'),now=new Date();
  const allowed=await prisma.$transaction(async tx=>{
    const row=await tx.requestLimit.findUnique({where:{key}});
    if(!row || now.getTime()-row.windowStart.getTime()>=windowMs){await tx.requestLimit.upsert({where:{key},create:{key,windowStart:now,count:1},update:{windowStart:now,count:1}});return true;}
    if(row.count>=maximum)return false;
    await tx.requestLimit.update({where:{key},data:{count:{increment:1}}});return true;
  });
  if(!allowed)throw new Error('Too many requests. Please wait and try again, or contact the desk.');
}
