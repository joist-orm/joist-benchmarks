import { bulkCreate } from "./bulk-create.ts";
import { Author } from "./entities.ts";
import { cleanDatabase, MikroOperation } from "./index.ts";

export const loadInLoop: MikroOperation = {
  async beforeEach(ctx) {
    await cleanDatabase(ctx.orm);
    await bulkCreate.run(ctx);
  },

  async run(ctx) {
    const { orm } = ctx;
    const em = orm.em.fork();
    const authorRepository = em.getRepository(Author);
    const authors = await authorRepository.find({}, { fields: ["id", "firstName"], orderBy: { id: "ASC" } });

    let checksum = 0;
    await Promise.all(
      authors.map(async (author) => {
        const loaded = await em.populate(author, ["books"], { fields: ["books.title"] });
        checksum += author.firstName.length;
        for (const book of loaded.books) checksum += book.title.length;
      }),
    );
    return checksum;
  },
};
