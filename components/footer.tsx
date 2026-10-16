import {Brand} from './nav';
import Link from 'next/link';
import {T} from './locale';
export function Footer(){return <footer className="footer"><div className="container footer-main"><Brand/><p><T en="Find your line. Leave your mark." ar="ارسم مسارك. واترك بصمتك."/></p><div><span>TRIPOLI, LIBYA</span><Link href="/admin/dashboard"><T en="Staff access ↗" ar="دخول الموظفين ↗"/></Link></div></div><div className="container footer-bottom"><span>© {new Date().getFullYear()} Drifting Land. <T en="All rights reserved." ar="جميع الحقوق محفوظة."/></span><span><T en="Tripoli, Libya · Find your racing line" ar="طرابلس، ليبيا · اكتشف مسارك على الحلبة"/></span></div></footer>;}
