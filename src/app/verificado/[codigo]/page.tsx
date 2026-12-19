import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  CheckCircle,
  MapPin,
  ShieldCheck,
  ShieldWarning,
  WarningOctagon,
  WhatsappLogo,
} from "@phosphor-icons/react/dist/ssr";
import { permiteSemaforo } from "@/lib/cobertura-relatorio";
import { store } from "@/lib/store";
import { QuickPlateCta } from "@/components/QuickPlateCta";

export const dynamic = "force-dynamic";

export async function generateMetadata(context: {
  params: Promise<{ codigo: string }>;
}): Promise<Metadata> {
  const { codigo } = await context.params;
  const seal = await store.getVerifiedSeal(codigo);
  if (!seal) return { title: "Selo não encontrado · PlacaLivre" };
  return {
    title: `Relatório da placa ${seal.plateMercosul} (${seal.vehicleLabel}) · PlacaLivre`,
    description: `Consulta PlacaLivre para ${seal.vehicleLabel} (${seal.plateMercosul}) · Anunciado por ${seal.dealerName}.`,
  };
}

export default async function SeloVerificadoPage(context: {
  params: Promise<{ codigo: string }>;
}) {
  const { codigo } = await context.params;
  const seal = await store.getVerifiedSeal(codigo);
  if (!seal) notFound();

  const report = await store.getReport(seal.reportId);
  const mostrarNota = report && permiteSemaforo(report.payload);
  await store.incrementSealScan(seal.code);
  const baseUrl = (process.env.APP_URL || "https://placalivre.click").replace(/\/$/, "");
  const publicUrl = `${baseUrl}/verificado/${seal.code}`;
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(publicUrl)}`;

  const isGreen = seal.signal === "VERDE";
  const isYellow = seal.signal === "AMARELO";
  const signalColor = isGreen
    ? "border-[#059669] bg-[#ECFDF5] text-[#065F46]"
    : isYellow
      ? "border-[#D97706] bg-[#FFFBEB] text-[#92400E]"
      : "border-[#DC2626] bg-[#FEF2F2] text-[#991B1B]";

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6">
      {/* CARTÃO OFICIAL DO SELO VERIFICADO */}
      <section className="overflow-hidden rounded-2xl border-2 border-[#0D1117] bg-white shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0D1117] px-6 py-4 text-white">
          <div className="flex items-center gap-2">
            <ShieldCheck size={24} weight="fill" className="text-[#34D399]" />
            <div>
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#34D399]">
                RELATÓRIO · PLACALIVRE
              </div>
              <h1 className="font-display text-xl font-extrabold sm:text-2xl">
                Placa consultada {seal.plateMercosul}
              </h1>
            </div>
          </div>
          <span className="rounded-lg bg-white/10 px-3 py-1 font-mono text-xs font-bold text-white">
            Código: {seal.code}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-12 md:items-center">
          <div className="space-y-4 md:col-span-8">
            <div>
              <div className="text-xs font-semibold uppercase text-[#6B7280]">Veículo consultado</div>
              <div className="font-display text-2xl font-extrabold text-[#0D1117]">
                {seal.vehicleLabel}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#4B5563]">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <MapPin size={14} weight="bold" className="text-[#059669]" />
                  {seal.dealerCity || "Brasil"}
                </span>
                <span>Anunciante: <strong>{seal.dealerName}</strong></span>
                <span className="font-mono">
                  FIPE · <strong>{seal.fipeValueBrl>0?"R$ "+seal.fipeValueBrl.toLocaleString("pt-BR"):"Não informada"}</strong>
                </span>
              </div>
            </div>

            {mostrarNota ? <div className={`rounded-xl border-2 p-4 ${signalColor}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 font-display text-lg font-extrabold">
                  {isGreen ? (
                    <CheckCircle size={22} weight="fill" />
                  ) : isYellow ? (
                    <ShieldWarning size={22} weight="fill" />
                  ) : (
                    <WarningOctagon size={22} weight="fill" />
                  )}
                  Semáforo {seal.signal} · Nota {seal.score}/100
                </div>
                <span className="font-mono text-xs font-bold">
                  Emitido em {new Date(seal.createdAt).toLocaleDateString("pt-BR")}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed">
                {isGreen
                  ? "Placa auditada no PlacaLivre com excelente pontuação geral de procedência. Recomendamos sempre validar o documento físico e fazer vistoria presencial antes de transferir."
                  : isYellow
                    ? "Placa auditada com pontos de atenção registrados no relatório completo — abra o laudo para conferir os detalhes antes de negociar."
                    : "Atenção: constam alertas graves registrados para esta placa. Leia o relatório completo antes de qualquer pagamento."}
              </p>
            </div> : <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">{report?.payload.cacheMeta.isDemoBureau?"Exemplo fictício. ":""}Este código identifica a consulta. Ele não comprova procedência, ausência de restrições ou segurança da compra.</p>}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={`/placa/${seal.plate}`}
                className="inline-flex items-center gap-2 rounded-lg bg-[#059669] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#047857]"
              >
                Ver Relatório Desta Placa <ArrowRight size={14} weight="bold" />
              </Link>
              {seal.dealerWhatsapp && (
                <a
                  href={`https://wa.me/55${seal.dealerWhatsapp}?text=${encodeURIComponent(`Olá! Vi o Selo Placa Verificada (${seal.code}) do ${seal.vehicleLabel} no PlacaLivre e tenho interesse.`)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0D1117] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1F2937]"
                >
                  <WhatsappLogo size={16} weight="fill" className="text-[#34D399]" />
                  Falar com {seal.dealerName}
                </a>
              )}
            </div>
          </div>

          {/* QR Code Escaneável para Vitrine / Anúncio */}
          <div className="flex flex-col items-center rounded-xl border border-[#E2E6EA] bg-[#F6F7F8] p-4 text-center md:col-span-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrSrc}
              alt={`QR Code Relatório da placa ${seal.plateMercosul}`}
              width={180}
              height={180}
              className="rounded-lg border border-[#E2E6EA] bg-white p-1.5"
            />
            <div className="mt-2 font-mono text-[11px] font-bold text-[#0D1117]">{seal.code}</div>
            <div className="mt-0.5 text-[11px] text-[#6B7280]">
              {seal.scansCount + 1} verificação(ões) · válido até{" "}
              {new Date(seal.expiresAt).toLocaleDateString("pt-BR")}
            </div>
          </div>
        </div>
      </section>

      {/* Loop Viral Pago pelo Lojista: todo comprador que escaneia vira novo lead grátis! */}
      <QuickPlateCta
        heading="Está comparando outros carros usados? Puxe a placa grátis agora!"
        subtitle="Use o mesmo sistema que os melhores lojistas usam: descubra FIPE, problemas crônicos, leilão, sinistro e RENAJUD antes de fechar."
        contextLabel={`Selo Verificado ${seal.code}`}
      />

      <div className="rounded-xl border border-[#E2E6EA] bg-white p-5 text-center text-xs text-[#4B5563]">
        Você é lojista ou revendedor de seminovos e quer o{" "}
        <strong>Selo Placa Verificada com QR Code + Relatórios White-Label</strong> em todos os seus anúncios da OLX e Webmotors?{" "}
        <Link href="/planos?destaque=SUB_LOJISTA_PRO" className="font-bold text-[#059669] hover:underline">
          Conheça o plano Lojista Pro →
        </Link>
      </div>
    </div>
  );
}
