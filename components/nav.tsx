'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {Flag,ArrowUpRight,Menu,X,Bell,UserRound} from 'lucide-react';
import {useState} from 'react';
import {useLocale} from './locale';
export function Brand(){return <Link className="brand" href="/" aria-label="Drifting Land home"><span className="brand-icon"><Flag size={24} fill="currentColor"/></span><span>DRIFTING<span className="brand-bottom">LAND<span className="brand-small">KART RACING ARENA</span></span></span></Link>;}
export function Nav({user,unread}:{user:{name:string;staff:boolean}|null;unread:number}){
  const {t,lang,toggle}=useLocale(),path=usePathname();const [open,setOpen]=useState(false);
  const links=[['/','The arena','الحلبة'],['/#experience','The experience','التجربة'],['/#packages','Race packages','باقات السباق'],['/events','Events','الفعاليات']];
  return <header className="nav"><div className="nav-inner"><Brand/><nav className={open?'nav-links open':'nav-links'} aria-label="Main navigation">{links.map(([href,en,ar])=><Link key={href} href={href} onClick={()=>setOpen(false)} className={path===href?'active':''}>{t(en,ar)}</Link>)}<Link className="mobile-account" href={user?'/dashboard':'/login'} onClick={()=>setOpen(false)}>{t(user?'My races':'Log in',user?'سباقاتي':'تسجيل الدخول')}</Link><Link className="mobile-account" href="/dashboard/notifications" onClick={()=>setOpen(false)}>{t('Notifications','الإشعارات')}</Link></nav><div className="nav-actions"><button className="language" onClick={toggle}>{lang==='en'?'العربية':'English'}<span>⌄</span></button>{user?<><Link className="notification" href="/dashboard/notifications" aria-label={`${unread} unread notifications`}><Bell size={18}/>{unread>0&&<i/>}</Link><Link aria-label={t(user.staff?'Office':'My races',user.staff?'المكتب':'سباقاتي')} className="account-link" href={user.staff?'/admin/dashboard':'/dashboard'}><UserRound size={18}/><span>{t(user.staff?'Office':'My races',user.staff?'المكتب':'سباقاتي')}</span></Link></>:<Link className="login-link" href="/login">{t('Log in','دخول')}</Link>}<Link href="/booking" className="button small">{t('Book a race','احجز سباقك')}<ArrowUpRight size={16}/></Link><button className="menu-button" onClick={()=>setOpen(!open)} aria-label="Toggle menu" aria-expanded={open}>{open?<X/>:<Menu/>}</button></div></div></header>;
}
