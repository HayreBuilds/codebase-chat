const NIM_BASE_URL = "https://integrate.api.nvidia.com/v1";
const EMBED_MODEL = "nvidia/nv-embedcode-7b-v1";
const BATCH_SIZE = 10;
const RATE_LIMIT_DELAY = 500;

export async function embedTexts(
  texts: string[],
  apiKey: string,
  onProgress?: (done: number, total: number) => void
): Promise<number[][]> {
  const results: number[][] = new Array(texts.length);

  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);
    const embeddings = await embedBatch(batch, apiKey);

    for (let j = 0; j < embeddings.length; j++) {
      results[i + j] = embeddings[j]!;
    }

    if (onProgress) onProgress(Math.min(i + BATCH_SIZE, texts.length), texts.length);

    if (i + BATCH_SIZE < texts.length) {
      await sleep(RATE_LIMIT_DELAY);
    }
  }

  return results;
}

async function embedBatch(texts: string[], apiKey: string): Promise<number[][]> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await sleep(1000 * attempt * 2);

    try {
      const response = await fetch(`${NIM_BASE_URL}/embeddings`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: EMBED_MODEL,
          input: texts,
          input_type: "passage",
          truncate: "END",
        }),
      });

      if (!response.ok) {
        const body = await response.text().catch(() => "");
        if (response.status === 429) {
          lastError = new Error(`Rate limited: ${body}`);
          await sleep(2000 * (attempt + 1));
          continue;
        }
        throw new Error(`Embedding API error ${response.status}: ${body}`);
      }

      const data = await response.json() as {
        data: Array<{ index: number; embedding: number[] }>;
      };

      return data.data
        .sort((a, b) => a.index - b.index)
        .map((d) => d.embedding);
    } catch (err) {
      lastError = err as Error;
      if (attempt < 2) continue;
    }
  }

  throw lastError ?? new Error("Embedding failed after 3 attempts");
}

export async function embedQuery(text: string, apiKey: string): Promise<number[]> {
  const response = await fetch(`${NIM_BASE_URL}/embeddings`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: EMBED_MODEL,
      input: text,
      input_type: "query",
      truncate: "END",
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Query embedding error ${response.status}: ${body}`);
  }

  const data = await response.json() as { data: Array<{ embedding: number[] }> };
  return data.data[0]?.embedding ?? [];
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

// Embedding cost note:
// nvidia/nv-embedcode-7b-v1 is free on NVIDIA NIM.
// Rate limits apply — the 500ms delay between batches handles this gracefully.
// For repos with 5,000+ chunks, indexing typically takes 3–8 minutes.
