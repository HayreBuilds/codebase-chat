# Contributing to codebase-chat

## Architecture

```
src/
  cloner.ts    — GitHub cloning and local path resolution
  walker.ts    — File system traversal, language detection, chunking
  embedder.ts  — NVIDIA NIM embedding API client with batching + retry
  store.ts     — Local JSON vector store, cosine similarity search
  chat.ts      — RAG pipeline: context building + Nemotron streaming
  index.ts     — CLI, argument parsing, interactive REPL
```

## Running locally

```bash
export NVIDIA_API_KEY="nvapi-..."
npm install
npm run build
node dist/index.js ./some-local-project
```

## Adding a new file type

Edit the `DEFAULT_EXTENSIONS` set and `LANGUAGE_MAP` in `src/walker.ts`.

## Changing the embedding model

Edit `EMBED_MODEL` in `src/embedder.ts`. Any NVIDIA NIM embedding model works.

## Changing the chat model

Pass `--model <model-id>` at runtime, or edit the default in `src/chat.ts`.
