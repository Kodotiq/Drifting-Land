import { PrismaClient } from '@prisma/client';
const globalDB = globalThis as unknown as { prisma?: PrismaClient };
export const prisma = globalDB.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== 'production') globalDB.prisma = prisma;
