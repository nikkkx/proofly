import { CORPUS_LIMITS } from "./limits.ts";
import type { DocumentChunk, RetrievalResult, RetrievedChunk, SourceDocument } from "./types.ts";

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "has", "he",
  "in", "is", "it", "its", "of", "on", "or", "that", "the", "to", "was", "were",
  "will", "with", "what", "which", "who", "whom", "this", "these", "those", "can",
  "could", "would", "should", "do", "does", "did", "have", "had", "not", "but",
]);

export function tokenizeForBm25(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

export function retrieveMultiDocBM25(
  query: string,
  docs: SourceDocument[],
  options?: {
    maxChunks?: number;
    minChunksPerDoc?: number;
  }
): RetrievalResult {
  const maxChunks = options?.maxChunks ?? CORPUS_LIMITS.MAX_RETRIEVED_CHUNKS;
  const minChunksPerDoc = options?.minChunksPerDoc ?? CORPUS_LIMITS.MIN_CHUNKS_PER_DOC;

  const allChunks: DocumentChunk[] = docs.flatMap((d) => d.chunks);
  const limitations: string[] = [
    "Lexical BM25 retrieval only: synonyms or paraphrases without shared keywords may rank lower.",
  ];

  if (allChunks.length === 0) {
    return {
      chunks: [],
      total_chunks_searched: 0,
      docs_covered: [],
      limitations: [...limitations, "No document chunks available to search."],
    };
  }

  const queryTerms = Array.from(new Set(tokenizeForBm25(query)));
  if (queryTerms.length === 0) {
    limitations.push("Query contained no searchable keywords; falling back to leading chunks per document.");
  }

  const tokenizedDocs = allChunks.map((c) => tokenizeForBm25(c.text));
  const avgDocLen =
    tokenizedDocs.reduce((sum, tokens) => sum + tokens.length, 0) /
    Math.max(1, tokenizedDocs.length);

  // Document frequency per query term
  const df = new Map<string, number>();
  for (const term of queryTerms) {
    let count = 0;
    for (const tokens of tokenizedDocs) {
      if (tokens.includes(term)) count++;
    }
    df.set(term, count);
  }

  const k1 = 1.5;
  const b = 0.75;
  const N = allChunks.length;

  const scored: RetrievedChunk[] = allChunks.map((chunk, idx) => {
    const tokens = tokenizedDocs[idx];
    const docLen = tokens.length || 1;
    const tfMap = new Map<string, number>();
    for (const t of tokens) {
      tfMap.set(t, (tfMap.get(t) ?? 0) + 1);
    }

    let score = 0;
    const matchedTerms: string[] = [];

    for (const term of queryTerms) {
      const tf = tfMap.get(term) ?? 0;
      if (tf === 0) continue;
      matchedTerms.push(term);
      const termDf = df.get(term) ?? 0;
      const idf = Math.log(1 + (N - termDf + 0.5) / (termDf + 0.5));
      const denom = tf + k1 * (1 - b + b * (docLen / Math.max(1, avgDocLen)));
      score += idf * ((tf * (k1 + 1)) / denom);
    }

    return { chunk, score, matched_terms: matchedTerms };
  });

  // Deduplicate by chunk_id and ensure multi-document coverage
  const selectedIds = new Set<string>();
  const selected: RetrievedChunk[] = [];

  for (const doc of docs) {
    const docChunks = scored
      .filter((s) => s.chunk.doc_id === doc.doc_id)
      .sort((a, b) => b.score - a.score || a.chunk.chunk_index - b.chunk.chunk_index);

    const bestScore = docChunks[0]?.score ?? 0;
    if (queryTerms.length > 0 && bestScore === 0) {
      limitations.push(
        `Source "${doc.title}" had 0 keyword matches for this query; included leading passages for coverage.`
      );
    }

    for (const item of docChunks.slice(0, minChunksPerDoc)) {
      if (!selectedIds.has(item.chunk.chunk_id) && selected.length < maxChunks) {
        selectedIds.add(item.chunk.chunk_id);
        selected.push(item);
      }
    }
  }

  // Fill remaining slots globally by BM25 score
  const remaining = scored
    .filter((s) => !selectedIds.has(s.chunk.chunk_id))
    .sort((a, b) => b.score - a.score || a.chunk.chunk_index - b.chunk.chunk_index);

  for (const item of remaining) {
    if (selected.length >= maxChunks) break;
    selectedIds.add(item.chunk.chunk_id);
    selected.push(item);
  }

  selected.sort((a, b) => b.score - a.score);

  return {
    chunks: selected,
    total_chunks_searched: allChunks.length,
    docs_covered: Array.from(new Set(selected.map((s) => s.chunk.doc_id))),
    limitations,
  };
}
