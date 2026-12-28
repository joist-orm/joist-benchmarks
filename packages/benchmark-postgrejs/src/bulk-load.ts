import { bulkCreate } from "./bulk-create.ts";
import { cleanDatabase, PostgrejsOperation } from "./index.ts";

export const bulkLoad: PostgrejsOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx);
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    const { pool } = ctx;
    // Fetch all authors + books + reviews / tags
    // Using multiple queries and stitching together like most ORMs do
    const authors = await pool.query("SELECT id, first_name FROM author ORDER BY id");
    const books = await pool.query("SELECT id, author_id, title FROM book ORDER BY id");
    const reviews = await pool.query("SELECT book_id, rating FROM book_review ORDER BY id");
    const tags = await pool.query("SELECT id, name FROM tag ORDER BY id");
    const bookTags = await pool.query("SELECT bt.book_id, bt.tag_id FROM book_tag bt ORDER BY bt.book_id, bt.tag_id");

    // Build the nested structure (simulating what ORMs do when hydrating)
    const tagMap = new Map(tags.rows!.map((t: any) => [t.id, t]));
    const reviewsByBookId = new Map<number, any[]>();
    for (const review of reviews.rows!) {
      const arr = reviewsByBookId.get(review.book_id) || [];
      arr.push(review);
      reviewsByBookId.set(review.book_id, arr);
    }
    const bookTagsByBookId = new Map<number, any[]>();
    for (const bt of bookTags.rows!) {
      const arr = bookTagsByBookId.get(bt.book_id) || [];
      arr.push(tagMap.get(bt.tag_id));
      bookTagsByBookId.set(bt.book_id, arr);
    }
    const booksByAuthorId = new Map<number, any[]>();
    for (const book of books.rows!) {
      const bookWithRelations = {
        ...book,
        reviews: reviewsByBookId.get(book.id) || [],
        tags: bookTagsByBookId.get(book.id) || [],
      };
      const arr = booksByAuthorId.get(book.author_id) || [];
      arr.push(bookWithRelations);
      booksByAuthorId.set(book.author_id, arr);
    }

    const graph = authors.rows!.map((author: any) => ({
      ...author,
      books: booksByAuthorId.get(author.id) || [],
    }));

    let checksum = 0;
    for (const author of graph) {
      checksum += author.first_name.length;
      for (const book of author.books) {
        checksum += book.title.length;
        for (const review of book.reviews) checksum += review.rating;
        for (const tag of book.tags) checksum += tag.name.length;
      }
    }
    return checksum;
  },
};
