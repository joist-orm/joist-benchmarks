import postgres, { type PostgresClient } from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import { type AllOperations, type Context, getDatabaseUrl, type Operation } from "seed-data";
import { bulkCreate } from "./bulk-create.ts";
import { bulkLoad } from "./bulk-load.ts";
import { findInLoop } from "./find-in-loop.ts";
import { loadInLoop } from "./load-in-loop.ts";
import type { Contract } from "./prisma/contract.d.ts";
import contractJson from "./prisma/contract.json" with { type: "json" };
import { simpleCreate } from "./simple-create.ts";

export type PrismaContext = Context & { db: PostgresClient<Contract> };
export type PrismaOperation = Operation<PrismaContext>;

/** Return all operations supported by the Prisma 8 benchmark. */
export function getOperations(): AllOperations<PrismaContext> {
  return { bulkCreate, bulkLoad, simpleCreate, loadInLoop, findInLoop };
}

/** Create a Prisma 8 client for the benchmark database. */
export async function getContext(): Promise<Pick<PrismaContext, "db" | "shutdown">> {
  const db = postgres({
    contract: contractFromJson<Contract>(contractJson),
    url: getDatabaseUrl("prisma_v8"),
    // `sql/init.sql` creates our tables, so Prisma's migrations never signed the database with our contract.
    // By default, Prisma would log a warning about the missing signature on the first query.
    verifyContractSignature: false,
  });
  return { db, shutdown: () => db.close() };
}
