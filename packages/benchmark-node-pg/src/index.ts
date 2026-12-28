import { AllOperations, Context, getDatabaseUrl, Operation } from "seed-data";
import { bulkCreate } from "./bulk-create.ts";
import { bulkLoad } from "./bulk-load.ts";
import { loadInLoop } from "./load-in-loop.ts";
import { simpleCreate } from "./simple-create.ts";
import { findInLoop } from "./find-in-loop.ts";
import pg from "pg";

const { Pool } = pg;

export type NodePgContext = Context & { pool: pg.Pool };
export type NodePgOperation = Operation<NodePgContext>;

export function getOperations(): AllOperations<NodePgContext> {
  return { bulkCreate, bulkLoad, simpleCreate, loadInLoop, findInLoop };
}

/** Allow the serial comparison to disable pipelining without changing the pool size. */
export async function getContext(pipeline = true): Promise<Pick<NodePgContext, "pool" | "shutdown">> {
  const pool = new Pool({ connectionString: getDatabaseUrl("node_pg"), pipeline });
  return { pool, shutdown: () => pool.end() };
}
