import { bulkCreate } from "./bulk-create.ts";
import { cleanDatabase, DrizzleOperation } from "./index.ts";
import { eq } from "drizzle-orm";
import * as schema from "./schema.ts";

export const loadInLoop: DrizzleOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    const { db } = ctx;
    const authors = await db.query.authors.findMany({ columns: { id: true, firstName: true } });

    let checksum = 0;
    await Promise.all(
      authors.map(async (author) => {
        const books = await db.query.books.findMany({
          columns: { title: true },
          where: eq(schema.books.authorId, author.id),
        });
        checksum += author.firstName.length;
        for (const book of books) checksum += book.title.length;
      }),
    );
    return checksum;
  },
};
