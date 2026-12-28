import { PrismaOperation, cleanDatabase } from "./index.ts";
import { bulkCreate } from "./bulk-create.ts";

export const bulkLoad: PrismaOperation = {
  async beforeEach(ctx) {
    await cleanDatabase();
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    const { prisma } = ctx;
    const authors = await prisma.author.findMany({
      select: {
        firstName: true,
        books: {
          select: {
            title: true,
            reviews: { select: { rating: true } },
            tags: { select: { tag: { select: { name: true } } } },
          },
        },
      },
    });

    let checksum = 0;
    for (const author of authors) {
      checksum += author.firstName.length;
      for (const book of author.books) {
        checksum += book.title.length;
        for (const review of book.reviews) checksum += review.rating;
        for (const link of book.tags) checksum += link.tag.name.length;
      }
    }
    return checksum;
  },
};
