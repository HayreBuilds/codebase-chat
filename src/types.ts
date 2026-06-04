export interface CodeChunk {
  id: string;
  file: string;
  content: string;
  startLine: number;
  endLine: number;
  language: string;
  embedding?: number[];
}

export interface VectorStore {
  chunks: CodeChunk[];
  createdAt: string;
  repoPath: string;
  totalFiles: number;
  totalChunks: number;
}

export interface SearchResult {
  chunk: CodeChunk;
  score: number;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatOptions {
  apiKey: string;
  model?: string;
  topK?: number;
  temperature?: number;
  maxTokens?: number;
  verbose?: boolean;
}

export interface IndexOptions {
  apiKey: string;
  chunkSize?: number;
  chunkOverlap?: number;
  extensions?: string[];
  ignore?: string[];
  verbose?: boolean;
}
