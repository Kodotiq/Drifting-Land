import {requireUser} from '@/lib/auth';
import {prisma} from '@/lib/prisma';
import {localDate} from '@/lib/catalog';
import {redirect} from 'next/navigation';
import {ScheduleManager} from '@/components/schedule-manager';
export default async function Page(){
  const user=await requireUser(true);if(user.role!=='ADMIN')redirect('/admin/dashboard');
  const [week,overrides,longest]=await Promise.all([prisma.operatingHours.findMany({orderBy:{weekday:'asc'}}),prisma.scheduleOverride.findMany({where:{date:{gte:localDate()}},orderBy:{date:'asc'}}),prisma.racePackage.aggregate({where:{isActive:true},_max:{minutes:true}})]);
  return <ScheduleManager week={week} overrides={overrides} longestPackage={longest._max.minutes??0}/>;
}
