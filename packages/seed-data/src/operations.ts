import { booksPerAuthor, reviewsPerBook, SeedData, tagsPerBook } from "./index.ts";

/**
 * A base cross-run/per-ORM context with stats/info that will
 * be passed to each operation.
 *
 * Each ORM can extend this base context with its own extra information,
 * i.e. it's ORM-specific connection pool, or ORM-specific configuration
 * settings.
 */
export type Context = {
  /** The size (i.e. number of authors) for this run. */
  size: number;
  /** The seed data that matches `size`. */
  seedData: SeedData;
  shutdown?: () => Promise<void>;
};

/**
 * A specific operation that will be benchmarked, i.e. `bulkLoad` or `bulkCreate`.
 *
 * Ideally operations are written to be configurable based on `size`, so we
 * can benchmark "bulk loading 1 author", "bulk loading 10 authors", etc.
 *
 * Each ORM should implement each operation, i.e. Joist would have a bulkCreate
 * implementation, and a bulkLoad implementation, and Prisma would have its own
 * two implementations, etc.
 */
export type Operation<C extends Context> = {
  /** Reads seed the empty tables before timing. Writes start with empty tables and omit this hook. */
  beforeEach?(ctx: C): Promise<void>;
  /** Reads return a checksum of the application data. Writes return nothing. */
  run(ctx: C): Promise<number | void>;
};

/** Return the expected checksum for a read or `undefined` for a write. */
export function expectedChecksum(op: keyof AllOperations<Context>, data: SeedData): number | undefined {
  if (op === "bulkCreate" || op === "simpleCreate") return undefined;

  let checksum = 0;
  for (const author of data.authors) checksum += author.firstName.length;
  if (op === "findInLoop") {
    // The generator assigns consecutive author IDs starting at 1, so each ID equals the author's position in ID order.
    // I.e. for a book by author 3, only reviews with rating 3 count.
    const authorByBook = new Map(data.books.map((book) => [book.id, book.authorId]));
    for (const review of data.reviews) {
      if (authorByBook.get(review.bookId) === review.rating) checksum += review.rating;
    }
    return checksum;
  }

  for (const book of data.books) checksum += book.title.length;
  if (op === "bulkLoad") {
    for (const review of data.reviews) checksum += review.rating;
    // A shared tag contributes once for each book that uses it.
    const tags = new Map(data.tags.map((tag) => [tag.id, tag.name]));
    for (const link of data.bookTags) checksum += tags.get(link.tagId)!.length;
  }
  return checksum;
}

/**
 * A map of all operations that each ORM should implement.
 */
export type AllOperations<C extends Context> = {
  bulkCreate: Operation<C> | undefined;
  bulkLoad: Operation<C> | undefined;
  simpleCreate: Operation<C> | undefined;
  loadInLoop: Operation<C> | undefined;
  findInLoop: Operation<C> | undefined;
};

export const operations = {
  bulkCreate: {
    sizes: [1, 10, 100],
    description: (n: number) =>
      `Creates ${n} authors, ${n * booksPerAuthor} books, ${n * booksPerAuthor * reviewsPerBook} reviews, ${n * booksPerAuthor * tagsPerBook} tags`,
  },
  bulkLoad: {
    sizes: [1, 10, 100],
    description: (n: number) =>
      `Loads ${n} authors, ${n * booksPerAuthor} books, ${n * booksPerAuthor * reviewsPerBook} reviews, ${n * booksPerAuthor * tagsPerBook} tags`,
  },
  findInLoop: {
    sizes: [1, 10, 100],
    description: (n: number) =>
      `Loads ${n} authors and performs ${n} find operations in an async map to find reviews with specific ratings`,
  },
  simpleCreate: {
    sizes: [1, 10, 100, 1000],
    description: (n: number) => `Creates ${n} authors`,
  },
  loadInLoop: {
    sizes: [1, 10, 100],
    description: (n: number) => `Loads ${n} authors and each author's books individually in a loop`,
  },
};
