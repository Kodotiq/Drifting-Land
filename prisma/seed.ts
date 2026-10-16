import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';
import { defaultPackages } from '../lib/catalog';
const db=new PrismaClient();
async function main(){
  for(const [sortOrder,p] of defaultPackages.entries())await db.racePackage.upsert({where:{id:p.id},create:{...p,sortOrder,isActive:true},update:{}});
  for(let weekday=0;weekday<7;weekday++)await db.operatingHours.upsert({where:{weekday},create:{weekday},update:{}});
  for(let i=1;i<=10;i++) await db.kart.upsert({where:{kartNumber:i},create:{kartNumber:i},update:{}});
  const phone=process.env.SEED_ADMIN_PHONE, password=process.env.SEED_ADMIN_PASSWORD;
  if(phone&&password) {
    if(password.length<12) throw new Error('SEED_ADMIN_PASSWORD must have at least 12 characters.');
    await db.user.upsert({where:{phone},create:{fullName:'Track Manager',phone,password:await hash(password,12),role:'ADMIN'},update:{}});
    console.log('Initial administrator is ready.');
  }
  console.log('Fleet and defaults initialized. Existing package and schedule settings preserved.');
}
main().finally(()=>db.$disconnect());
