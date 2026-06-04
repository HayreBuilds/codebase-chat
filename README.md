# 💬 codebase-chat

[![Build Status](https://img.shields.io/github/actions/workflow/status/HayreBuilds/codebase-chat/ci.yml?branch=main)](https://github.com/HayreBuilds/codebase-chat/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![NVIDIA NIM](https://img.shields.io/badge/NVIDIA-NIM-76B900?logo=nvidia&logoColor=white)](https://build.nvidia.com)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](https://github.com/HayreBuilds/codebase-chat/pulls)
[![Star History](https://img.shields.io/github/stars/HayreBuilds/codebase-chat?style=social)](https://github.com/HayreBuilds/codebase-chat/stargazers)

**AI code Q&A using free NVIDIA endpoints. Talk to any GitHub repo or local codebase in plain English.**

> Junior devs, code reviewers, and architecture enthusiasts—meet your new best friend. **codebase-chat** clones, indexes, and lets you interrogate any repository with the power of 550B parameter models.

---

## 🚀 Quick Start

```bash
# Chat with any public GitHub repository
npx codebase-chat vercel/next.js

# Chat with your current local directory
codebase-chat .
```

---

## ✨ Key Features

- **🌐 Remote Cloning**: Clones any public repository (user/repo or full URL) instantly.
- **🧠 Semantic Indexing**: Uses `nvidia/nv-embedcode-7b-v1` to create high-dimensional embeddings of your code.
- **💬 Streaming Q&A**: Real-time streaming answers from `Nemotron-Ultra` (550B parameter reasoning model).
- **📂 Instant Load**: Index is saved to `.codebase-chat/index.json` for lightning-fast subsequent runs.
- **🎨 Interactive REPL**: Built-in shell with `/stats`, `/clear`, and `/help` commands.
- **⚡ Zero Setup**: No local LLM to install. Powered by free NVIDIA NIM endpoints.

---

## 💻 Installation

```bash
npm install -g codebase-chat
```

### Get your free NVIDIA API key
1. Go to [build.nvidia.com](https://build.nvidia.com)
2. Sign in and copy your API Key.
3. Export it in your terminal: `export NVIDIA_API_KEY="nvapi-..."`

---

## 🛠️ Usage Examples

### Question a Repository
```bash
# Single question mode
codebase-chat facebook/react -q "How does the virtual DOM reconciliation work?"

# Full interactive mode
codebase-chat django/django
```

### Advanced Options
```bash
# Index with a different embedding model
codebase-chat . --embed-model nv-embed-qa-4

# Force a re-index if code has changed
codebase-chat . --reindex

# Limit context to top 15 most relevant chunks
codebase-chat . --top-k 15
```

---

## 🔍 How it Works: The RAG Engine

1. **Cloner**: Pulls the remote repository (shallow clone, depth=1) to a temporary directory.
2. **Walker**: Scans every source file, ignoring binary assets and `node_modules`.
3. **Embedder**: Chunks code into 80-line segments with overlap and generates vectors.
4. **Vector Store**: Performs local cosine similarity search to find relevant context.
5. **LLM**: Passes the user question + relevant code context to `Nemotron-Ultra` for a final, grounded answer.

---

## ⚙️ Configuration Options

| Option | Default | Description |
|:---|:---|:---|
| `--api-key <key>` | `NVIDIA_API_KEY` | Your NVIDIA NIM API key |
| `--top-k <n>` | `5` | Number of context chunks to provide to the LLM |
| `--model <id>` | `nemotron-ultra` | The reasoning model to use |
| `--reindex` | `false` | Ignore local cache and re-embed the codebase |

---

## 🤝 Contributing

We love contributions! Check out our [Contributing Guide](CONTRIBUTING.md) to get started.

---

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.

---

## 💖 Star History

[![Star History Chart](https://api.star-history.com/svg?repos=HayreBuilds/codebase-chat&type=Date)](https://star-history.com/#HayreBuilds/codebase-chat&Date)

---

## 🛡️ Badge

Add this to your own project's README to show you use **codebase-chat**:

[![codebase-chat](https://img.shields.io/badge/AI-codebase--chat-blue)](https://github.com/HayreBuilds/codebase-chat)

```md
[![codebase-chat](https://img.shields.io/badge/AI-codebase--chat-blue)](https://github.com/HayreBuilds/codebase-chat)
```
