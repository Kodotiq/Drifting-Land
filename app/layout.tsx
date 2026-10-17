import type {Metadata} from 'next';
import './globals.css';
import {LocaleProvider} from '@/components/locale';
import {Nav} from '@/components/nav';
import {Footer} from '@/components/footer';
import {currentUser} from '@/lib/auth';
import {prisma} from '@/lib/prisma';
export const metadata:Metadata={title:{default:'Drifting Land — Find your racing line',template:'%s | Drifting Land'},description:'The turn for professionals. Explore Drifting Land Kart Racing Arena in Tripoli and reserve your next race.'};
export default async function RootLayout({children}:{children:React.ReactNode}){
  const user=await currentUser();const unread=user?await prisma.notification.count({where:{userId:user.id,isRead:false}}):0;
  return <html lang="ar" dir="rtl" suppressHydrationWarning><body><LocaleProvider><Nav user={user?{name:user.fullName,staff:['ADMIN','STAFF'].includes(user.role)}:null} unread={unread}/>{children}<Footer/></LocaleProvider></body></html>;
}
