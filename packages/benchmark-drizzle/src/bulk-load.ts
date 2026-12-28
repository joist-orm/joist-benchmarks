import { bulkCreate } from "./bulk-create.ts";
import { cleanDatabase, DrizzleOperation } from "./index.ts";

export const bulkLoad: DrizzleOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    const { db } = ctx;
    // Fetch all authors + books + reviews / tags
    const authors = await db.query.authors.findMany({
      columns: { firstName: true },
      with: {
        books: {
          columns: { title: true },
          with: {
            reviews: { columns: { rating: true } },
            tags: { columns: {}, with: { tag: { columns: { name: true } } } },
          },
        },
      },
    });

    let checksum = 0;
    for (const author of authors) {
      checksum += author.firstName.length;
      for (const book of author.books) {
        checksum += book.title.length;
        for (const review of book.reviews) checksum += review.rating;
        for (const link of book.tags) checksum += link.tag.name.length;
      }
    }
    return checksum;
  },
};
