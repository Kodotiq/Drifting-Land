import {prisma} from '@/lib/prisma';
import {KartFleet} from '@/components/kart-fleet';
export default async function Page(){return <KartFleet karts={await prisma.kart.findMany({orderBy:{kartNumber:'asc'}})}/>;}
