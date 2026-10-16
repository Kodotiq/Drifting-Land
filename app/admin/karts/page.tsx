import {requireUser} from '@/lib/auth';
import {prisma} from '@/lib/prisma';
import {KartFleet} from '@/components/kart-fleet';
export default async function Page(){await requireUser(true);return <KartFleet karts={await prisma.kart.findMany({orderBy:{kartNumber:'asc'}})}/>;}
