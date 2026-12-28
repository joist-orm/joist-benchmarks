import { cleanDatabase, PostgrejsOperation } from "./index.ts";

export const simpleCreate: PostgrejsOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
  },

  async run(ctx) {
    const { pool, seedData } = ctx;
    const conn = await pool.acquire();
    try {
      // Keep BEGIN and COMMIT unprepared so pg_stat_statements counts both.
      await conn.query("BEGIN", { prepare: false });
      const authorValues: (number | string)[] = [];
      const authorPlaceholders: string[] = [];
      seedData.authors.forEach((author, i) => {
        const offset = i * 4;
        authorPlaceholders.push(`($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4})`);
        authorValues.push(author.id, author.firstName, author.lastName, author.email);
      });
      await conn.query(
        `INSERT INTO author (id, first_name, last_name, email) VALUES ${authorPlaceholders.join(", ")}`,
        { params: authorValues },
      );
      await conn.query("COMMIT", { prepare: false });
    } catch (e) {
      await conn.query("ROLLBACK");
      throw e;
    } finally {
      await pool.release(conn);
    }
  },
};
