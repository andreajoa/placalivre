"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowClockwise, Warning, Wallet } from "@phosphor-icons/react";

interface Fontes {
  verificadoEm: string;
  apiPlacas: {
    ligada: boolean;
    respondeu: boolean;
    saldoBrl: number | null;
    consultasDisponiveis: number | null;
    custoPorConsultaBrl: number;
    nivel: "ok" | "baixo" | "critico" | "desconhecido";
    recarregarEm: string;
  };
  custoConsultaGratisBrl: number;
  produtos: Array<{
    code: string;
    nome: string;
    precoBrl: number;
    intervalo: string | null;
    vendido: boolean;
    faltando: string[];
    custoFonteBrl: number | null;
    taxaPixBrl: number;
    taxaCartaoBrl: number;
    lucroPixBrl: number | null;
    lucroCartaoBrl: number | null;
  }>;
}

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Saldo ao vivo da API Placas + custo e lucro de cada produto. Atualiza a cada 2 minutos. */
export function SaldoFontesCard() {
  const [d, setD] = useState<Fontes | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const res = await fetch("/api/dashboard/fontes", { cache: "no-store" });
      const json = (await res.json()) as Fontes & { error?: string };
      if (!res.ok) throw new Error(json.error || "Falha ao ler o saldo.");
      setD(json);
      setErro(null);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void carregar();
    const t = setInterval(() => void carregar(), 120000);
    return () => clearInterval(t);
  }, [carregar]);

  const a = d?.apiPlacas;
  const cor =
    a?.nivel === "critico" || a?.nivel === "desconhecido"
      ? "border-[#FCA5A5] bg-[#FEF2F2]"
      : a?.nivel === "baixo"
        ? "border-[#FDE68A] bg-[#FFFBEB]"
        : "border-[#A7F3D0] bg-[#ECFDF5]";

  return (
    <div className="space-y-5 rounded-xl border border-[#E2E6EA] bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="inline-flex items-center gap-2 font-display text-lg font-bold text-[#0D1117]">
          <Wallet size={20} weight="bold" className="text-[#059669]" /> Saldo da API Placas e custo de cada venda
        </h2>
        <button
          type="button"
          onClick={() => void carregar()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#0D1117] px-3 py-1.5 text-xs font-bold hover:bg-[#0D1117] hover:text-white"
        >
          <ArrowClockwise size={14} className={carregando ? "animate-spin" : ""} /> Atualizar
        </button>
      </div>

      {erro && <p className="text-sm text-[#991B1B]">{erro}</p>}

      {a && (
        <div className={`rounded-xl border p-5 ${cor}`}>
          {!a.ligada ? (
            <p className="text-sm font-semibold text-[#92400E]">A chave da API Placas não está configurada no servidor.</p>
          ) : !a.respondeu ? (
            <p className="text-sm font-semibold text-[#991B1B]">
              A API Placas não respondeu com esta chave. Confira a chave no painel do NexaCloud.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div>
                <div className="text-xs font-semibold text-[#374151]">Saldo agora</div>
                <div className="font-display text-3xl font-extrabold text-[#0D1117]">{brl(a.saldoBrl ?? 0)}</div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#374151]">Consultas que ainda cabem</div>
                <div className="font-display text-3xl font-extrabold text-[#0D1117]">
                  {(a.consultasDisponiveis ?? 0).toLocaleString("pt-BR")}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#374151]">Custo por consulta</div>
                <div className="font-display text-3xl font-extrabold text-[#0D1117]">{brl(a.custoPorConsultaBrl)}</div>
              </div>
              <div className="flex flex-col justify-center gap-2">
                {a.nivel !== "ok" && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#991B1B]">
                    <Warning size={14} weight="fill" /> {a.nivel === "critico" ? "Saldo crítico" : "Saldo baixo"} — recarregue
                  </span>
                )}
                <a
                  href={a.recarregarEm}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg bg-[#059669] px-3 py-2 text-center text-xs font-bold text-white hover:bg-[#047857]"
                >
                  Adicionar saldo
                </a>
              </div>
            </div>
          )}
          <p className="mt-3 text-[11px] text-[#4B5563]">
            {a.respondeu && <>Cada chamada básica à API custa {brl(a.custoPorConsultaBrl)}, inclusive em consultas gratuitas. O cache pode evitar esse custo. </>} Alerta: amarelo abaixo de R$ 20, vermelho abaixo de R$ 10. Verificado em{" "}
            {new Date(d!.verificadoEm).toLocaleString("pt-BR")}.
          </p>
        </div>
      )}

      {d && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b border-[#E2E6EA] text-[#6B7280]">
              <tr>
                <th className="py-2 pr-3">Produto</th>
                <th className="py-2 pr-3">Cliente paga</th>
                <th className="py-2 pr-3">Custo da fonte</th>
                <th className="py-2 pr-3">Taxa Pix / Cartão</th>
                <th className="py-2 pr-3">Sobra estimada antes de impostos (Pix / Cartão)</th>
                <th className="py-2">Situação</th>
              </tr>
            </thead>
            <tbody>
              {d.produtos.map((p) => (
                <tr key={p.code} className="border-b border-[#F3F4F6]">
                  <td className="py-2 pr-3 font-semibold text-[#0D1117]">{p.nome}</td>
                  <td className="py-2 pr-3 font-mono">
                    {brl(p.precoBrl)}
                    {p.intervalo === "month" ? "/mês" : p.intervalo === "year" ? "/ano" : ""}
                  </td>
                  <td className="py-2 pr-3 font-mono">{p.custoFonteBrl === null ? "—" : brl(p.custoFonteBrl)}</td>
                  <td className="py-2 pr-3 font-mono">
                    {brl(p.taxaPixBrl)} / {brl(p.taxaCartaoBrl)}
                  </td>
                  <td className="py-2 pr-3 font-mono font-bold text-[#047857]">
                    {p.lucroPixBrl === null ? "—" : `${brl(p.lucroPixBrl)} / ${brl(p.lucroCartaoBrl ?? 0)}`}
                  </td>
                  <td className="py-2">
                    {p.vendido ? (
                      <span className="rounded bg-[#ECFDF5] px-2 py-0.5 font-bold text-[#047857]">À venda</span>
                    ) : (
                      <span className="rounded bg-[#F3F4F6] px-2 py-0.5 font-semibold text-[#6B7280]" title={p.faltando.join(", ")}>
                        Indisponível
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
