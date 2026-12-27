import { bulkCreate } from "./bulk-create.ts";
import { cleanDatabase, type PrismaOperation } from "./index.ts";

export const bulkLoad: PrismaOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    await ctx.db.orm.public.Author.include("books", (books) => books.include("reviews").include("tags")).all();
  },
};
