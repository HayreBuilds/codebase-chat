import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";
import type { CodeChunk } from "./types.js";

const DEFAULT_EXTENSIONS = new Set([
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs",
  ".py", ".rb", ".go", ".rs", ".java", ".kt", ".scala",
  ".c", ".cpp", ".h", ".hpp", ".cs",
  ".php", ".swift", ".dart", ".lua",
  ".sql", ".graphql", ".gql",
  ".sh", ".bash", ".zsh", ".fish",
  ".yaml", ".yml", ".toml", ".json",
  ".md", ".mdx", ".txt",
  ".html", ".css", ".scss", ".sass", ".less",
  ".vue", ".svelte",
  ".tf", ".hcl",
  ".dockerfile", ".Dockerfile",
]);

const LANGUAGE_MAP: Record<string, string> = {
  ".ts": "typescript", ".tsx": "typescript", ".js": "javascript", ".jsx": "javascript",
  ".mjs": "javascript", ".cjs": "javascript", ".py": "python", ".rb": "ruby",
  ".go": "go", ".rs": "rust", ".java": "java", ".kt": "kotlin", ".scala": "scala",
  ".c": "c", ".cpp": "cpp", ".h": "c", ".hpp": "cpp", ".cs": "csharp",
  ".php": "php", ".swift": "swift", ".dart": "dart", ".lua": "lua",
  ".sql": "sql", ".graphql": "graphql", ".gql": "graphql",
  ".sh": "bash", ".bash": "bash", ".zsh": "zsh",
  ".yaml": "yaml", ".yml": "yaml", ".toml": "toml", ".json": "json",
  ".md": "markdown", ".mdx": "markdown", ".html": "html",
  ".css": "css", ".scss": "scss", ".sass": "sass", ".less": "less",
  ".vue": "vue", ".svelte": "svelte", ".tf": "terraform",
};

const IGNORE_DIRS = new Set([
  "node_modules", ".git", "dist", "build", ".next", "__pycache__",
  ".cache", "coverage", ".nyc_output", "vendor", ".venv", "venv",
  "env", ".tox", "target", "out", ".turbo", ".vercel", ".netlify",
  "eggs", ".eggs", "lib", "lib64", "sdist", "wheels",
]);

const IGNORE_FILES = new Set([
  "package-lock.json", "yarn.lock", "pnpm-lock.yaml", "bun.lockb",
  "Cargo.lock", "poetry.lock", "Pipfile.lock", "composer.lock",
  ".DS_Store", "Thumbs.db",
]);

const MAX_FILE_SIZE = 512 * 1024; // 512KB

export function walkDirectory(
  dir: string,
  extensions: Set<string> = DEFAULT_EXTENSIONS,
  extraIgnore: string[] = []
): string[] {
  const extraIgnoreSet = new Set(extraIgnore);
  const files: string[] = [];

  function walk(current: string) {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (IGNORE_FILES.has(entry.name)) continue;
      if (extraIgnoreSet.has(entry.name)) continue;

      const fullPath = path.join(current, entry.name);

      if (entry.isDirectory()) {
        if (IGNORE_DIRS.has(entry.name)) continue;
        walk(fullPath);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (!extensions.has(ext) && !extensions.has(entry.name.toLowerCase())) continue;

        try {
          const stat = fs.statSync(fullPath);
          if (stat.size > MAX_FILE_SIZE) continue;
          if (stat.size === 0) continue;
          files.push(fullPath);
        } catch {
          continue;
        }
      }
    }
  }

  walk(dir);
  return files;
}

export function chunkFile(
  filePath: string,
  repoRoot: string,
  chunkSize = 80,
  overlap = 15
): CodeChunk[] {
  let content: string;
  try {
    content = fs.readFileSync(filePath, "utf-8");
  } catch {
    return [];
  }

  const relPath = path.relative(repoRoot, filePath);
  const ext = path.extname(filePath).toLowerCase();
  const language = LANGUAGE_MAP[ext] ?? "text";
  const lines = content.split("\n");
  const chunks: CodeChunk[] = [];

  if (lines.length <= chunkSize) {
    const id = crypto
      .createHash("sha256")
      .update(`${relPath}:0`)
      .digest("hex")
      .slice(0, 12);

    chunks.push({
      id,
      file: relPath,
      content: lines.join("\n").trim(),
      startLine: 1,
      endLine: lines.length,
      language,
    });
    return chunks;
  }

  let start = 0;
  while (start < lines.length) {
    const end = Math.min(start + chunkSize, lines.length);
    const chunkLines = lines.slice(start, end);
    const chunkContent = chunkLines.join("\n").trim();

    if (chunkContent.length > 20) {
      const id = crypto
        .createHash("sha256")
        .update(`${relPath}:${start}`)
        .digest("hex")
        .slice(0, 12);

      chunks.push({
        id,
        file: relPath,
        content: chunkContent,
        startLine: start + 1,
        endLine: end,
        language,
      });
    }

    if (end >= lines.length) break;
    start = end - overlap;
  }

  return chunks;
}

export function getLanguage(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  return LANGUAGE_MAP[ext] ?? "text";
}

// Performance note:
// For very large monorepos (10,000+ files), consider setting a tighter
// extension filter via --extensions flag or increasing MAX_FILE_SIZE.
// The chunking with 15-line overlap is a tradeoff: more overlap = better
// context continuity, but more chunks = more embedding API calls.
