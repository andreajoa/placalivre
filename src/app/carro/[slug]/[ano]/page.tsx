import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ModeloOficialPage } from "@/components/ModeloOficialPage";
import { findVehicleProfileBySlug } from "@/data/brazil-models";
import { expandModelYears, getAllProgrammaticModelYearParams } from "@/lib/seo-years";
import { store } from "@/lib/store";

const baseUrl = (process.env.APP_URL || "https://placalivre.nexaclouds.online").replace(/\/$/, "");

export function generateStaticParams() {
  return getAllProgrammaticModelYearParams();
}

export async function generateMetadata(context: {
  params: Promise<{ slug: string; ano: string }>;
}): Promise<Metadata> {
  const { slug, ano } = await context.params;
  const m = findVehicleProfileBySlug(slug);
  const y = Number(ano);
  if (!m || !expandModelYears(m.yearsRange).includes(y)) return { title: "Modelo não encontrado" };
  const title = `${m.brand} ${m.model} ${y}: preço na Tabela FIPE oficial`;
  const description = `Preço do ${m.brand} ${m.model} ${y} direto da Tabela FIPE oficial, por versão, com código de autenticação e histórico real dos últimos 12 meses.`;
  return {
    title,
    description,
    keywords: [`${m.brand} ${m.model} ${y} tabela fipe`, `preço ${m.brand} ${m.model} ${y}`, `${m.brand} ${m.model} ${y} fipe`],
    alternates: { canonical: `${baseUrl}/carro/${m.slug}/${y}` },
  };
}

export default async function CarroModeloAnoPage(context: { params: Promise<{ slug: string; ano: string }> }) {
  const { slug, ano } = await context.params;
  const m = findVehicleProfileBySlug(slug);
  const y = Number(ano);
  if (!m || !expandModelYears(m.yearsRange).includes(y)) notFound();
  const reviews = await store.listReviews(m.slug);
  return <ModeloOficialPage m={m} year={y} reviews={reviews} />;
}
