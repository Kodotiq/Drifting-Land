import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { compare } from 'bcryptjs';
import {normalizePhone,findPhoneUser} from './phone';
import {verifyPhoneCode} from './phone-access';
import { prisma } from './prisma';
const attempts = new Map<string, { count: number; expires: number }>();
export const { handlers, auth, signIn, signOut } = NextAuth({
  pages: { signIn: '/login' },
  session: { strategy: 'jwt' },
  providers: [Credentials({ credentials: { phone: {}, password: {} }, async authorize(credentials) {
    const phone = normalizePhone(String(credentials.phone ?? ''));
    const password = String(credentials.password ?? '');
    if (!/^\+?\d{9,15}$/.test(phone) || password.length > 128) return null;
    const key = attempts.get(phone);
    if (key && key.expires > Date.now() && key.count >= 8) return null;
    if (attempts.size > 10000) attempts.clear();
    attempts.set(phone, { count: key && key.expires > Date.now() ? key.count + 1 : 1, expires: Date.now() + 900000 });
    const user = await findPhoneUser(prisma,phone);
    if (!user?.password || !(await compare(password, user.password))) return null;
    attempts.delete(phone);
    return { id: user.id, name: user.fullName, email: user.email };
  } }),Credentials({id:'phone-code',name:'Phone history access',credentials:{phone:{},code:{}},async authorize(credentials){const user=await verifyPhoneCode(String(credentials.phone??''),String(credentials.code??''));return user?{id:user.id,name:user.fullName,email:user.email}:null;}})],
  callbacks: {
    jwt({ token, user }) { if (user) token.userId = user.id; return token; },
    session({ session, token }) { if (session.user) session.user.id = String(token.userId); return session; },
  },
});
export async function currentUser() {
  const session = await auth();
  return session?.user?.id ? prisma.user.findUnique({ where: { id: session.user.id } }) : null;
}
export async function requireUser(staff = false) {
  const user = await currentUser();
  if (!user || (staff && !['ADMIN','STAFF'].includes(user.role))) throw new Error('Please sign in with an authorized account.');
  return user;
}
