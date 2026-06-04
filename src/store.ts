import * as fs from "fs";
import * as path from "path";
import type { VectorStore, CodeChunk, SearchResult } from "./types.js";

const STORE_DIR = ".codebase-chat";
const STORE_FILE = "index.json";

export function getStoreDir(repoPath: string): string {
  return path.join(repoPath, STORE_DIR);
}

export function getStorePath(repoPath: string): string {
  return path.join(getStoreDir(repoPath), STORE_FILE);
}

export function storeExists(repoPath: string): boolean {
  return fs.existsSync(getStorePath(repoPath));
}

export function saveStore(repoPath: string, store: VectorStore): void {
  const dir = getStoreDir(repoPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(getStorePath(repoPath), JSON.stringify(store, null, 0));
}

export function loadStore(repoPath: string): VectorStore | null {
  const storePath = getStorePath(repoPath);
  if (!fs.existsSync(storePath)) return null;
  try {
    const content = fs.readFileSync(storePath, "utf-8");
    return JSON.parse(content) as VectorStore;
  } catch {
    return null;
  }
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) return 0;
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    normA += a[i]! * a[i]!;
    normB += b[i]! * b[i]!;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export function search(
  store: VectorStore,
  queryEmbedding: number[],
  topK = 8
): SearchResult[] {
  const scored = store.chunks
    .filter((c) => c.embedding && c.embedding.length > 0)
    .map((chunk) => ({
      chunk,
      score: cosineSimilarity(queryEmbedding, chunk.embedding!),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return scored;
}

export function getStats(store: VectorStore): {
  files: number;
  chunks: number;
  languages: Record<string, number>;
  sizeKB: number;
} {
  const languages: Record<string, number> = {};
  for (const chunk of store.chunks) {
    languages[chunk.language] = (languages[chunk.language] ?? 0) + 1;
  }

  return {
    files: store.totalFiles,
    chunks: store.totalChunks,
    languages,
    sizeKB: Math.round(
      store.chunks.reduce((sum, c) => sum + c.content.length, 0) / 1024
    ),
  };
}
