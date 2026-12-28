import { bulkCreate } from "./bulk-create.ts";
import { cleanDatabase, NodePgOperation } from "./index.ts";

export const loadInLoop: NodePgOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    const { pool } = ctx;
    const authors = await pool.query("SELECT id, first_name FROM author");

    let checksum = 0;
    await Promise.all(
      authors.rows.map(async (author) => {
        // Load the author's books using a prepared statement
        const result = await pool.query({
          name: "load-books-by-author",
          text: `SELECT title FROM book WHERE author_id = $1`,
          values: [author.id],
        });
        checksum += author.first_name.length;
        for (const book of result.rows) checksum += book.title.length;
      }),
    );
    return checksum;
  },
};
