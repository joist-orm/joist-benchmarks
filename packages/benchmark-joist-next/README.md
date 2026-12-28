# Joist Next Benchmark

This is an opt-in copy of `benchmark-joist-v2` for benchmarking Joist changes before their stable release.

`package.json` pins one `joist-orm` prerelease from npm's `next` tag.

Run it explicitly alongside the released version:

```bash
yarn benchmark --orm joist_v2 joist_next --latency 0
```

`joist_next` and `joist_next_preload` are excluded from default benchmark runs.

To update to the newest `next` release and regenerate the entities, run:

```bash
yarn workspace benchmark-joist-next update-joist
```

To benchmark an unmerged PR instead, pass its number, i.e. `yarn workspace benchmark-joist-next update-joist 1234`. The script then pins the PR's latest continuous release from pkg.pr.new.
