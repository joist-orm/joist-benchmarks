import { bulkCreate } from "./bulk-create.ts";
import { cleanDatabase, type PrismaOperation } from "./index.ts";

export const findInLoop: PrismaOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    const { Author, BookReview } = ctx.db.orm.public;
    const authors = await Author.select("id", "firstName")
      .orderBy((a) => a.id.asc())
      .all();
    // Perform N async operations where N is the number of authors
    let checksum = 0;
    await Promise.all(
      authors.map(async (author, i) => {
        const rating = i + 1;
        const reviews = await BookReview.select("rating")
          .where({ rating })
          .where((review) => review.book.some({ authorId: author.id }))
          .all();
        checksum += author.firstName.length;
        for (const review of reviews) checksum += review.rating;
      }),
    );
    return checksum;
  },
};
