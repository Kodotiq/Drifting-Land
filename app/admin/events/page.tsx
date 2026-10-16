import {requireUser} from '@/lib/auth';
import {prisma} from '@/lib/prisma';
import {EventManager} from '@/components/event-manager';
export default async function Page(){await requireUser(true);const events=await prisma.event.findMany({orderBy:{eventDate:'desc'}});return <EventManager events={events.map(e=>({...e,eventDate:e.eventDate.toISOString()}))}/>;}
