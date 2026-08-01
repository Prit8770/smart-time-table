/**
 * Shared PrismaClient singleton.
 *
 * Prisma 7 requires a driver adapter — `new PrismaClient()` with no options
 * throws PrismaClientInitializationError. Import this module instead of
 * instantiating PrismaClient anywhere else, so there is exactly one
 * connection pool and one place the adapter is configured.
 */
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import dotenv from 'dotenv';

dotenv.config();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is not set in backend/.env');
}

const adapter = new PrismaPg({ connectionString });

export const prisma = new PrismaClient({ adapter });
export default prisma;
