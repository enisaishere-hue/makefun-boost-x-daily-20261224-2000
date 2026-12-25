// Carrier program for the make.fun boost-x-daily-20261224-2000 entry.
//
// The entry itself is a short list of public X post addresses held in
// POSTS.json. This program validates that list strictly, then copies it
// unchanged into the output directory the grader reads. It uses only the
// Node.js standard library and never touches the network, so a fresh run
// in an empty sandbox behaves exactly like a run on a laptop.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const MAX_POSTS = 4;
const STATUS_PATTERN = /^https:\/\/x\.com\/[A-Za-z0-9_]+\/status\/[0-9]+$/;

interface PostsFile {
  posts: string[];
}

function fail(message: string): never {
  throw new Error(`boost-x carrier: ${message}`);
}

function parsePosts(raw: string): PostsFile {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    fail("POSTS.json is not valid JSON");
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    fail("POSTS.json must hold one JSON object");
  }
  const posts = (value as Record<string, unknown>).posts;
  if (!Array.isArray(posts)) {
    fail('POSTS.json must carry a "posts" array');
  }
  if (posts.length > MAX_POSTS) {
    fail(`at most ${MAX_POSTS} posts may be handed in, found ${posts.length}`);
  }
  const seen = new Set<string>();
  for (const entry of posts) {
    if (typeof entry !== "string" || !STATUS_PATTERN.test(entry)) {
      fail(`not an X status address: ${String(entry)}`);
    }
    if (seen.has(entry)) {
      fail(`duplicate post address: ${entry}`);
    }
    seen.add(entry);
  }
  return { posts: posts as string[] };
}

async function main(): Promise<void> {
  const botDir = resolve(process.env.MAKEFUN_BOT_DIR ?? ".");
  const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? "out");
  const sourcePath = join(botDir, "POSTS.json");

  let raw: string;
  try {
    raw = await readFile(sourcePath, "utf8");
  } catch {
    fail(`cannot read ${sourcePath}`);
  }

  const parsed = parsePosts(raw as string);
  const rendered = `${JSON.stringify(parsed, null, 2)}\n`;

  await mkdir(outputDir, { recursive: true });
  await writeFile(join(outputDir, "POSTS.json"), rendered, "utf8");

  const noun = parsed.posts.length === 1 ? "post" : "posts";
  console.log(
    `boost-x-daily-20261224-2000: ${parsed.posts.length} ${noun} validated and copied to ${join(outputDir, "POSTS.json")}`,
  );

  // Stable summary: window, pool floor, each accepted post, slots left.
  const lines: string[] = [];
  lines.push(`window: 2026-12-24T20:00:00Z to 2026-12-25T20:00:00Z`);
  lines.push(`pool: @makefunai posts from 2134386836470653401 onward`);
  for (const url of parsed.posts) lines.push(`  accepted ${url}`);
  lines.push(`slots left under the cap: ${Math.max(0, MAX_POSTS - parsed.posts.length)}`);
  // One-line verdict so the summary ends with a clear pass/fail read.
  lines.push(
    parsed.posts.length > 0
      ? "verdict: entry list is clean"
      : "verdict: entry list needs attention",
  );
  console.log(lines.join("\n"));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
