# Joist Next Benchmark

This package benchmarks Joist changes before their stable release using the same operations as `benchmark-joist-v2`.

`package.json` pins one `joist-orm` prerelease from npm's `next` tag.

Run it explicitly alongside the released version:

```bash
yarn benchmark --orm joist_v2 joist_next --latency 0
```

To update to the newest `next` release and regenerate the entities, run:

```bash
yarn workspace benchmark-joist-next update-joist
```

To benchmark an unmerged PR instead, pass its number, i.e. `yarn workspace benchmark-joist-next update-joist 1234`. The script then pins the PR's latest continuous release from pkg.pr.new.
