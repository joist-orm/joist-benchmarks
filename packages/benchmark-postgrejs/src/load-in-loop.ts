import { bulkCreate } from "./bulk-create.ts";
import { cleanDatabase, PostgrejsOperation } from "./index.ts";

export const loadInLoop: PostgrejsOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    const { pool } = ctx;
    const authors = await pool.query("SELECT id, first_name FROM author");

    let checksum = 0;
    await Promise.all(
      authors.rows!.map(async (author: any) => {
        // Load the author's books using a parameterized query
        const result = await pool.query(`SELECT title FROM book WHERE author_id = $1`, { params: [author.id] });
        checksum += author.first_name.length;
        for (const book of result.rows!) checksum += book.title.length;
      }),
    );
    return checksum;
  },
};
