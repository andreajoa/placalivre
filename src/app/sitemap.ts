import { buscas } from "@/data/busca";
import type { MetadataRoute } from "next";
import { posts } from "@/data/blog";
import { BRAZIL_IPVA_RULES } from "@/data/brazil-ipva";
import { BRAZIL_MODEL_CATALOG } from "@/data/brazil-models";
import { SEO_GUIDES } from "@/data/seo-guides";
import { getAllProgrammaticModelYearParams } from "@/lib/seo-years";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.APP_URL || "https://placalivre.click").replace(/\/$/, "");
  const now = new Date();

  const coreRoutes: MetadataRoute.Sitemap = [
    { url: `${base}`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${base}/consultar`, lastModified: now, changeFrequency: "daily", priority: 0.95 },
    { url: `${base}/planos`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/guias`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/tradutor-laudo`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${base}/copiloto-vistoria`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${base}/comparar`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${base}/leiloes`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/situacao-e-restricoes`, lastModified: now, changeFrequency: "monthly", priority: 0.85 },
    { url: `${base}/crlv-debitos`, lastModified: now, changeFrequency: "weekly", priority: 0.88 },
    { url: `${base}/afiliados`, lastModified: now, changeFrequency: "weekly", priority: 0.88 },
  ];

  const guideRoutes: MetadataRoute.Sitemap = SEO_GUIDES.map((g) => ({
    url: `${base}/guias/${g.slug}`,
    lastModified: new Date(g.updatedAt),
    changeFrequency: "monthly",
    priority: 0.88,
  }));

  const modelRoutes: MetadataRoute.Sitemap = BRAZIL_MODEL_CATALOG.map((m) => ({
    url: `${base}/carro/${m.slug}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.82,
  }));

  const modelYearRoutes: MetadataRoute.Sitemap = getAllProgrammaticModelYearParams().map((item) => ({
    url: `${base}/carro/${item.slug}/${item.ano}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.79,
  }));

  const ipvaRoutes: MetadataRoute.Sitemap = BRAZIL_IPVA_RULES.map((st) => ({
    url: `${base}/ipva/${st.uf.toLowerCase()}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.78,
  }));

  return [...coreRoutes, {url:base+"/sobre"}, {url:base+"/servicos"}, ...buscas.map(b=>({url:base+"/consultar/"+b.slug})), {url:base+"/blog"}, ...posts.map(p=>({url:base+"/blog/"+p.slug,lastModified:new Date("2026-12-18")})), ...guideRoutes, ...modelRoutes, ...modelYearRoutes, ...ipvaRoutes];
}
