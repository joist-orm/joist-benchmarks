import { cleanDatabase } from "./index.ts";
import { bulkCreate } from "./bulk-create.ts";
import { Author, BookReview } from "./entities.ts";
import { TypeOrmOperation } from "./index.ts";

export const findInLoop: TypeOrmOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx.dataSource);
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    const { dataSource } = ctx;
    const authorRepository = dataSource.getRepository(Author);
    const reviewRepository = dataSource.getRepository(BookReview);
    const authors = await authorRepository.find({ select: { id: true, firstName: true }, order: { id: "ASC" } });
    // Perform N async operations where N is the number of authors
    let checksum = 0;
    await Promise.all(
      authors.map(async (author, i) => {
        const rating = i + 1;
        const reviews = await reviewRepository.find({
          select: { rating: true },
          where: { rating, book: { authorId: author.id } },
        });
        checksum += author.firstName.length;
        for (const review of reviews) checksum += review.rating;
      }),
    );
    return checksum;
  },
};
