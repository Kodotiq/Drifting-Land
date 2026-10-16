import { getSlots } from '@/lib/slots';
export async function GET(request: Request) {
  const date = new URL(request.url).searchParams.get('date') ?? '';
  return Response.json(await getSlots(date));
}
