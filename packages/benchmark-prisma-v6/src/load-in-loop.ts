import { PrismaOperation, cleanDatabase } from "./index.ts";
import { bulkCreate } from "./bulk-create.ts";

export const loadInLoop: PrismaOperation = {
  async beforeEach(ctx) {
    await cleanDatabase();
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    const { prisma } = ctx;
    const authors = await prisma.author.findMany({ select: { id: true, firstName: true } });

    let checksum = 0;
    await Promise.all(
      authors.map(async (author) => {
        const result = await prisma.author.findUniqueOrThrow({
          where: { id: author.id },
          select: { books: { select: { title: true } } },
        });
        checksum += author.firstName.length;
        for (const book of result.books) checksum += book.title.length;
      }),
    );
    return checksum;
  },
};
