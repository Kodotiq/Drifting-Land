'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {Flag,Bell,CalendarDays,Car,LogOut,ArrowUpRight,LayoutDashboard,Tags,Clock3} from 'lucide-react';
import {logoutAction} from '@/app/actions';
import {useLocale} from './locale';
export function Sidebar({staff=false,admin=false}:{staff?:boolean;admin?:boolean}){
  const {t}=useLocale(),path=usePathname();
  const links=staff?[{href:'/admin/dashboard',en:'Race desk',ar:'مكتب السباق',icon:LayoutDashboard},{href:'/admin/events',en:'Event manager',ar:'إدارة الفعاليات',icon:CalendarDays},...(admin?[{href:'/admin/packages',en:'Race packages',ar:'باقات السباق',icon:Tags},{href:'/admin/schedule',en:'Hours & schedule',ar:'المواعيد والجدول',icon:Clock3}]:[]),{href:'/admin/karts',en:'Kart fleet',ar:'أسطول الكارت',icon:Car},{href:'/dashboard',en:'My account',ar:'حسابي',icon:ArrowUpRight}]:[{href:'/dashboard',en:'My races',ar:'سباقاتي',icon:Flag},{href:'/dashboard/notifications',en:'Notifications',ar:'الإشعارات',icon:Bell}];
  return <aside className="sidebar"><div className="eyebrow">{t(staff?'TRACK OPERATIONS':'DRIVER PADDOCK',staff?'عمليات الحلبة':'منطقة السائق')}</div>{links.map(l=><Link key={l.href} href={l.href} className={path===l.href?'selected':''}><l.icon size={16}/>{t(l.en,l.ar)}</Link>)}<form action={logoutAction}><button><LogOut size={15}/>{t('Log out','تسجيل الخروج')}</button></form></aside>;
}
