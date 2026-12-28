import { cleanDatabase, PostgrejsOperation } from "./index.ts";

export const bulkCreate: PostgrejsOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
  },

  async run(ctx) {
    const { pool, seedData } = ctx;
    const conn = await pool.acquire();

    try {
      // Keep BEGIN and COMMIT unprepared so pg_stat_statements counts both.
      await conn.query("BEGIN", { prepare: false });

      // PostgreSQL executes pipelined inserts in order, so insert parents before their children.
      const inserts = [];

      // Insert authors
      if (seedData.authors.length > 0) {
        const authorValues: (number | string)[] = [];
        const authorPlaceholders: string[] = [];
        seedData.authors.forEach((author, i) => {
          const offset = i * 4;
          authorPlaceholders.push(`($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4})`);
          authorValues.push(author.id, author.firstName, author.lastName, author.email);
        });
        inserts.push({
          sql: `INSERT INTO author (id, first_name, last_name, email) VALUES ${authorPlaceholders.join(", ")}`,
          params: authorValues,
        });
      }

      // Insert books
      if (seedData.books.length > 0) {
        const bookValues: (number | string | Date | null)[] = [];
        const bookPlaceholders: string[] = [];
        seedData.books.forEach((book, i) => {
          const offset = i * 5;
          bookPlaceholders.push(`($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5})`);
          bookValues.push(
            book.id,
            book.title,
            book.authorId,
            book.published ? new Date(book.published) : null,
            book.pages,
          );
        });
        inserts.push({
          sql: `INSERT INTO book (id, title, author_id, published, pages) VALUES ${bookPlaceholders.join(", ")}`,
          params: bookValues,
        });
      }

      // PostgreJS encodes the parameter count as a signed 16-bit integer. Each review needs four parameters.
      const reviewsPerInsert = Math.floor(32767 / 4);
      for (let start = 0; start < seedData.reviews.length; start += reviewsPerInsert) {
        const reviewValues: (number | string)[] = [];
        const reviewPlaceholders: string[] = [];
        const end = Math.min(start + reviewsPerInsert, seedData.reviews.length);
        for (let i = start; i < end; i++) {
          const review = seedData.reviews[i];
          const offset = reviewValues.length;
          reviewPlaceholders.push(`($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4})`);
          reviewValues.push(review.id, review.bookId, review.rating, review.text);
        }
        inserts.push({
          sql: `INSERT INTO book_review (id, book_id, rating, text) VALUES ${reviewPlaceholders.join(", ")}`,
          params: reviewValues,
        });
      }

      // Insert tags
      if (seedData.tags.length > 0) {
        const tagValues: (number | string)[] = [];
        const tagPlaceholders: string[] = [];
        seedData.tags.forEach((tag, i) => {
          const offset = i * 2;
          tagPlaceholders.push(`($${offset + 1}, $${offset + 2})`);
          tagValues.push(tag.id, tag.name);
        });
        inserts.push({
          sql: `INSERT INTO tag (id, name) VALUES ${tagPlaceholders.join(", ")}`,
          params: tagValues,
        });
      }

      // Link the books to their tags.
      if (seedData.bookTags.length > 0) {
        const bookTagValues: number[] = [];
        const bookTagPlaceholders: string[] = [];
        seedData.bookTags.forEach((bt, i) => {
          const offset = i * 2;
          bookTagPlaceholders.push(`($${offset + 1}, $${offset + 2})`);
          bookTagValues.push(bt.bookId, bt.tagId);
        });
        inserts.push({
          sql: `INSERT INTO book_tag (book_id, tag_id) VALUES ${bookTagPlaceholders.join(", ")}`,
          params: bookTagValues,
        });
      }

      await conn.pipeline(inserts);
      await conn.query("COMMIT", { prepare: false });
    } catch (e) {
      await conn.query("ROLLBACK");
      throw e;
    } finally {
      await pool.release(conn);
    }
  },
};
