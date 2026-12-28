import { cleanDatabase } from "./index.ts";
import { bulkCreate } from "./bulk-create.ts";
import { Author } from "./entities.ts";
import { TypeOrmOperation } from "./index.ts";

export const loadInLoop: TypeOrmOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx.dataSource);
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    const { dataSource } = ctx;
    const authorRepository = dataSource.getRepository(Author);
    const authors = await authorRepository.find({
      select: { id: true, firstName: true },
      order: { id: "ASC" },
    });

    let checksum = 0;
    await Promise.all(
      authors.map(async (author) => {
        const result = await authorRepository.findOneOrFail({
          select: { id: true, books: { title: true } },
          where: { id: author.id },
          relations: { books: true },
        });
        checksum += author.firstName.length;
        for (const book of result.books) checksum += book.title.length;
      }),
    );
    return checksum;
  },
};
