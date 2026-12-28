import { bulkCreate } from "./bulk-create.ts";
import { Author, EntityManager } from "./entities/index.ts";
import { cleanDatabase, JoistOperation } from "./index.ts";
import { JsonAggregatePreloader } from "joist-orm";

export const bulkLoad: JoistOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
    await bulkCreate.run(ctx);
  },

  async run({ driver, preload }) {
    const preloadPlugin = preload ? new JsonAggregatePreloader() : undefined;
    const em = new EntityManager({}, { driver, preloadPlugin });
    const authors = await em.find(Author, {}, { populate: { books: ["reviews", "tags"] } });

    let checksum = 0;
    for (const author of authors) {
      checksum += author.firstName.length;
      for (const book of author.books.get) {
        checksum += book.title.length;
        for (const review of book.reviews.get) checksum += review.rating;
        for (const tag of book.tags.get) checksum += tag.name.length;
      }
    }
    return checksum;
  },
};
