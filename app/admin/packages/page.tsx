import {requireUser} from '@/lib/auth';
import {prisma} from '@/lib/prisma';
import {redirect} from 'next/navigation';
import {PackageManager} from '@/components/package-manager';
export default async function Page(){const user=await requireUser(true);if(user.role!=='ADMIN')redirect('/admin/dashboard');return <PackageManager packages={await prisma.racePackage.findMany({orderBy:[{sortOrder:'asc'},{id:'asc'}]})}/>;}
