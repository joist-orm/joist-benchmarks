import { AllOperations, Context, Operation } from "seed-data";
import { bulkCreate } from "./bulk-create.ts";
import { bulkLoad } from "./bulk-load.ts";
import { loadInLoop } from "./load-in-loop.ts";
import { simpleCreate } from "./simple-create.ts";
import { findInLoop } from "./find-in-loop.ts";
import { Pool } from "postgrejs";

export type PostgrejsContext = Context & { pool: Pool };
export type PostgrejsOperation = Operation<PostgrejsContext>;

export function getOperations(): AllOperations<PostgrejsContext> {
  return { bulkCreate, bulkLoad, simpleCreate, loadInLoop, findInLoop };
}

/** Use the same pipeline setting for pooled reads and the transaction's inserts. */
export async function getContext(pipeline = true): Promise<Pick<PostgrejsContext, "pool" | "shutdown">> {
  const pool = new Pool({
    host: "localhost",
    port: 5432,
    user: "postgres",
    password: "postgres",
    database: "benchmark",
    applicationName: "postgrejs",
    objectRows: true,
    pipeline,
    min: 1,
    max: 10,
    // This causes extra statements to be issued
    rollbackOnError: false,
  });
  return { pool, shutdown: () => pool.close() };
}
