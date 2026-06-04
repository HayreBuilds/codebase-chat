#!/usr/bin/env node
import * as readline from "readline";
import * as path from "path";
import * as fs from "fs";
import { resolveTarget, cleanupTemp } from "./cloner.js";
import { walkDirectory, chunkFile } from "./walker.js";
import { embedTexts, embedQuery } from "./embedder.js";
import { saveStore, loadStore, storeExists, search, getStats } from "./store.js";
import { buildContext, streamQuestion } from "./chat.js";
import type { CodeChunk, VectorStore, ChatMessage } from "./types.js";

const VERSION = "1.0.0";

const HELP = `
codebase-chat v${VERSION} — Talk to any codebase in natural language

Usage:
  codebase-chat <repo>  [options]
  codebase-chat <github-url>
  codebase-chat user/repo
  codebase-chat /local/path

Options:
  --api-key <key>      NVIDIA NIM API key (or set NVIDIA_API_KEY env var)
  --model <model>      LLM model (default: nvidia/nemotron-3-ultra-550b-a55b)
  --top-k <n>          Number of chunks to retrieve (default: 8)
  --reindex            Force reindex even if index exists
  --no-stream          Disable streaming output
  --verbose            Show detailed progress
  -q, --question <q>   Ask a single question and exit (non-interactive)
  -v, --version        Print version
  -h, --help           Show help

Environment:
  NVIDIA_API_KEY       Your NVIDIA NIM API key (https://build.nvidia.com)

Examples:
  codebase-chat vercel/next.js
  codebase-chat https://github.com/expressjs/express
  codebase-chat ./my-project
  codebase-chat ./my-project -q "How does authentication work?"
`;

const COLORS = {
  reset: "\x1b[0m", bold: "\x1b[1m", dim: "\x1b[2m",
  cyan: "\x1b[36m", green: "\x1b[32m", yellow: "\x1b[33m",
  blue: "\x1b[34m", red: "\x1b[31m", magenta: "\x1b[35m",
};
const c = (col: keyof typeof COLORS, t: string) =>
  process.stdout.isTTY ? `${COLORS[col]}${t}${COLORS.reset}` : t;

function progress(msg: string) {
  if (process.stdout.isTTY) {
    process.stdout.write(`\r\x1b[K  ${c("cyan", "⠿")} ${msg}`);
  }
}

function done(msg: string) {
  if (process.stdout.isTTY) process.stdout.write(`\r\x1b[K`);
  console.log(`  ${c("green", "✔")} ${msg}`);
}

function info(msg: string) { console.log(`  ${c("blue", "ℹ")} ${msg}`); }
function warn(msg: string) { console.log(`  ${c("yellow", "⚠")} ${msg}`); }
function err(msg: string) { console.log(`  ${c("red", "✖")} ${msg}`); }

function parseArgs(args: string[]) {
  const opts = {
    apiKey: process.env.NVIDIA_API_KEY ?? "",
    model: "nvidia/nemotron-3-ultra-550b-a55b",
    topK: 8,
    reindex: false,
    stream: true,
    verbose: false,
    question: "",
    target: "",
  };

  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    if (a === "-h" || a === "--help") { console.log(HELP); process.exit(0); }
    if (a === "-v" || a === "--version") { console.log(`codebase-chat v${VERSION}`); process.exit(0); }
    if (a === "--reindex") { opts.reindex = true; continue; }
    if (a === "--no-stream") { opts.stream = false; continue; }
    if (a === "--verbose") { opts.verbose = true; continue; }
    if (a === "--api-key" && args[i+1]) { opts.apiKey = args[++i]!; continue; }
    if (a === "--model" && args[i+1]) { opts.model = args[++i]!; continue; }
    if (a === "--top-k" && args[i+1]) { opts.topK = parseInt(args[++i]!, 10); continue; }
    if ((a === "-q" || a === "--question") && args[i+1]) { opts.question = args[++i]!; continue; }
    if (!a.startsWith("--")) opts.target = a;
  }

  return opts;
}

async function buildIndex(
  repoPath: string,
  repoName: string,
  apiKey: string,
  verbose: boolean
): Promise<VectorStore> {
  info(`Scanning files in ${c("bold", repoPath)} ...`);
  const files = walkDirectory(repoPath);
  done(`Found ${c("bold", String(files.length))} files to index`);

  info("Chunking code...");
  const allChunks: CodeChunk[] = [];
  for (const file of files) {
    allChunks.push(...chunkFile(file, repoPath));
  }
  done(`Created ${c("bold", String(allChunks.length))} chunks from ${files.length} files`);

  info(`Generating embeddings (this takes a moment)...`);
  const texts = allChunks.map(
    (c) => `// ${c.file}\n${c.content}`
  );

  let lastPct = 0;
  const embeddings = await embedTexts(texts, apiKey, (done, total) => {
    const pct = Math.round((done / total) * 100);
    if (pct !== lastPct) {
      lastPct = pct;
      progress(`Embedding... ${pct}% (${done}/${total} chunks)`);
    }
  });

  done(`Embeddings complete — ${allChunks.length} chunks indexed`);

  for (let i = 0; i < allChunks.length; i++) {
    allChunks[i]!.embedding = embeddings[i] ?? [];
  }

  const store: VectorStore = {
    chunks: allChunks,
    createdAt: new Date().toISOString(),
    repoPath,
    totalFiles: files.length,
    totalChunks: allChunks.length,
  };

  saveStore(repoPath, store);
  done(`Index saved to ${c("dim", ".codebase-chat/index.json")}`);

  return store;
}

function getPrimaryLanguage(store: VectorStore): string {
  const stats = getStats(store);
  const sorted = Object.entries(stats.languages).sort((a, b) => b[1] - a[1]);
  return sorted[0]?.[0] ?? "unknown";
}

async function interactiveChat(
  store: VectorStore,
  repoName: string,
  opts: ReturnType<typeof parseArgs>
) {
  const primaryLanguage = getPrimaryLanguage(store);
  const history: ChatMessage[] = [];
  const stats = getStats(store);

  console.log();
  console.log(c("bold", `  Codebase Chat — ${repoName}`));
  console.log(c("dim", `  ${stats.files} files · ${stats.chunks} chunks · primary language: ${primaryLanguage}`));
  console.log(c("dim", `  Type your question, or: /help /stats /clear /exit`));
  console.log();

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: process.stdout.isTTY,
  });

  const prompt = () =>
    new Promise<string>((resolve) => {
      rl.question(c("cyan", "  You: "), resolve);
    });

  rl.on("close", () => {
    console.log("\n  Goodbye!");
    process.exit(0);
  });

  while (true) {
    const question = (await prompt()).trim();
    if (!question) continue;

    if (question === "/exit" || question === "/quit") {
      console.log("  Goodbye!");
      rl.close();
      break;
    }

    if (question === "/help") {
      console.log(c("dim", `
  Commands:
    /stats    — show index statistics
    /clear    — clear conversation history
    /exit     — exit the chat
  `));
      continue;
    }

    if (question === "/stats") {
      const s = getStats(store);
      console.log(c("dim", `
  Files: ${s.files}  Chunks: ${s.chunks}  Size: ${s.sizeKB}KB
  Languages: ${Object.entries(s.languages).sort((a,b) => b[1]-a[1]).slice(0,5).map(([l,n]) => `${l}(${n})`).join(", ")}
  `));
      continue;
    }

    if (question === "/clear") {
      history.length = 0;
      console.log(c("dim", "  Conversation history cleared."));
      continue;
    }

    try {
      progress("Searching codebase...");
      const queryEmbedding = await embedQuery(question, opts.apiKey);
      const results = search(store, queryEmbedding, opts.topK);
      const context = buildContext(results);

      if (process.stdout.isTTY) process.stdout.write(`\r\x1b[K`);
      process.stdout.write(`\n  ${c("magenta", "Assistant:")} `);

      let fullResponse = "";

      if (opts.stream) {
        for await (const token of streamQuestion(question, context, history, opts.apiKey, {
          model: opts.model,
          repoName,
          primaryLanguage,
        })) {
          process.stdout.write(token);
          fullResponse += token;
        }
      } else {
        // non-stream fallback
        const resp = await (await import("./chat.js")).askQuestion(
          question, context, history, opts.apiKey,
          { model: opts.model, repoName, primaryLanguage }
        );
        process.stdout.write(resp);
        fullResponse = resp;
      }

      console.log("\n");

      history.push({ role: "user", content: question });
      history.push({ role: "assistant", content: fullResponse });
    } catch (e) {
      const error = e as Error;
      if (process.stdout.isTTY) process.stdout.write(`\r\x1b[K`);
      err(`Error: ${error.message}`);
    }
  }
}

async function main() {
  const args = process.argv.slice(2);
  const opts = parseArgs(args);

  if (!opts.target) {
    console.log(HELP);
    process.exit(0);
  }

  if (!opts.apiKey) {
    err("NVIDIA API key required. Set NVIDIA_API_KEY or use --api-key <key>");
    info("Get your free key at: https://build.nvidia.com");
    process.exit(1);
  }

  console.log();
  console.log(c("bold", c("cyan", "  ◆ codebase-chat")));
  console.log();

  let cloneResult: Awaited<ReturnType<typeof resolveTarget>> | null = null;

  try {
    info(`Resolving target: ${c("bold", opts.target)}`);
    cloneResult = resolveTarget(opts.target);
    done(`Target resolved: ${c("dim", cloneResult.localPath)}`);

    const repoPath = cloneResult.localPath;
    const repoName = cloneResult.repoName;

    let store: VectorStore | null = null;

    if (!opts.reindex && storeExists(repoPath)) {
      info("Found existing index — loading...");
      store = loadStore(repoPath);
      if (store) done(`Loaded index: ${store.totalChunks} chunks from ${store.totalFiles} files`);
    }

    if (!store) {
      store = await buildIndex(repoPath, repoName, opts.apiKey, opts.verbose);
    }

    if (opts.question) {
      const queryEmbedding = await embedQuery(opts.question, opts.apiKey);
      const results = search(store, queryEmbedding, opts.topK);
      const context = buildContext(results);

      for await (const token of streamQuestion(opts.question, context, [], opts.apiKey, {
        model: opts.model,
        repoName,
        primaryLanguage: getPrimaryLanguage(store),
      })) {
        process.stdout.write(token);
      }
      console.log("\n");
    } else {
      await interactiveChat(store, repoName, opts);
    }
  } finally {
    if (cloneResult?.isTemp) {
      cleanupTemp(cloneResult.localPath);
    }
  }
}

main().catch((e) => {
  console.error("\n  Error:", (e as Error).message);
  process.exit(1);
});
