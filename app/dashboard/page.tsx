import {requireUser} from '@/lib/auth';
import {prisma} from '@/lib/prisma';
import {slotIsFuture} from '@/lib/catalog';
import {MyRaces} from '@/components/my-races';
import {T} from '@/components/locale';
import Link from 'next/link';
import {ArrowUpRight} from 'lucide-react';
export default async function Dashboard(){const user=await requireUser();const bookings=await prisma.booking.findMany({where:{userId:user.id},include:{slot:true},orderBy:{createdAt:'desc'}});const upcoming=bookings.filter(b=>b.status==='CONFIRMED'&&slotIsFuture(b.slot.date,b.slot.startTime));return <section><div className="dash-header"><div><h1><T en="YOUR PADDOCK." ar="منطقتك الخاصة."/></h1><p><T en={`Good to see you, ${user.fullName.split(' ')[0]}. Let’s make some laps.`} ar={`أهلاً ${user.fullName.split(' ')[0]}. حان وقت السباق.`}/></p></div><Link className="button small" href="/booking"><T en="Book a race" ar="احجز سباقًا"/><ArrowUpRight size={16}/></Link></div><div className="stat-grid"><div className="stat-card"><span><T en="Upcoming races" ar="السباقات القادمة"/></span><strong>{upcoming.length.toString().padStart(2,'0')}</strong></div><div className="stat-card"><span><T en="Completed sessions" ar="الجلسات المكتملة"/></span><strong>{bookings.filter(b=>b.status==='COMPLETED').length.toString().padStart(2,'0')}</strong></div><div className="stat-card"><span><T en="Due at the desk" ar="المبلغ عند المكتب"/></span><strong>{upcoming.reduce((s,b)=>s+b.totalPrice,0)} <small>LYD</small></strong></div></div><MyRaces bookings={bookings}/></section>;}
