"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Bank,
  CalendarCheck,
  CheckCircle,
  Copy,
  CurrencyCircleDollar,
  LinkSimple,
  ShareNetwork,
  Sparkle,
  SpinnerGap,
  UsersThree,
} from "@phosphor-icons/react";
import { BRAZIL_BANKS } from "@/lib/affiliates";
import { trackEvent } from "@/lib/client-analytics";

interface AffiliatePortalData {
  affiliate: {
    id: string;
    code: string;
    name: string;
    email: string;
    whatsapp?: string | null;
    pixHolderName: string;
    bankName: string;
    pixKey: string;
    pixKeyType: string;
    commissionPct: number;
    buyerDiscountPct: number;
    payoutMode: "PIX_SCHEDULED" | "STRIPE_CONNECT";
    stripeConnectAccountId?: string | null;
    stripeConnectOnboarded: boolean;
    clicksCount: number;
    salesCount: number;
    totalRevenueGeneratedBrl: number;
    totalEarnedBrl: number;
    totalPaidOutBrl: number;
    pendingBrl: number;
    status: string;
  };
  payoutDisplayDays: { pix: number; card: number };
  commissions: Array<{
    id: string;
    orderId: string;
    productName: string;
    saleAmountBrl: number;
    commissionPct: number;
    commissionBrl: number;
    paymentMethod: "pix" | "card";
    payoutMode: "PIX_SCHEDULED" | "STRIPE_CONNECT";
    expectedDepositAt: string;
    status: "SCHEDULED" | "PAID_EARLY" | "PAID" | "REFUNDED";
    paidAt?: string | null;
    createdAt: string;
  }>;
}

const STORAGE_AFF_CODE = "placalivre_my_affiliate_code";

function AfiliadosInner() {
  const params = useSearchParams();
  const [portal, setPortal] = useState<AffiliatePortalData | null>(null);
  const [mode, setMode] = useState<"register" | "login">("register");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  // Formulário de cadastro completo com Dados Bancários & Pix
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [code, setCode] = useState("");
  const [pixHolderName, setPixHolderName] = useState("");
  const [bankName, setBankName] = useState<string>(BRAZIL_BANKS[0]);
  const [pixKeyType, setPixKeyType] = useState<"CPF" | "CNPJ" | "EMAIL" | "PHONE" | "RANDOM">("CPF");
  const [pixKey, setPixKey] = useState("");
  const [lookupInput, setLookupInput] = useState("");

  // Calculadora de ganhos
  const [calcMonthlySales, setCalcMonthlySales] = useState(30);
  const [calcDealers, setCalcDealers] = useState(3);

  const loadPortal = useCallback(async (query: { code?: string; email?: string }) => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ portal: "1" });
      if (query.code) qs.set("code", query.code);
      if (query.email) qs.set("email", query.email);
      const res = await fetch(`/api/affiliates/lookup?${qs.toString()}`);
      const json = (await res.json()) as AffiliatePortalData & { error?: string };
      if (!res.ok || !json.affiliate) {
        setError(json.error || "Conta de afiliado não encontrada.");
        return;
      }
      setPortal(json);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(STORAGE_AFF_CODE, json.affiliate.code);
      }
    } catch {
      setError("Erro ao carregar seu painel de afiliado.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const codeParam = params.get("code");
    const connectParam = params.get("connect");
    if (connectParam === "success") {
      setMessage("Stripe Connect vinculada! Suas próximas vendas terão split automático.");
    }
    const saved = typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_AFF_CODE) : null;
    const target = codeParam || saved;
    if (target) {
      void loadPortal({ code: target });
    }
  }, [params, loadPortal]);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/affiliates/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          whatsapp,
          code,
          pixHolderName: pixHolderName.trim() || name.trim(),
          bankName,
          pixKeyType,
          pixKey,
        }),
      });
      const json = (await res.json()) as { affiliate?: { code: string }; error?: string };
      if (!res.ok || !json.affiliate) {
        setError(json.error || "Não foi possível criar seu cadastro.");
        setLoading(false);
        return;
      }
      trackEvent({
        eventType: "TOOL_USE",
        label: `Cadastrou Afiliado ${json.affiliate.code}`,
        path: "/afiliados",
      });
      setMessage("Conta de afiliado ativada na hora! Copie seu link e comece a indicar.");
      await loadPortal({ code: json.affiliate.code });
    } catch {
      setError("Erro de conexão ao cadastrar afiliado.");
      setLoading(false);
    }
  }

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    const val = lookupInput.trim();
    if (!val) return;
    if (val.includes("@")) {
      await loadPortal({ email: val });
    } else {
      await loadPortal({ code: val });
    }
  }

  function copyValue(key: string, text: string) {
    void navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  }

  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://placalivre.nexaclouds.online";
  const shareUrl = portal ? `${origin}/?ref=${portal.affiliate.code}` : "";
  const whatsappText = portal
    ? `Antes de comprar carro usado, puxa a placa grátis no PlacaLivre e usa meu cupom *${portal.affiliate.code}* pra ganhar *${portal.affiliate.buyerDiscountPct}% OFF* no dossiê completo de Leilão, Sinistro e RENAJUD: ${shareUrl}`
    : "";

  const estMonthlyIncome = Number(
    (calcMonthlySales * 54.9 * 0.9 * 0.2 + calcDealers * 289 * 0.9 * 0.2).toFixed(0)
  );

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:px-6">
      {/* HERO */}
      <section className="rounded-2xl border border-[#E2E6EA] bg-[#0D1117] p-6 text-white sm:p-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669]/20 px-3 py-1 font-mono text-xs font-bold uppercase text-[#34D399]">
              <CurrencyCircleDollar size={15} weight="fill" />
              PROGRAMA DE AFILIADOS & INDIQUE E GANHE
            </span>
            <h1 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">
              Ganhe <span className="text-[#34D399]">20% recorrente</span> no seu Pix ou direto pela Stripe em cada consulta indicada
            </h1>
            <p className="text-sm leading-relaxed text-[#D1D5DB]">
              Ideal para canais de carros, mecânicos, despachantes, corretores de seguro, consultores pré-compra e qualquer pessoa que indica o PlacaLivre. Quem usa seu link ganha <strong>10% OFF automático</strong> — e você acompanha cada venda e a data de depósito em tempo real.
            </p>
            <div className="flex flex-wrap gap-3 pt-1 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 font-semibold">
                <CheckCircle size={15} weight="fill" className="text-[#34D399]" />
                Cookie de 30 dias + Cupom próprio
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 font-semibold">
                <CheckCircle size={15} weight="fill" className="text-[#34D399]" />
                Comissão recorrente em assinaturas
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 font-semibold">
                <CheckCircle size={15} weight="fill" className="text-[#34D399]" />
                Repasse automático Pix ou Stripe Connect
              </span>
            </div>
          </div>

          {/* Calculadora Interativa de Ganhos */}
          <div className="rounded-xl border border-white/15 bg-white/5 p-5 lg:col-span-5">
            <div className="text-xs font-bold uppercase text-[#34D399]">
              Simule quanto você ganha por mês
            </div>
            <div className="mt-4 space-y-4">
              <div>
                <div className="flex justify-between text-xs">
                  <span>Consultas/Assinaturas PF indicadas por mês</span>
                  <strong className="font-mono text-sm text-[#34D399]">{calcMonthlySales}</strong>
                </div>
                <input
                  type="range"
                  min={5}
                  max={200}
                  step={5}
                  value={calcMonthlySales}
                  onChange={(e) => setCalcMonthlySales(Number(e.target.value))}
                  className="mt-1.5 w-full accent-[#059669]"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs">
                  <span>Lojas de Seminovos (Lojista Pro) ativas</span>
                  <strong className="font-mono text-sm text-[#34D399]">{calcDealers}</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={30}
                  step={1}
                  value={calcDealers}
                  onChange={(e) => setCalcDealers(Number(e.target.value))}
                  className="mt-1.5 w-full accent-[#059669]"
                />
              </div>
              <div className="rounded-lg border border-[#059669]/50 bg-[#059669]/15 p-3.5 text-center">
                <div className="text-[11px] uppercase text-[#A7F3D0]">Comissão estimada na sua conta</div>
                <div className="mt-1 font-mono text-3xl font-extrabold text-white">
                  R$ {estMonthlyIncome.toLocaleString("pt-BR")}/mês
                </div>
                <div className="mt-0.5 text-[11px] text-[#D1FAE5]">
                  ≈ R$ {(estMonthlyIncome * 12).toLocaleString("pt-BR")}/ano recorrentes
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {message && (
        <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-sm font-semibold text-[#065F46]">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-semibold text-[#991B1B]">
          {error}
        </div>
      )}

      {/* PAINEL DO AFILIADO LOGADO */}
      {portal ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E6EA] bg-white p-5">
            <div>
              <span className="rounded bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-xs font-bold text-[#047857]">
                PARCEIRO ATIVO · {portal.affiliate.commissionPct}% DE COMISSÃO · {portal.affiliate.buyerDiscountPct}% OFF P/ SEUS CLIENTES
              </span>
              <h2 className="mt-2 font-display text-2xl font-extrabold text-[#0D1117]">
                Olá, {portal.affiliate.name} ({portal.affiliate.code})
              </h2>
              <p className="text-xs text-[#6B7280]">
                Titular: <strong className="text-[#0D1117]">{portal.affiliate.pixHolderName}</strong> · Banco:{" "}
                <strong className="text-[#0D1117]">{portal.affiliate.bankName}</strong> · Pix ({portal.affiliate.pixKeyType}):{" "}
                <strong className="font-mono text-[#0D1117]">{portal.affiliate.pixKey}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setPortal(null);
                if (typeof window !== "undefined") window.localStorage.removeItem(STORAGE_AFF_CODE);
              }}
              className="rounded-lg border border-[#D1D5DB] px-3 py-1.5 text-xs font-semibold text-[#4B5563] hover:border-[#0D1117] hover:text-[#0D1117]"
            >
              Trocar conta
            </button>
          </div>

          {/* KPIs */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-xl border border-[#E2E6EA] bg-white p-4">
              <div className="text-xs text-[#6B7280]">Cliques no seu link</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-[#0D1117]">
                {portal.affiliate.clicksCount}
              </div>
            </div>
            <div className="rounded-xl border border-[#E2E6EA] bg-white p-4">
              <div className="text-xs text-[#6B7280]">Vendas confirmadas</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-[#0D1117]">
                {portal.affiliate.salesCount}
              </div>
            </div>
            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4">
              <div className="text-xs text-[#92400E]">A cair na sua conta</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-[#B45309]">
                R$ {portal.affiliate.pendingBrl.toFixed(2).replace(".", ",")}
              </div>
            </div>
            <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4">
              <div className="text-xs text-[#065F46]">Total já depositado</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-[#059669]">
                R$ {portal.affiliate.totalPaidOutBrl.toFixed(2).replace(".", ",")}
              </div>
            </div>
          </div>

          {/* Link + Cupom + Stripe Connect */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-4 rounded-xl border border-[#E2E6EA] bg-white p-5 lg:col-span-7">
              <div className="flex items-center gap-2 font-display text-base font-bold text-[#0D1117]">
                <LinkSimple size={18} weight="bold" className="text-[#059669]" />
                Seu Link de Divulgação & Cupom de {portal.affiliate.buyerDiscountPct}% OFF
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  readOnly
                  value={shareUrl}
                  className="font-mono flex-1 rounded-lg border border-[#D1D5DB] bg-[#F6F7F8] px-3 py-2 text-xs font-bold text-[#0D1117]"
                />
                <button
                  type="button"
                  onClick={() => copyValue("link", shareUrl)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#059669] px-4 py-2 text-xs font-bold text-white hover:bg-[#047857]"
                >
                  <Copy size={15} weight="bold" />
                  {copied === "link" ? "Copiado!" : "Copiar Link"}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => copyValue("cupom", portal.affiliate.code)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#0D1117] px-3.5 py-2 text-xs font-bold text-[#0D1117] hover:bg-[#0D1117] hover:text-white"
                >
                  <Copy size={14} weight="bold" />
                  {copied === "cupom" ? "Cupom copiado!" : `Copiar Cupom: ${portal.affiliate.code}`}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D1117] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1F2937]"
                >
                  <ShareNetwork size={14} weight="bold" />
                  Enviar no WhatsApp
                </a>
              </div>
            </div>

            <div className="flex flex-col justify-between space-y-3 rounded-xl border border-[#E2E6EA] bg-white p-5 lg:col-span-5">
              <div>
                <div className="flex items-center gap-2 font-display text-base font-bold text-[#0D1117]">
                  <Bank size={18} weight="bold" className="text-[#059669]" />
                  Dados Bancários Pix Cadastrados
                </div>
                <dl className="mt-3 space-y-1.5 rounded-lg bg-[#F6F7F8] p-3 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#6B7280]">Titular da conta:</dt>
                    <dd className="font-bold text-[#0D1117]">{portal.affiliate.pixHolderName}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#6B7280]">Banco:</dt>
                    <dd className="font-bold text-[#0D1117]">{portal.affiliate.bankName}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#6B7280]">Chave Pix ({portal.affiliate.pixKeyType}):</dt>
                    <dd className="font-mono font-bold text-[#059669]">{portal.affiliate.pixKey}</dd>
                  </div>
                </dl>
                <p className="mt-2.5 text-xs leading-relaxed text-[#4B5563]">
                  Cada venda indicada tem previsão de depósito direto na sua conta Pix em até{" "}
                  <strong>{portal.payoutDisplayDays.pix} dias</strong> após a confirmação — e frequentemente cai antes do prazo!
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#ECFDF5] px-3 py-2 text-xs font-bold text-[#047857]">
                <CheckCircle size={16} weight="fill" />
                Conta Pix Verificada e Pronta para Receber
              </span>
            </div>
          </div>

          {/* Extrato de Comissões & Previsão de Depósito */}
          <div className="rounded-xl border border-[#E2E6EA] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarCheck size={19} weight="bold" className="text-[#059669]" />
                <h3 className="font-display text-lg font-bold text-[#0D1117]">
                  Suas Vendas e Previsão de Depósito
                </h3>
              </div>
              <span className="text-xs text-[#6B7280]">
                Pagamentos frequentemente caem antes da data prevista!
              </span>
            </div>

            {portal.commissions.length === 0 ? (
              <div className="mt-4 rounded-lg bg-[#F6F7F8] p-6 text-center text-sm text-[#6B7280]">
                Nenhuma venda registrada ainda com seu link <strong>{portal.affiliate.code}</strong>. Compartilhe seu link ou cupom no WhatsApp, YouTube ou Instagram para ver suas comissões aparecerem aqui ao vivo!
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E6EA] text-[#6B7280]">
                    <tr>
                      <th className="py-2 pr-3">Data Venda</th>
                      <th className="py-2 pr-3">Produto</th>
                      <th className="py-2 pr-3">Valor Venda</th>
                      <th className="py-2 pr-3">Sua Comissão</th>
                      <th className="py-2 pr-3">Previsão de Depósito</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F4F6]">
                    {portal.commissions.map((c) => (
                      <tr key={c.id}>
                        <td className="py-2.5 pr-3 font-mono">
                          {new Date(c.createdAt).toLocaleDateString("pt-BR")}
                        </td>
                        <td className="py-2.5 pr-3 font-semibold text-[#0D1117]">{c.productName}</td>
                        <td className="py-2.5 pr-3 font-mono">
                          R$ {c.saleAmountBrl.toFixed(2).replace(".", ",")}
                        </td>
                        <td className="py-2.5 pr-3 font-mono font-bold text-[#059669]">
                          R$ {c.commissionBrl.toFixed(2).replace(".", ",")} ({c.commissionPct}%)
                        </td>
                        <td className="py-2.5 pr-3 font-mono font-semibold text-[#0D1117]">
                          {new Date(c.expectedDepositAt).toLocaleDateString("pt-BR")}
                        </td>
                        <td className="py-2.5">
                          {c.status === "PAID_EARLY" ? (
                            <span className="inline-flex items-center gap-1 rounded bg-[#ECFDF5] px-2 py-0.5 font-bold text-[#047857]">
                              <Sparkle size={12} weight="fill" />
                              Depositado antes do prazo!
                            </span>
                          ) : c.status === "PAID" ? (
                            <span className="rounded bg-[#ECFDF5] px-2 py-0.5 font-bold text-[#047857]">
                              Depositado
                            </span>
                          ) : (
                            <span className="rounded bg-[#FFFBEB] px-2 py-0.5 font-bold text-[#B45309]">
                              Agendado ({c.payoutMode === "STRIPE_CONNECT" ? "Split Stripe" : "Pix"})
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
        </div>
      ) : (
        /* FORMULÁRIO DE CADASTRO EM 30s OU LOGIN */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-[#E2E6EA] bg-white p-6 lg:col-span-7">
            <div className="flex gap-2 border-b border-[#E2E6EA] pb-4">
              <button
                type="button"
                onClick={() => setMode("register")}
                className={`rounded-lg px-4 py-2 text-xs font-bold ${
                  mode === "register"
                    ? "bg-[#059669] text-white"
                    : "bg-[#F6F7F8] text-[#4B5563] hover:text-[#0D1117]"
                }`}
              >
                Criar minha conta de Afiliado (Grátis)
              </button>
              <button
                type="button"
                onClick={() => setMode("login")}
                className={`rounded-lg px-4 py-2 text-xs font-bold ${
                  mode === "login"
                    ? "bg-[#0D1117] text-white"
                    : "bg-[#F6F7F8] text-[#4B5563] hover:text-[#0D1117]"
                }`}
              >
                Já sou afiliado (Ver extrato)
              </button>
            </div>

            {mode === "register" ? (
              <form onSubmit={handleRegister} className="mt-5 space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#374151]">
                      Seu Nome ou Canal *
                    </label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex.: Oficina do Marcos"
                      className="w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#374151]">
                      Seu E-mail *
                    </label>
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@exemplo.com"
                      className="w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#374151]">
                      Código do seu Link / Cupom *
                    </label>
                    <input
                      required
                      value={code}
                      onChange={(e) =>
                        setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20))
                      }
                      placeholder="EX: MARCOS10"
                      className="font-mono w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm font-bold uppercase"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#374151]">
                      WhatsApp (para alertas de venda)
                    </label>
                    <input
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="(11) 99999-9999"
                      className="w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#374151]">
                      Nome Completo do Titular da Conta Pix *
                    </label>
                    <input
                      required
                      value={pixHolderName}
                      onChange={(e) => setPixHolderName(e.target.value)}
                      placeholder="Nome completo igual aparece no banco"
                      className="w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#374151]">
                      Seu Banco (onde cai o Pix) *
                    </label>
                    <select
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm font-semibold"
                    >
                      {BRAZIL_BANKS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#374151]">
                      Tipo de Chave Pix *
                    </label>
                    <select
                      value={pixKeyType}
                      onChange={(e) =>
                        setPixKeyType(
                          e.target.value as "CPF" | "CNPJ" | "EMAIL" | "PHONE" | "RANDOM"
                        )
                      }
                      className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-sm font-semibold"
                    >
                      <option value="CPF">CPF</option>
                      <option value="CNPJ">CNPJ</option>
                      <option value="EMAIL">E-mail</option>
                      <option value="PHONE">Celular</option>
                      <option value="RANDOM">Chave Aleatória</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-bold text-[#374151]">
                      Sua Chave Pix para Receber Comissões *
                    </label>
                    <input
                      required
                      value={pixKey}
                      onChange={(e) => setPixKey(e.target.value)}
                      placeholder="Digite sua chave Pix"
                      className="font-mono w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#059669] px-5 py-3 text-sm font-extrabold text-white transition hover:bg-[#047857] disabled:opacity-60"
                >
                  {loading ? (
                    <SpinnerGap size={18} className="animate-spin" />
                  ) : (
                    <ArrowRight size={18} weight="bold" />
                  )}
                  Gerar Meu Link e Cupom de 20% Agora
                </button>
              </form>
            ) : (
              <form onSubmit={handleLookup} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#374151]">
                    Seu E-mail ou Código de Afiliado
                  </label>
                  <input
                    required
                    value={lookupInput}
                    onChange={(e) => setLookupInput(e.target.value)}
                    placeholder="Ex.: MARCOS10 ou voce@exemplo.com"
                    className="w-full rounded-lg border border-[#D1D5DB] px-3 py-2.5 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0D1117] px-5 py-3 text-sm font-bold text-white hover:bg-[#1F2937]"
                >
                  {loading ? <SpinnerGap size={18} className="animate-spin" /> : "Abrir Meu Painel"}
                </button>
              </form>
            )}
          </div>

          <div className="space-y-4 rounded-2xl border border-[#E2E6EA] bg-white p-6 lg:col-span-5">
            <div className="flex items-center gap-2 font-display text-lg font-bold text-[#0D1117]">
              <UsersThree size={20} weight="bold" className="text-[#059669]" />
              Como funciona o pagamento automático
            </div>
            <ol className="space-y-3 text-xs leading-relaxed text-[#4B5563]">
              <li className="rounded-lg bg-[#F6F7F8] p-3">
                <strong className="block text-[#0D1117]">1. Você escolhe seu código e coloca seu Pix</strong>
                Na hora você já recebe seu link rastreado (30 dias) e cupom que dá <strong>10% OFF</strong> para quem comprar por você.
              </li>
              <li className="rounded-lg bg-[#F6F7F8] p-3">
                <strong className="block text-[#0D1117]">2. A Stripe registra cada venda e renovação</strong>
                Tanto consultas avulsas (R$ 54,90), Combos (até R$ 139,90) quanto assinaturas mensais (Clube Caçador e Lojista Pro R$ 289/mês) contam comissão recorrente de <strong>20%</strong>.
              </li>
              <li className="rounded-lg bg-[#F6F7F8] p-3">
                <strong className="block text-[#0D1117]">3. Depósito garantido após compensação</strong>
                Você acompanha no painel a data prevista de depósito de cada venda — via Pix ou split automático Stripe Connect.
              </li>
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AfiliadosPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-[#6B7280]">Carregando portal de afiliados...</div>}>
      <AfiliadosInner />
    </Suspense>
  );
}
