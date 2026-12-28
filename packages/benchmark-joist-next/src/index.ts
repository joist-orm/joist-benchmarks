import { PostgresDriver } from "joist-orm/pg";
import pg from "pg";
import { type AllOperations, type Context, getDatabaseUrl, type Operation } from "seed-data";
import { bulkCreate } from "./bulk-create.ts";
import { bulkLoad } from "./bulk-load.ts";
import { findInLoop } from "./find-in-loop.ts";
import { loadInLoop } from "./load-in-loop.ts";
import { simpleCreate } from "./simple-create.ts";

const { Pool } = pg;

export type JoistContext = Context & { driver: PostgresDriver; preload: boolean };
export type JoistOperation = Operation<JoistContext>;

/** Create a Joist Next context using normal relationship loading. */
export async function getContext(): Promise<Pick<JoistContext, "driver" | "shutdown" | "preload">> {
  const pool = new Pool({ connectionString: getDatabaseUrl("joist_next") });
  const driver = new PostgresDriver(pool);
  return { driver, shutdown: () => pool.end(), preload: false };
}

/** Create a Joist Next context using JSON aggregate preloading. */
export async function getContextPreload(): Promise<Pick<JoistContext, "driver" | "shutdown" | "preload">> {
  const pool = new Pool({ connectionString: getDatabaseUrl("joist_next") });
  const driver = new PostgresDriver(pool);
  return { driver, shutdown: () => pool.end(), preload: true };
}

/** Return all operations supported by the Joist Next benchmark. */
export function getOperations(): AllOperations<JoistContext> {
  return { bulkCreate, bulkLoad, simpleCreate, loadInLoop, findInLoop };
}
