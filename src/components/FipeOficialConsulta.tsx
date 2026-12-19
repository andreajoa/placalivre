"use client";

import { useEffect, useState } from "react";
import { SealCheck, SpinnerGap } from "@phosphor-icons/react";

type Tipo = "carros" | "motos" | "caminhoes";
interface Opt {
  code: string;
  name: string;
}
interface Resultado {
  atual: {
    fipeCode: string;
    brand: string;
    model: string;
    yearModel: number;
    fuel: string;
    valueBrl: number;
    referenceMonth: string;
    authCode?: string;
    source: string;
  };
  historico: Array<{ month: string; valueBrl: number }>;
  variacao12mPct?: number;
  fonte: string;
}

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new Error(data.error || "Falha ao consultar a FIPE.");
  return data;
}

export function FipeOficialConsulta({
  title = "Tabela FIPE oficial",
  tipoInicial = "carros",
  marcaInicial,
  modeloInicial,
  anoInicial,
}: {
  title?: string;
  tipoInicial?: Tipo;
  /** Nome da marca para já vir selecionada (ex.: "Chevrolet"). */
  marcaInicial?: string;
  /** Texto para filtrar a lista de modelos (ex.: "Onix"). */
  modeloInicial?: string;
  /** Ano-modelo para destacar na lista de anos. */
  anoInicial?: number;
}) {
  const [tipo, setTipo] = useState<Tipo>(tipoInicial);
  const [marcas, setMarcas] = useState<Opt[]>([]);
  const [modelos, setModelos] = useState<Opt[]>([]);
  const [anos, setAnos] = useState<Opt[]>([]);
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [ano, setAno] = useState("");
  const [filtro, setFiltro] = useState("");
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const base = `/api/vehicle/fipe-oficial?tipo=${tipo}`;

  useEffect(() => {
    setMarcas([]);
    setMarca("");
    setLoading("marcas");
    setErro(null);
    getJson<{ marcas: Opt[] }>(base)
      .then((d) => {
        setMarcas(d.marcas);
        if (marcaInicial && tipo === "carros") {
          const alvo = marcaInicial.toLowerCase();
          const hit = d.marcas.find((m) => m.name.toLowerCase().includes(alvo) || alvo.includes(m.name.toLowerCase()));
          if (hit) setMarca(hit.code);
        }
      })
      .catch((e: Error) => setErro(e.message))
      .finally(() => setLoading(null));
  }, [base, marcaInicial, tipo]);

  useEffect(() => {
    setModelos([]);
    setModelo("");
    setFiltro(modeloInicial || "");
    if (!marca) return;
    setLoading("modelos");
    setErro(null);
    getJson<{ modelos: Opt[] }>(`${base}&marca=${marca}`)
      .then((d) => setModelos(d.modelos))
      .catch((e: Error) => setErro(e.message))
      .finally(() => setLoading(null));
  }, [base, marca, modeloInicial]);

  useEffect(() => {
    setAnos([]);
    setAno("");
    if (!modelo) return;
    setLoading("anos");
    setErro(null);
    getJson<{ anos: Opt[] }>(`${base}&marca=${marca}&modelo=${modelo}`)
      .then((d) => setAnos(d.anos))
      .catch((e: Error) => setErro(e.message))
      .finally(() => setLoading(null));
  }, [base, marca, modelo]);

  useEffect(() => {
    setResultado(null);
    if (!ano) return;
    setLoading("preco");
    setErro(null);
    getJson<Resultado>(`${base}&marca=${marca}&modelo=${modelo}&ano=${ano}`)
      .then(setResultado)
      .catch((e: Error) => setErro(e.message))
      .finally(() => setLoading(null));
  }, [base, marca, modelo, ano]);

  const modelosFiltrados = filtro.trim()
    ? modelos.filter((m) => m.name.toLowerCase().includes(filtro.trim().toLowerCase()))
    : modelos;
  const max = resultado ? Math.max(...resultado.historico.map((h) => h.valueBrl), resultado.atual.valueBrl) : 0;
  const sel = "w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2.5 text-sm text-[#0D1117] disabled:bg-[#F6F7F8]";

  return (
    <div className="space-y-5 rounded-xl border border-[#E2E6EA] bg-white p-6">
      <div>
        <h2 className="font-display text-xl font-bold text-[#0D1117]">{title}</h2>
        <p className="mt-1 text-sm text-[#4B5563]">
          Preço do mês e histórico de 12 meses direto da tabela FIPE oficial. Escolha o tipo, a marca, o modelo e o ano.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <select className={sel} value={tipo} onChange={(e) => setTipo(e.target.value as Tipo)} aria-label="Tipo">
          <option value="carros">Carros e utilitários</option>
          <option value="motos">Motos</option>
          <option value="caminhoes">Caminhões e micro-ônibus</option>
        </select>
        <select className={sel} value={marca} onChange={(e) => setMarca(e.target.value)} disabled={!marcas.length} aria-label="Marca">
          <option value="">{loading === "marcas" ? "Carregando marcas…" : "Marca"}</option>
          {marcas.map((m) => (
            <option key={m.code} value={m.code}>
              {m.name}
            </option>
          ))}
        </select>
        <div className="space-y-2">
          {(modelos.length > 30 || Boolean(filtro)) && (
            <input
              className={sel}
              placeholder="Filtrar modelo (ex.: onix 1.0)"
              value={filtro}
              onChange={(e) => setFiltro(e.target.value)}
            />
          )}
          <select className={sel} value={modelo} onChange={(e) => setModelo(e.target.value)} disabled={!modelos.length} aria-label="Modelo">
            <option value="">{loading === "modelos" ? "Carregando modelos…" : "Modelo / versão"}</option>
            {modelosFiltrados.map((m) => (
              <option key={m.code} value={m.code}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
        <select className={sel} value={ano} onChange={(e) => setAno(e.target.value)} disabled={!anos.length} aria-label="Ano">
          <option value="">{loading === "anos" ? "Carregando anos…" : "Ano / combustível"}</option>
          {[...anos]
            .sort((a, b) => Number(anoInicial && b.name.startsWith(String(anoInicial))) - Number(anoInicial && a.name.startsWith(String(anoInicial))))
            .map((a) => (
              <option key={a.code} value={a.code}>
                {a.name}
              </option>
            ))}
        </select>
      </div>

      {loading === "preco" && (
        <p className="inline-flex items-center gap-2 text-sm text-[#4B5563]">
          <SpinnerGap size={16} className="animate-spin" /> Consultando a tabela FIPE oficial (12 meses)…
        </p>
      )}
      {erro && <p className="rounded-lg bg-[#FEF2F2] px-3 py-2 text-sm font-medium text-[#991B1B]">{erro}</p>}

      {resultado && (
        <div className="space-y-4 border-t border-[#F3F4F6] pt-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase text-[#6B7280]">
                {resultado.atual.brand} · {resultado.atual.model} ·{" "}
                {resultado.atual.yearModel === 32000 ? "Zero km" : resultado.atual.yearModel} · {resultado.atual.fuel}
              </p>
              <p className="mt-1 font-display text-4xl font-extrabold text-[#0D1117]">{brl(resultado.atual.valueBrl)}</p>
              <p className="mt-1 text-xs text-[#4B5563]">
                Tabela de {resultado.atual.referenceMonth} · Código FIPE {resultado.atual.fipeCode}
                {resultado.atual.authCode ? ` · Autenticação ${resultado.atual.authCode}` : ""}
              </p>
            </div>
            {typeof resultado.variacao12mPct === "number" && (
              <span
                className={`rounded-lg px-3 py-1.5 text-sm font-bold ${
                  resultado.variacao12mPct < 0 ? "bg-[#FEF2F2] text-[#991B1B]" : "bg-[#ECFDF5] text-[#065F46]"
                }`}
              >
                {resultado.variacao12mPct > 0 ? "+" : ""}
                {resultado.variacao12mPct}% em {resultado.historico.length} meses
              </span>
            )}
          </div>

          {resultado.historico.length > 1 && (
            <div>
              <p className="mb-2 text-xs font-semibold text-[#374151]">Histórico oficial mês a mês</p>
              <div className="flex h-36 items-end gap-1.5">
                {resultado.historico.map((h) => (
                  <div key={h.month} className="group flex flex-1 flex-col items-center gap-1">
                    <span className="hidden text-[10px] font-semibold text-[#0D1117] group-hover:block">
                      {brl(h.valueBrl)}
                    </span>
                    <div
                      className="w-full rounded-t bg-[#059669]/80 group-hover:bg-[#059669]"
                      style={{ height: `${Math.max(8, (h.valueBrl / max) * 110)}px` }}
                      title={`${h.month}: ${brl(h.valueBrl)}`}
                    />
                    <span className="text-[9px] text-[#6B7280]">{h.month.slice(0, 3)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="inline-flex items-center gap-1.5 text-xs text-[#065F46]">
            <SealCheck size={15} weight="fill" /> Fonte: {resultado.fonte}
            {resultado.atual.source === "PARALLELUM_FIPE" ? " (via espelho Parallelum)" : ""}
          </p>
        </div>
      )}
    </div>
  );
}
