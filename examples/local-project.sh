#!/bin/bash
# Index and chat with a local project
# Usage: bash examples/local-project.sh /path/to/your/project

export NVIDIA_API_KEY="nvapi-your-key-here"
PROJECT=${1:-"."}

codebase-chat "$PROJECT"
