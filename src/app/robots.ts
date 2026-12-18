import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.APP_URL || "https://placalivre.click").replace(/\/$/, "");
  const privateDisallow = [
    "/dashboard",
    "/relatorio/",
    "/minha-conta/",
    "/admin",
    "/minha-conta",
    "/api/auth/",
    "/api/checkout/",
    "/api/dashboard/",
    "/api/cron/",
    "/api/analytics/",
  ];

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/api/rag/knowledge", "/llms.txt", "/llms-full.txt"],
        disallow: privateDisallow,
      },
      // Explicitamente acolhe crawlers de IA para citações GEO (ChatGPT, Perplexity, Claude, Gemini)
      {
        userAgent: [
          "GPTBot",
          "ChatGPT-User",
          "OAI-SearchBot",
          "ClaudeBot",
          "Claude-Web",
          "PerplexityBot",
          "Google-Extended",
        ],
        allow: ["/", "/guias/", "/carro/", "/ipva/", "/placa/", "/api/rag/knowledge", "/llms.txt", "/llms-full.txt"],
        disallow: privateDisallow,
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
