import { bulkCreate } from "./bulk-create.ts";
import { cleanDatabase, type PrismaOperation } from "./index.ts";

export const loadInLoop: PrismaOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    const { Author } = ctx.db.orm.public;
    const authors = await Author.all();

    await Promise.all(
      authors.map(async (author) => {
        await Author.whereUnique({ id: author.id }).include("books").first();
      }),
    );
  },
};
