import { cleanDatabase, NodePgOperation } from "./index.ts";

export const bulkCreate: NodePgOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
  },

  async run(ctx) {
    const { pool, seedData } = ctx;
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      // PostgreSQL executes pipelined inserts in order, so insert parents before their children.
      // The driver rejects a reused statement name if a different batch size changes the SQL.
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
          name: `insert-authors-${authorPlaceholders.length}`,
          text: `INSERT INTO author (id, first_name, last_name, email) VALUES ${authorPlaceholders.join(", ")}`,
          values: authorValues,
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
          name: `insert-books-${bookPlaceholders.length}`,
          text: `INSERT INTO book (id, title, author_id, published, pages) VALUES ${bookPlaceholders.join(", ")}`,
          values: bookValues,
        });
      }

      // Insert reviews
      if (seedData.reviews.length > 0) {
        const reviewValues: (number | string)[] = [];
        const reviewPlaceholders: string[] = [];
        seedData.reviews.forEach((review, i) => {
          const offset = i * 4;
          reviewPlaceholders.push(`($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4})`);
          reviewValues.push(review.id, review.bookId, review.rating, review.text);
        });
        inserts.push({
          name: `insert-reviews-${reviewPlaceholders.length}`,
          text: `INSERT INTO book_review (id, book_id, rating, text) VALUES ${reviewPlaceholders.join(", ")}`,
          values: reviewValues,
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
          name: `insert-tags-${tagPlaceholders.length}`,
          text: `INSERT INTO tag (id, name) VALUES ${tagPlaceholders.join(", ")}`,
          values: tagValues,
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
          name: `insert-book-tags-${bookTagPlaceholders.length}`,
          text: `INSERT INTO book_tag (book_id, tag_id) VALUES ${bookTagPlaceholders.join(", ")}`,
          values: bookTagValues,
        });
      }

      await Promise.all(inserts.map((insert) => client.query(insert)));
      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  },
};
