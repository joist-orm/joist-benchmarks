import { PostgresDriver } from "joist-orm/pg";
import pg from "pg";
import { AllOperations, Context, getDatabaseUrl, Operation } from "seed-data";
import { bulkCreate } from "./bulk-create.ts";
import { bulkLoad } from "./bulk-load.ts";
import { loadInLoop } from "./load-in-loop.ts";
import { findInLoop } from "./find-in-loop.ts";
import { simpleCreate } from "./simple-create.ts";

const { Pool } = pg;

export type JoistContext = Context & { driver: PostgresDriver };
export type JoistOperation = Operation<JoistContext>;

export async function getContext(): Promise<Pick<JoistContext, "driver" | "shutdown">> {
  const pool = new Pool({ connectionString: getDatabaseUrl("joist_v2") });
  const driver = new PostgresDriver(pool);
  return { driver, shutdown: () => pool.end() };
}

export function getOperations(): AllOperations<JoistContext> {
  return { bulkCreate, bulkLoad, simpleCreate, loadInLoop, findInLoop };
}
