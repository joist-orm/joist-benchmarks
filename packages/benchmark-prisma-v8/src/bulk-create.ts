import { cleanDatabase, type PrismaOperation } from "./index.ts";

export const bulkCreate: PrismaOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
  },

  async run(ctx) {
    const { db, seedData } = ctx;
    // `Book.published` is typed as a `Date`, but `getData` parses JSON, so it's a string at runtime.
    // Prisma 8 only accepts a `Date` here.
    const books = seedData.books.map((book) => ({ ...book, published: new Date(book.published) }));

    await db.transaction(async (tx) => {
      await tx.orm.public.Author.createAndCount(seedData.authors);
      await tx.orm.public.Book.createAndCount(books);
      await tx.orm.public.BookReview.createAndCount(seedData.reviews);
      await tx.orm.public.Tag.createAndCount(seedData.tags);
      await tx.orm.public.BookTag.createAndCount(seedData.bookTags);
    });
  },
};
