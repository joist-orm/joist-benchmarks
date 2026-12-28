import { bulkCreate } from "./bulk-create.ts";
import { cleanDatabase, type PrismaOperation } from "./index.ts";

export const findInLoop: PrismaOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    const { Author, BookReview } = ctx.db.orm.public;
    const authors = await Author.all();
    // Perform N async operations where N is the number of authors
    await Promise.all(
      authors.map(async (author, i) => {
        const rating = i + 1;
        await BookReview.where({ rating })
          .where((review) => review.book.some({ authorId: author.id }))
          .all();
      }),
    );
  },
};
