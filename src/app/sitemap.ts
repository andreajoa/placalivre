import type { MetadataRoute } from "next";
import { BRAZIL_IPVA_RULES } from "@/data/brazil-ipva";
import { BRAZIL_MODEL_CATALOG } from "@/data/brazil-models";
import { SEO_GUIDES } from "@/data/seo-guides";
import { getAllProgrammaticModelYearParams } from "@/lib/seo-years";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.APP_URL || "https://placalivre.nexaclouds.online").replace(/\/$/, "");
  const now = new Date();

  const coreRoutes: MetadataRoute.Sitemap = [
    { url: `${base}`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${base}/consultar`, lastModified: now, changeFrequency: "daily", priority: 0.95 },
    { url: `${base}/planos`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/guias`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/tradutor-laudo`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${base}/copiloto-vistoria`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${base}/comparar`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${base}/crlv-debitos`, lastModified: now, changeFrequency: "weekly", priority: 0.88 },
    { url: `${base}/afiliados`, lastModified: now, changeFrequency: "weekly", priority: 0.88 },
    { url: `${base}/verificado/PLV-BRA2E19`, lastModified: now, changeFrequency: "weekly", priority: 0.72 },
    { url: `${base}/placa/BRA2E19`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/placa/LEI4F88`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/placa/SIN9X01`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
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

  return [...coreRoutes, ...guideRoutes, ...modelRoutes, ...modelYearRoutes, ...ipvaRoutes];
}
