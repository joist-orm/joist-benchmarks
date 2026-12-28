import { cleanDatabase } from "./index.ts";
import { bulkCreate } from "./bulk-create.ts";
import { Author } from "./entities.ts";
import { TypeOrmOperation } from "./index.ts";

export const bulkLoad: TypeOrmOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx.dataSource);
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    const { dataSource } = ctx;
    const authorRepository = dataSource.getRepository(Author);
    const authors = await authorRepository.find({
      select: { firstName: true, books: { title: true, reviews: { rating: true }, tags: { name: true } } },
      relations: {
        books: {
          reviews: true,
          tags: true,
        },
      },
      order: { id: "ASC" },
    });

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
