import { bulkCreate } from "./bulk-create.ts";
import { Author, BookReview, EntityManager } from "./entities/index.ts";
import { cleanDatabase, JoistOperation } from "./index.ts";

export const findInLoop: JoistOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    const { driver } = ctx;
    const em = new EntityManager({}, { driver });
    const authors = await em.find(Author, {}, { orderBy: { id: "ASC" } });
    // Perform N async operations where N is the number of authors
    let checksum = 0;
    await Promise.all(
      authors.map(async (author, i) => {
        const rating = i + 1;
        // Find reviews for this author with a specific rating
        const reviews = await em.find(BookReview, { rating, book: { author } });
        checksum += author.firstName.length;
        for (const review of reviews) checksum += review.rating;
      }),
    );
    return checksum;
  },
};
