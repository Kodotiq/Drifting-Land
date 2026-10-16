import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';
const db=new PrismaClient();
async function main(){
  for(let i=1;i<=10;i++) await db.kart.upsert({where:{kartNumber:i},create:{kartNumber:i},update:{}});
  const phone=process.env.SEED_ADMIN_PHONE, password=process.env.SEED_ADMIN_PASSWORD;
  if(phone&&password) {
    if(password.length<12) throw new Error('SEED_ADMIN_PASSWORD must have at least 12 characters.');
    await db.user.upsert({where:{phone},create:{fullName:'Track Manager',phone,password:await hash(password,12),role:'ADMIN'},update:{}});
    console.log('Initial administrator is ready.');
  }
  console.log('Fleet initialized. Prices and operating hours are demonstration settings.');
}
main().finally(()=>db.$disconnect());
