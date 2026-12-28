import { cleanDatabase, type PrismaOperation } from "./index.ts";

export const simpleCreate: PrismaOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
  },

  async run(ctx) {
    await ctx.db.transaction(async (tx) => {
      // Insert only authors. `bulkCreate` covers the related tables.
      await tx.orm.public.Author.createAndCount(ctx.seedData.authors);
    });
  },
};
