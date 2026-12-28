import { bulkCreate } from "./bulk-create.ts";
import { cleanDatabase, type PrismaOperation } from "./index.ts";

export const bulkLoad: PrismaOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    const authors = await ctx.db.orm.public.Author.select("firstName")
      .include("books", (books) =>
        books
          .select("title")
          .include("reviews", (reviews) => reviews.select("rating"))
          .include("tags", (tags) => tags.select("name")),
      )
      .all();

    let checksum = 0;
    for (const author of authors) {
      checksum += author.firstName.length;
      for (const book of author.books) {
        checksum += book.title.length;
        for (const review of book.reviews) checksum += review.rating;
        for (const tag of book.tags) checksum += tag.name.length;
      }
    }
    return checksum;
  },
};
