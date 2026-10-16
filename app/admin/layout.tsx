import {currentUser} from '@/lib/auth';
import {redirect} from 'next/navigation';
import {Sidebar} from '@/components/sidebar';
export default async function Layout({children}:{children:React.ReactNode}){const user=await currentUser();if(!user)redirect('/login');if(!['ADMIN','STAFF'].includes(user.role))redirect('/dashboard');return <main className="container dashboard-layout"><Sidebar staff admin={user.role==='ADMIN'}/>{children}</main>;}
