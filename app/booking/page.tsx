import {BookingWizard} from '@/components/booking-wizard';
import {currentUser} from '@/lib/auth';
import {prisma} from '@/lib/prisma';
import {T} from '@/components/locale';
import Link from 'next/link';
export default async function Booking({searchParams}:{searchParams:Promise<{package?:string}>}){
  const query=await searchParams,user=await currentUser();const packages=await prisma.racePackage.findMany({where:{isActive:true},orderBy:[{sortOrder:'asc'},{id:'asc'}]});const hours=await prisma.operatingHours.findMany({orderBy:{weekday:'asc'}});const initial=packages.some(p=>p.id===query.package)?query.package!:packages[0]?.id??'';
  return <main className="container"><div className="page-header"><div className="breadcrumb"><Link href="/">Drifting Land</Link> / <T en="Book a race" ar="احجز سباقًا"/></div><div className="eyebrow orange"><span/> THE STARTING LINE</div><h1><T en="YOUR NEXT RACE REQUEST." ar="طلب سباقك القادم."/></h1><p><T en="Choose a race and submit your phone number. No login needed; staff approval confirms your place." ar="اختر السباق وأرسل رقم هاتفك دون تسجيل دخول. تؤكد الإدارة مكانك بعد الموافقة."/></p></div><div className="page-body"><BookingWizard packages={packages} hours={hours} initialPackage={initial} user={user?{name:user.fullName,phone:user.phone}:null}/></div></main>;
}
