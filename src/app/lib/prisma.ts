import { PrismaClient } from '@prisma/client';

// Add prisma to the NodeJS global type.
// This is done to prevent TypeScript errors when we attach the client to the global object.
declare global {
  var prisma: PrismaClient | undefined;
}

// This is the core of the solution.
// We check if a prisma instance already exists on the global object.
// If it doesn't, we create a new one.
// The `global` object is not affected by hot-reloading.
const prisma = global.prisma || new PrismaClient();

// In development, we attach the prisma instance to the global object.
// This ensures that on the next hot-reload, the existing instance is reused.
if (process.env.NODE_ENV === 'development') {
  global.prisma = prisma;
}

export default prisma;
