import { bulkCreate } from "./bulk-create.ts";
import { cleanDatabase, type PrismaOperation } from "./index.ts";

export const loadInLoop: PrismaOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    const { Author } = ctx.db.orm.public;
    const authors = await Author.select("id", "firstName").all();

    let checksum = 0;
    await Promise.all(
      authors.map(async (author) => {
        const result = await Author.whereUnique({ id: author.id })
          .select("id")
          .include("books", (books) => books.select("title"))
          .firstOrThrow();
        checksum += author.firstName.length;
        for (const book of result.books) checksum += book.title.length;
      }),
    );
    return checksum;
  },
};
