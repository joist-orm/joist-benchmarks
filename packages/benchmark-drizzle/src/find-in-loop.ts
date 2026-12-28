import { bulkCreate } from "./bulk-create.ts";
import { cleanDatabase, DrizzleOperation } from "./index.ts";
import { eq, and } from "drizzle-orm";
import * as schema from "./schema.ts";

export const findInLoop: DrizzleOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    const { db } = ctx;
    // Load all authors
    const authors = await db.query.authors.findMany({
      columns: { id: true, firstName: true },
      orderBy: schema.authors.id,
    });
    // Perform N async operations where N is the number of authors
    let checksum = 0;
    await Promise.all(
      authors.map(async (author, i) => {
        const rating = i + 1;
        const reviews = await db
          .select({ rating: schema.bookReviews.rating })
          .from(schema.bookReviews)
          .innerJoin(schema.books, eq(schema.books.id, schema.bookReviews.bookId))
          .where(and(eq(schema.bookReviews.rating, rating), eq(schema.books.authorId, author.id)));
        checksum += author.firstName.length;
        for (const review of reviews) checksum += review.rating;
      }),
    );
    return checksum;
  },
};
