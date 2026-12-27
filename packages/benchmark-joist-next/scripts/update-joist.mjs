import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

await main();

/**
 * Pin Joist Next to npm's latest `next` release, or to a PR's latest build when given a PR number.
 *
 * Then install the package and regenerate the entities.
 */
async function main() {
  const pr = process.argv[2];
  const version = pr === undefined ? "next" : await getPullRequestPackageUrl(pr);

  const rootDir = fileURLToPath(new URL("../../..", import.meta.url));
  console.log(`Updating Joist Next to ${version}`);
  // `--exact` makes Yarn pin the version that `next` points to today, i.e. `2.5.0-next.147`.
  const addArgs = ["workspace", "benchmark-joist-next", "add", "--exact", `joist-orm@${version}`];
  execFileSync("yarn", addArgs, { cwd: rootDir, stdio: "inherit" });
  execFileSync("yarn", ["workspace", "benchmark-joist-next", "codegen"], { cwd: rootDir, stdio: "inherit" });
}

/** Return the URL of a PR's latest continuous-release package. */
async function getPullRequestPackageUrl(pr) {
  if (!/^\d+$/.test(pr)) throw new Error(`Expected a PR number, received ${pr}`);

  // A PR-number URL stays the same when the PR gets a new build. Yarn caches packages by URL, so it could
  // reuse the old build. We pin the commit's URL instead, because each commit has its own.
  const sha = await getPullRequestHead(pr);
  const packageUrl = `https://pkg.pr.new/joist-orm/joist-orm/joist-orm@${sha}`;
  await assertPackageExists(packageUrl, pr, sha);
  return packageUrl;
}

/** Return the latest commit SHA for a GitHub pull request. */
async function getPullRequestHead(pr) {
  const headers = { Accept: "application/vnd.github+json", "User-Agent": "joist-benchmarks" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  const response = await fetch(`https://api.github.com/repos/joist-orm/joist-orm/pulls/${pr}`, { headers });
  if (!response.ok) throw new Error(`GitHub returned ${response.status} while resolving PR #${pr}`);

  const body = await response.json();
  if (typeof body.head?.sha !== "string") throw new Error(`GitHub did not return a head commit for PR #${pr}`);
  return body.head.sha;
}

/** Ensure pkg.pr.new has finished publishing the commit before changing the dependency. */
async function assertPackageExists(packageUrl, pr, sha) {
  const response = await fetch(packageUrl, { method: "HEAD" });
  if (!response.ok) {
    throw new Error(`The continuous package for PR #${pr} at ${sha} is not available yet (${response.status})`);
  }
}
