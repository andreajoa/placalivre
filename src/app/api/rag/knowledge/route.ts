import { NextRequest, NextResponse } from "next/server";
import {
  getRagKnowledgeCorpus,
  retrieveAutomotiveKnowledge,
  type RagKnowledgeChunk,
} from "@/lib/rag-engine";

export const dynamic = "force-dynamic";

const ALLOWED_CATEGORIES = new Set(["MODELO", "IPVA", "GLOSSARIO", "GUIA", "PLANOS"]);

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const query = (searchParams.get("q") || "").trim();
  const format = (searchParams.get("format") || "json").toLowerCase();
  const limitRaw = Number(searchParams.get("limit") || "6");
  const limit = Number.isFinite(limitRaw) ? Math.min(20, Math.max(1, limitRaw)) : 6;
  const rawCat = (searchParams.get("category") || "").toUpperCase();
  const category = ALLOWED_CATEGORIES.has(rawCat)
    ? (rawCat as RagKnowledgeChunk["category"])
    : undefined;

  const baseUrl = (process.env.APP_URL || "https://placalivre.nexaclouds.online").replace(/\/$/, "");
  const corpus = getRagKnowledgeCorpus();
  const results = retrieveAutomotiveKnowledge(query, { limit, category });

  if (format === "markdown" || format === "md" || format === "txt") {
    const md = [
      `# PlacaLivre RAG Knowledge Base`,
      `Fonte oficial: ${baseUrl}`,
      query ? `Consulta: "${query}"` : `Total indexado: ${corpus.length} documentos verificados`,
      "",
      ...results.map((r) =>
        [
          `## ${r.title}`,
          `- Categoria: ${r.category}`,
          `- URL canônica: ${baseUrl}${r.url}`,
          `- Resposta direta: ${r.citableAnswer}`,
          ...r.facts.map((f) => `- ${f}`),
          "",
        ].join("\n")
      ),
    ].join("\n");

    return new NextResponse(md, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Cache-Control": "public, max-age=3600, s-maxage=3600",
      },
    });
  }

  return NextResponse.json(
    {
      source: "PlacaLivre — Inteligência Veicular Brasileira",
      baseUrl,
      updatedAt: "2026-12-18",
      totalIndexedDocuments: corpus.length,
      query: query || null,
      category: category || "ALL",
      count: results.length,
      results: results.map((r) => ({
        ...r,
        canonicalUrl: `${baseUrl}${r.url}`,
      })),
    },
    {
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=3600",
      },
    }
  );
}
