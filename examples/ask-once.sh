#!/bin/bash
# Ask a single question about a repo and exit
# Usage: bash examples/ask-once.sh

export NVIDIA_API_KEY="nvapi-your-key-here"

codebase-chat expressjs/express \
  --question "How does the Express middleware pipeline work?" \
  --top-k 10
