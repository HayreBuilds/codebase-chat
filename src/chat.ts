import type { SearchResult, ChatMessage } from "./types.js";

const NIM_BASE_URL = "https://integrate.api.nvidia.com/v1";
const DEFAULT_MODEL = "nvidia/nemotron-3-ultra-550b-a55b";

export function buildSystemPrompt(repoName: string, language: string): string {
  return `You are an expert software engineer and code assistant analyzing the "${repoName}" codebase.

You have been given relevant code snippets from the codebase as context. Your job is to:
1. Answer questions accurately based on the provided code context
2. Reference specific files and line numbers when relevant (e.g. "In src/auth.ts line 42...")
3. Explain code clearly and concisely
4. Point out patterns, architectural decisions, and potential issues when relevant
5. If the context doesn't contain enough information to answer fully, say so honestly

The codebase appears to be primarily ${language}. Be precise and technical in your responses.`;
}

export function buildContext(results: SearchResult[]): string {
  if (results.length === 0) return "No relevant code found.";

  return results
    .map(
      (r) =>
        `// File: ${r.chunk.file} (lines ${r.chunk.startLine}-${r.chunk.endLine}) [relevance: ${(r.score * 100).toFixed(1)}%]\n\`\`\`${r.chunk.language}\n${r.chunk.content}\n\`\`\``
    )
    .join("\n\n---\n\n");
}

export async function askQuestion(
  question: string,
  context: string,
  history: ChatMessage[],
  apiKey: string,
  options: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
    repoName: string;
    primaryLanguage: string;
  }
): Promise<string> {
  const systemPrompt = buildSystemPrompt(options.repoName, options.primaryLanguage);

  const messages = [
    { role: "system" as const, content: systemPrompt },
    ...history.slice(-6), // keep last 3 exchanges for context
    {
      role: "user" as const,
      content: `## Relevant code from the codebase:\n\n${context}\n\n## Question:\n${question}`,
    },
  ];

  const response = await fetch(`${NIM_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: options.model ?? DEFAULT_MODEL,
      messages,
      temperature: options.temperature ?? 0.2,
      max_tokens: options.maxTokens ?? 2048,
      top_p: 0.7,
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Chat API error ${response.status}: ${body}`);
  }

  const data = await response.json() as {
    choices: Array<{ message: { content: string } }>;
  };

  return data.choices[0]?.message.content ?? "No response generated.";
}

export async function* streamQuestion(
  question: string,
  context: string,
  history: ChatMessage[],
  apiKey: string,
  options: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
    repoName: string;
    primaryLanguage: string;
  }
): AsyncGenerator<string> {
  const systemPrompt = buildSystemPrompt(options.repoName, options.primaryLanguage);

  const messages = [
    { role: "system" as const, content: systemPrompt },
    ...history.slice(-6),
    {
      role: "user" as const,
      content: `## Relevant code from the codebase:\n\n${context}\n\n## Question:\n${question}`,
    },
  ];

  const response = await fetch(`${NIM_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({
      model: options.model ?? DEFAULT_MODEL,
      messages,
      temperature: options.temperature ?? 0.2,
      max_tokens: options.maxTokens ?? 2048,
      top_p: 0.7,
      stream: true,
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Stream error ${response.status}: ${body}`);
  }

  if (!response.body) throw new Error("No response body");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed === "data: [DONE]") continue;
        if (trimmed.startsWith("data: ")) {
          try {
            const chunk = JSON.parse(trimmed.slice(6)) as {
              choices: Array<{ delta: { content?: string } }>;
            };
            const content = chunk.choices[0]?.delta?.content;
            if (content) yield content;
          } catch {
            // skip
          }
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}
