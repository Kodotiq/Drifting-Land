import {currentUser} from '@/lib/auth';
import {prisma} from '@/lib/prisma';
import QRCode from 'qrcode';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
  const user=await currentUser();if(!user)return new Response('Unauthorized',{status:401});
  const {id}=await params;const booking=await prisma.booking.findUnique({where:{id},include:{slot:true}});
  if(!booking||(booking.userId!==user.id&&!['STAFF','ADMIN'].includes(user.role)))return new Response('Not found',{status:404});
  if(!['CONFIRMED','COMPLETED'].includes(booking.status))return new Response('This request is not a confirmed race ticket.',{status:409});
  const png=await QRCode.toBuffer(JSON.stringify({ticket:booking.code,date:booking.slot.date,time:booking.slot.startTime,drivers:booking.driverCount,status:booking.status}),{width:500,margin:2});
  const download=new URL(request.url).searchParams.has('download');
  return new Response(new Uint8Array(png),{headers:{'Content-Type':'image/png','Cache-Control':'private, no-store',...(download?{'Content-Disposition':`attachment; filename="${booking.code}.png"`}:{})}});
}
