import {prisma} from '@/lib/prisma';
import {T} from '@/components/locale';
import {EventList} from '@/components/event-list';
export default async function Events(){const events=await prisma.event.findMany({where:{eventDate:{gte:new Date()}},orderBy:{eventDate:'asc'}});return <main className="container"><div className="page-header"><div className="eyebrow orange"><span/> OFF THE EVERYDAY. ON THE GRID.</div><h1><T en="RACE NIGHTS. REAL RIVALRIES." ar="ليالي السباق. منافسات حقيقية."/></h1><p><T en="The next big race starts here. Discover what’s happening at Drifting Land." ar="السباق الكبير القادم يبدأ هنا. اكتشف ما يحدث في دريفتنج لاند."/></p></div><div className="page-body"><EventList events={events.map(e=>({...e,eventDate:e.eventDate.toISOString()}))}/></div></main>;}
