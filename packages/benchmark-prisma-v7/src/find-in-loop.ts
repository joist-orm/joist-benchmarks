import { PrismaOperation, cleanDatabase } from "./index.ts";
import { bulkCreate } from "./bulk-create.ts";

export const findInLoop: PrismaOperation = {
  async beforeEach(ctx) {
    await cleanDatabase();
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    const { prisma } = ctx;
    const authors = await prisma.author.findMany({ select: { id: true, firstName: true }, orderBy: { id: "asc" } });
    // Perform N async operations where N is the number of authors
    let checksum = 0;
    await Promise.all(
      authors.map(async (author, i) => {
        const rating = i + 1;
        const reviews = await prisma.bookReview.findMany({
          select: { rating: true },
          where: { rating, book: { authorId: author.id } },
        });
        checksum += author.firstName.length;
        for (const review of reviews) checksum += review.rating;
      }),
    );
    return checksum;
  },
};
