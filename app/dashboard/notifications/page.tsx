import {requireUser} from '@/lib/auth';
import {prisma} from '@/lib/prisma';
import {Notifications} from '@/components/notifications';
export default async function Page(){const user=await requireUser();const items=await prisma.notification.findMany({where:{userId:user.id},orderBy:{createdAt:'desc'}});return <Notifications items={items.map(n=>({...n,createdAt:n.createdAt.toISOString()}))}/>;}
