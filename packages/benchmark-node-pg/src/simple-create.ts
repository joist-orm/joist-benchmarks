import { cleanDatabase, NodePgOperation } from "./index.ts";

export const simpleCreate: NodePgOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
  },

  async run(ctx) {
    const { pool, seedData } = ctx;
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      // The driver rejects a reused statement name if a different batch size changes the SQL.
      if (seedData.authors.length > 0) {
        const authorValues: (number | string)[] = [];
        const authorPlaceholders: string[] = [];
        seedData.authors.forEach((author, i) => {
          const offset = i * 4;
          authorPlaceholders.push(`($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4})`);
          authorValues.push(author.id, author.firstName, author.lastName, author.email);
        });
        await client.query({
          name: `insert-authors-${authorPlaceholders.length}`,
          text: `INSERT INTO author (id, first_name, last_name, email) VALUES ${authorPlaceholders.join(", ")}`,
          values: authorValues,
        });
      }

      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  },
};
