import { bulkCreate } from "./bulk-create.ts";
import { Author } from "./entities.ts";
import { cleanDatabase, MikroOperation } from "./index.ts";

export const bulkLoad: MikroOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx.orm);
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    const { orm } = ctx;
    const em = orm.em.fork();
    const authorRepository = em.getRepository(Author);
    const authors = await authorRepository.find(
      {},
      {
        fields: ["firstName", "books.title", "books.reviews.rating", "books.tags.name"],
        populate: ["books", "books.reviews", "books.tags"],
        orderBy: { id: "ASC" },
      },
    );

    let checksum = 0;
    for (const author of authors) {
      checksum += author.firstName.length;
      for (const book of author.books) {
        checksum += book.title.length;
        for (const review of book.reviews) checksum += review.rating;
        for (const tag of book.tags) checksum += tag.name.length;
      }
    }
    return checksum;
  },
};
