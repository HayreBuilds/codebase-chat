# codebase-chat

[![codebase-chat](https://img.shields.io/badge/AI-codebase--chat-blue)](https://github.com/HayreBuilds/codebase-chat)

> Talk to any GitHub repo or local codebase in plain English. Powered by NVIDIA NIM free endpoints.

```
$ codebase-chat vercel/next.js

  ◆ codebase-chat

  ✔ Found existing index — loading...
  ✔ Loaded index: 4,821 chunks from 312 files

  Codebase Chat — vercel-next.js
  312 files · 4,821 chunks · primary language: typescript
  Type your question, or: /help /stats /clear /exit

  You: How does the App Router handle server components?

  Assistant: The App Router's server component handling lives primarily in
  packages/next/src/server/app-render/app-render.tsx...

  In getRSCPayload() (line 847), Next.js serializes React Server Components
  using the Flight protocol. The key flow is:

  1. createStaticHandler() resolves the route segment tree
  2. renderToReadableStream() from react-server-dom-webpack streams RSC payload
  3. The client receives the payload and hydrates via useServerResponse()

  The separation between server and client boundaries is enforced in
  packages/next/src/build/analysis/get-page-static-info.ts where it checks
  for 'use client' and 'use server' directives...

  You: What caching strategies does it use?
```

---

## Install

```bash
npm install -g codebase-chat
```

Or run without installing:
```bash
npx codebase-chat vercel/next.js
```

**Get your free NVIDIA API key:** [build.nvidia.com](https://build.nvidia.com) → Sign in → Copy API Key

## Usage

```bash
# Set your API key once
export NVIDIA_API_KEY="nvapi-..."

# Chat with any public GitHub repo
codebase-chat vercel/next.js
codebase-chat expressjs/express
codebase-chat django/django

# Full GitHub URL also works
codebase-chat https://github.com/facebook/react

# Chat with a local project
codebase-chat ./my-project
codebase-chat /path/to/project

# Ask a single question (non-interactive)
codebase-chat vercel/next.js -q "How does routing work?"

# Force reindex (if codebase changed)
codebase-chat ./my-project --reindex

# Use a different model
codebase-chat ./my-project --model meta/llama-3.3-70b-instruct

# Retrieve more context chunks
codebase-chat ./my-project --top-k 15

# Pass API key directly
codebase-chat ./my-project --api-key nvapi-...
```

## How It Works

```
GitHub URL / Local Path
        ↓
  Clone (shallow, depth=1)
        ↓
  Walk all code files
  (filters: node_modules, .git, dist, etc.)
        ↓
  Chunk into 80-line segments
  with 15-line overlap
        ↓
  Embed with nvidia/nv-embedcode-7b-v1
  (free NVIDIA NIM endpoint)
        ↓
  Save to .codebase-chat/index.json
  (stays local, never uploaded)
        ↓
  Your question → embed query →
  cosine similarity search →
  top-K most relevant chunks
        ↓
  Chunks + question → Nemotron-Ultra
  (550B param reasoning model, free)
        ↓
  Streamed answer with file + line refs
```

The index is saved locally in `.codebase-chat/index.json`. Second time you run it on the same repo, it loads instantly from cache — no re-embedding needed.

## Example Questions

```
You: Where is authentication handled?
You: How does the request lifecycle work?
You: What database is this using and where are the models defined?
You: Find all API endpoints
You: How are errors handled globally?
You: What tests exist and how do I run them?
You: Explain the folder structure
You: Where would I add a new feature for X?
You: What does this codebase do overall?
You: Are there any security concerns I should know about?
```

## Supported Languages

TypeScript, JavaScript, Python, Go, Rust, Java, Kotlin, C/C++, C#, PHP, Swift, Ruby, Scala, Dart, Lua, SQL, GraphQL, Bash, YAML, Terraform, Vue, Svelte, HTML, CSS, and more.

Files over 512KB and binary files are automatically skipped.

## Commands (in chat)

| Command | What it does |
|---|---|
| `/stats` | Show index statistics (files, chunks, languages) |
| `/clear` | Clear conversation history |
| `/help` | Show available commands |
| `/exit` | Exit |

## Index Storage

The index is saved at `.codebase-chat/index.json` inside the repo directory. Add it to `.gitignore` if you don't want to commit it:

```
.codebase-chat/
```

## Privacy

- Your code is sent to NVIDIA's API only for embedding (chunked, not the full repo)
- The index is stored locally on your machine
- Questions and retrieved code are sent to NVIDIA's chat API
- NVIDIA's free tier [privacy policy](https://www.nvidia.com/en-us/about-nvidia/privacy-policy/) applies

## Powered By (free NVIDIA NIM endpoints)

- **`nvidia/nv-embedcode-7b-v1`** — Code-specific embedding model for semantic search
- **`nvidia/nemotron-3-ultra-550b-a55b`** — 550B parameter reasoning model with 1M context window for answering questions

Both endpoints are completely free at [build.nvidia.com](https://build.nvidia.com).

## Zero Dependencies

Only Node.js built-ins. No `node_modules`, no lockfile, no supply chain risk. Requires Node.js 18+ and `git` for cloning remote repos.

## License

MIT

---

## Star History

If this tool saved you time, a ⭐ on GitHub helps others find it.

## Badge

[![codebase-chat](https://img.shields.io/badge/AI-codebase--chat-blue)](https://github.com/HayreBuilds/codebase-chat)

Add this to your own project's README to show you use codebase-chat:

```md
[![codebase-chat](https://img.shields.io/badge/AI-codebase--chat-blue)](https://github.com/HayreBuilds/codebase-chat)
```
