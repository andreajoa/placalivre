import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ModeloOficialPage } from "@/components/ModeloOficialPage";
import { BRAZIL_MODEL_CATALOG, findVehicleProfileBySlug } from "@/data/brazil-models";
import { store } from "@/lib/store";

const baseUrl = (process.env.APP_URL || "https://placalivre.nexaclouds.online").replace(/\/$/, "");

export function generateStaticParams() {
  return BRAZIL_MODEL_CATALOG.map((m) => ({ slug: m.slug }));
}

export async function generateMetadata(context: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await context.params;
  const m = findVehicleProfileBySlug(slug);
  if (!m) return { title: "Modelo não encontrado" };
  const title = `${m.brand} ${m.model}: preço na Tabela FIPE oficial e histórico de 12 meses`;
  const description = `Preço do ${m.brand} ${m.model} direto da Tabela FIPE oficial, por versão e ano, com código de autenticação e histórico real dos últimos 12 meses.`;
  return {
    title,
    description,
    keywords: [
      `tabela fipe ${m.brand} ${m.model}`,
      `preço ${m.brand} ${m.model} usado`,
      `${m.brand} ${m.model} fipe`,
    ],
    alternates: { canonical: `${baseUrl}/carro/${m.slug}` },
    openGraph: { title, description, type: "article", locale: "pt_BR" },
  };
}

export default async function CarroModeloSeoPage(context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const m = findVehicleProfileBySlug(slug);
  if (!m) notFound();
  const reviews = await store.listReviews(m.slug);
  return <ModeloOficialPage m={m} reviews={reviews} />;
}
