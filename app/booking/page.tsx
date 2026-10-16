import {BookingWizard} from '@/components/booking-wizard';
import {currentUser} from '@/lib/auth';
import {packages} from '@/lib/catalog';
import {T} from '@/components/locale';
import Link from 'next/link';
export default async function Booking({searchParams}:{searchParams:Promise<{package?:string}>}){
  const query=await searchParams,user=await currentUser();const initial=packages.some(p=>p.id===query.package)?query.package!:'sprint';
  return <main className="container"><div className="page-header"><div className="breadcrumb"><Link href="/">Drifting Land</Link> / <T en="Book a race" ar="احجز سباقًا"/></div><div className="eyebrow orange"><span/> THE STARTING LINE</div><h1><T en="YOUR NEXT GREAT LAP." ar="لفتك الرائعة القادمة."/></h1><p><T en="Pick your session. Find your time. We’ll see you on the grid." ar="اختر جلستك وموعدك. نراك على خط الانطلاق."/></p></div><div className="page-body"><BookingWizard initialPackage={initial} user={user?{name:user.fullName,phone:user.phone}:null}/></div></main>;
}
