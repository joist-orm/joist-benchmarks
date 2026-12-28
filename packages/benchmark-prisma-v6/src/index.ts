import { AllOperations, Context, Operation } from "seed-data";
import { bulkCreate } from "./bulk-create.ts";
import { bulkLoad } from "./bulk-load.ts";
import { loadInLoop } from "./load-in-loop.ts";
import { simpleCreate } from "./simple-create.ts";
import { findInLoop } from "./find-in-loop.ts";
import { PrismaClient } from "./prisma-client/index.js";

export type PrismaContext = Context & { prisma: PrismaClient };
export type PrismaOperation = Operation<PrismaContext>;

const prisma = new PrismaClient();

export function getOperations(): AllOperations<PrismaContext> {
  return { bulkCreate, bulkLoad, simpleCreate, loadInLoop, findInLoop };
}

export async function getContext(): Promise<any> {
  return { prisma, shutdown: () => prisma.$disconnect() };
}
