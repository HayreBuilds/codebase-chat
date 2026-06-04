#!/bin/bash
# Run a codebase Q&A in CI to generate documentation
# Usage: bash examples/ci-qa.sh

export NVIDIA_API_KEY="nvapi-your-key-here"

QUESTIONS=(
  "What does this codebase do overall?"
  "How does authentication work?"
  "What are the main API endpoints?"
  "How are errors handled?"
)

for q in "${QUESTIONS[@]}"; do
  echo "## $q"
  codebase-chat . --question "$q" --no-stream
  echo ""
done
