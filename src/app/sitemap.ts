import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.APP_URL || "https://placalivre.nexaclouds.online").replace(/\/$/, "");
  const routes = [
    "",
    "/consultar",
    "/tradutor-laudo",
    "/copiloto-vistoria",
    "/comparar",
    "/planos",
    "/placa/BRA2E19",
    "/placa/LEI4F88",
    "/placa/SIN9X01",
  ];
  return routes.map((route) => ({
    url: `${base}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "" ? "daily" : "weekly",
    priority: route === "" ? 1 : 0.8,
  }));
}
