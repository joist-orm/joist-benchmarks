import { bulkCreate } from "./bulk-create.ts";
import { cleanDatabase, NodePgOperation } from "./index.ts";

export const findInLoop: NodePgOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    // pool.query checks out a client per query. Share one client so the driver can pipeline the lookups.
    const client = await ctx.pool.connect();
    try {
      const authors = await client.query("SELECT id, first_name FROM author ORDER BY id");

      let checksum = 0;
      await Promise.all(
        authors.rows.map(async (author, i) => {
          // Match the author's position in ID order to the review rating (see expectedChecksum).
          const rating = i + 1;
          const reviews = await client.query({
            name: "find-reviews-by-author-rating",
            text: `SELECT br.rating FROM book_review br
                 JOIN book b ON b.id = br.book_id
                 WHERE br.rating = $1 AND b.author_id = $2`,
            values: [rating, author.id],
          });
          checksum += author.first_name.length;
          for (const review of reviews.rows) checksum += review.rating;
        }),
      );
      client.release();
      return checksum;
    } catch (error) {
      // Promise.all can reject while other queries are still in flight. Discard the busy client.
      client.release(true);
      throw error;
    }
  },
};
