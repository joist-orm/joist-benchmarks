# Joist ORM Benchmarks

## Status

Alpha -- this benchmark hasn't been audited by anyone, and is still a WIP.

## Current Results

[![Benchmark results for the latest version of each ORM](./docs/results.svg)](https://joist-orm.github.io/joist-benchmarks/)

See the [full results](https://joist-orm.github.io/joist-benchmarks/) to sort, collapse, and compare every ORM version and driver.

This project benchmarks the performance of various TypeScript ORMs:

- Prisma
- TypeORM
- MikroORM
- Joist (v1/v2)

## Focus

The current focus is not on load (many concurrent requests), but just single-request latency for common operations, i.e.:

- Inserting into 1 table w/variety of row sizes (simpleCreate)
- Inserting into multiple tables with variety of row sizes (bulkCreate)
- Loading a tree of data with various sizes, i.e. for creating a JSON response (bulkLoad)
- etc.

Each adapter computes a numeric checksum during the timed read so every adapter uses the same application data.
Adapters can select just the columns they need. The runner checks the result against the seed data after timing each sample.

- `loadInLoop` sums the lengths of authors' first names and their books' titles.
- `bulkLoad` also adds each review's rating and the length of each tag name for each book that uses it.
- `findInLoop` adds each author's first-name length and the ratings of matching reviews of that author's books.
  The adapter sorts authors by ID and searches for rating 1 for the first author, rating 2 for the second, and so on.

We measure:

- How long the operation takes (latency)
- How many queries the ORM used to perform the operation

(Currently we run each benchmark operation 10 times, and discard the two slowest, to reduce noise from outliers.)

Before each sample, the runner truncates the five benchmark tables and resets their sequences.
This prevents dead rows from slowing down later samples. For reads, the adapter then inserts the seed data.
Timing and query counting exclude both steps.

### Latency Injection

Since we're measuring latency, and the affect of fewer raw queries or statement pipelining (both features that Joist v2 leverages), the latency between the application (Node process) & database (postgres) is an important factor.

Specifically, we _don't_ want it to be zero, b/c that would not match production, and so would under-measure the affect of these optimizations.

To solve this, we use Shopify's [toxiproxy](https://github.com/Shopify/toxiproxy/) to inject a configurable amount of latency (defaults to 2ms) between the application and database. This can be configured with the `--latency` flag.

### Recorded Queries

Because we're interested in the physical SQL queries each ORM generates (to reason about how they affect performance), we use the `pg_stat_statements` extension to record all queries executed during the benchmark runs.

After each run, queries can be examined in the `./queries/` directory.

### Joist's Performance Pitch

Joist is a "high-level", [entity-based](https://joist-orm.io/modeling/why-entities/) ORM.

Conventional thinking asserts that Joist's higher-level abstractions should defacto come at a performance cost, and always loose out to hand-crafted SQL from a raw SQL statement, or a lower-level query-based ORM.

But these benchmarks show that Joist's separation between "your logical entity updates" and "the physical SQL statements" allows Joist to generate highly-optimized, Postgres-specific SQL that outperforms the `UPDATE`s & `INSERT`s most users, or most ORMs, would write by hand.

In particular, we use:

* Data CTEs and the `unnest` keyword to perform bulk inserts/updates with a fixed number of parameters ([see TigerData's post](https://www.tigerdata.com/blog/boosting-postgres-insert-performance))
* Prepared statements (via the postgres.js driver), which have a higher hit-rate with the fixed param sizes
* Statement pipelining during `em.flush` to remove blocking on multiple `INSERT`s/`UPDATE`s
* Automatic batching for `SELECT`s-in-a-loop via [dataloader](https://github.com/graphql/dataloader)

None of these techniques are unique to Joist, i.e. hand-crafted SQL can obviously use the `unnest`, prepared statements, and pipelining techniques as well--but Joist is currently the only ORM where you get all of these optimizations for free.

## Project Structure

The repository is set up as a Yarn v4 workspace with the following projects:

- `packages/seed-data`: Common utilities and database schema definitions
- `packages/benchmark-prisma-v6`: Prisma v6 benchmark implementation
- `packages/benchmark-typeorm`: TypeORM benchmark implementation
- `packages/benchmark-mikroorm`: MikroORM benchmark implementation
- ...etc...

## Database Schema

The benchmark uses a simple schema with four entities:

- `Author`: Authors of books
- `Book`: Books written by authors
- `BookReview`: Reviews of books
- `Tag`: Tags that can be applied to books

## Primary Benchmarks

```bash
# Start the database.
# If you last ran it on Postgres 16, run `docker compose down` first. Otherwise, Compose reuses the old data
# directory, and Postgres 17 can't read it. You won't lose anything, because each benchmark creates its own rows.
docker compose up -d

# Generate json files with seed data (one time)
yarn generate-seed-data

# Run all ORM benchmarks without the database drivers
yarn benchmark

# Or run individual orms/operations
yarn benchmark --orm joist_next joist_v2 --op bulkCreate
```

### Publishing Results

```bash
yarn benchmark --save
```

By default, `yarn benchmark` runs both Joist Next configurations. `joist_next_preload` enables `JsonAggregatePreloader`.
Add `--save` to include all five driver configurations and publish the results.

Select **Drivers only** to compare `node_pg` and `postgrejs` with `node_pg_serial` and `postgrejs_serial`.
The `_serial` variants disable pipelining: each connection waits for a response before sending its next query.
Both modes run the same code. The loop benchmarks use one shared client for node-postgres and a pool of up to
ten connections for PostgreJS, so PostgreJS can still run independent lookups concurrently in serial mode.

To refresh only selected columns, run:

```bash
yarn benchmark --save --orm joist_next joist_next_preload
```

This updates the selected versions, timings, code and SQL for every operation and size. The date stays at the last full run.
The CLI checks that the Node version and latency match the published results. Use the same machine and seed data
to keep timings comparable. Run a full `yarn benchmark --save` after changing the workload.

`--save` overwrites three files in `docs/`. Commit all of them:

- `results.svg` is the table in this README.
- `results.json` fills the full table on GitHub Pages, which serves `docs/` from `main`.
- `details.json` fills the page's dialogs with each cell's code and SQL.

To view the full table locally, run `npx serve docs`. Browsers block the page's scripts if you open `index.html` as a file.

When you add a new stable major version of an ORM, move `headline: true` to its entry in `packages/benchmark/src/benchmark.ts`.
The interactive table shows the README's stable versions plus `joist_next` by default.
Select **Joist all** to include `joist_next_preload` and the other Joist configurations.

## Pipeline Benchmarks

There is an additional pipelining-specific benchmark:

```bash
yarn pipeline
```

## Misc SQL

Enabling statement logging:

```sql
ALTER SYSTEM SET log_statement = 'all';
SELECT pg_reload_conf();
```
