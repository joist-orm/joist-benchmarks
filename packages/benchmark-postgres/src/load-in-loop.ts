import { bulkCreate } from "./bulk-create.ts";
import { cleanDatabase, PostgresOperation } from "./index.ts";

export const loadInLoop: PostgresOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    const { sql } = ctx;
    const authors = await sql`SELECT id, first_name FROM author`;

    let checksum = 0;
    await Promise.all(
      authors.map(async (author) => {
        // Load the author's books using a tagged template literal
        const result = await sql`
          SELECT title FROM book WHERE author_id = ${author.id}
        `;
        checksum += author.first_name.length;
        for (const book of result) checksum += book.title.length;
      }),
    );
    return checksum;
  },
};
