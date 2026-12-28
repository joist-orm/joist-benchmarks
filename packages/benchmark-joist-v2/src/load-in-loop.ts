import { bulkCreate } from "./bulk-create.ts";
import { Author, EntityManager } from "./entities/index.ts";
import { cleanDatabase, JoistOperation } from "./index.ts";
import { JsonAggregatePreloader } from "joist-orm";

export const loadInLoop: JoistOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
    await bulkCreate.run(ctx);
  },

  async run({ driver, preload }) {
    const preloadPlugin = preload ? new JsonAggregatePreloader() : undefined;
    const em = new EntityManager({}, { driver, preloadPlugin });
    const authors = await em.find(Author, {});

    let checksum = 0;
    await Promise.all(
      authors.map(async (author) => {
        const books = await author.books.load();
        checksum += author.firstName.length;
        for (const book of books) checksum += book.title.length;
      }),
    );
    return checksum;
  },
};
