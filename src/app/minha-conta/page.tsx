"use client";
import {DeliveryStatus} from "@/components/DeliveryStatus";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, CarProfile, CreditCard, Plus, SignOut, SpinnerGap } from "@phosphor-icons/react";

interface AccountPayload {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    planTier: string;
    subscriptionStatus: string;
    subscriptionEndsAt?: string | null;
    essentialCredits: number;
    completeCredits: number;
    extraDiscountPct: number;
    referralCode: string;
  } | null;
  reports?: Array<{
    id: string;
    plate: string;
    tier: string;
    score: number;
    signal: string;
    mostrarNota?: boolean;
    vehicleName: string;
    createdAt: string;
  }>;
  monitored?: Array<{
    id: string;
    plate: string;
    nickname?: string | null;
    uf: string;
    lastFipeBrl?: number | null;
  }>;
}

export default function MinhaContaPage() {
  const [data, setData] = useState<AccountPayload | null>(null);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Garagem
  const [newPlate, setNewPlate] = useState("");
  const [portalMsg, setPortalMsg] = useState<string | null>(null);

  async function loadAccount() {
    const res = await fetch("/api/auth/me");
    const json = (await res.json()) as AccountPayload;
    setData(json);
  }

  useEffect(() => {
    void loadAccount();
  }, []);

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "login" ? { email, password } : { name, email, password }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error || "Falha na autenticação.");
      } else {
        await loadAccount();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setData({ user: null });
  }

  async function handleAddGarage(e: React.FormEvent) {
    e.preventDefault();
    if (!newPlate.trim()) return;
    await fetch("/api/vehicle/community", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "MONITOR_PLATE", plate: newPlate.trim(), uf: "SP" }),
    });
    setNewPlate("");
    await loadAccount();
  }

  async function openStripePortal() {
    setPortalMsg(null);
    const res = await fetch("/api/checkout/portal", { method: "POST" });
    const json = (await res.json()) as { url?: string; error?: string };
    if (json.url) {
      window.location.href = json.url;
    } else {
      setPortalMsg(json.error || "Portal Stripe indisponível.");
    }
  }

  if (!data) {
    return <div className="p-12 text-center text-sm text-[#6B7280]">Carregando conta...</div>;
  }

  if (!data.user) {
    return (
      <div className="mx-auto max-w-md px-4 py-14">
        <div className="rounded-xl border border-[#E2E6EA] bg-white p-6">
          <h1 className="font-display text-2xl font-extrabold text-[#0D1117]">
            {mode === "login" ? "Entrar no PlacaLivre" : "Criar conta gratuita"}
          </h1>
          <p className="mt-1 text-xs text-[#4B5563]">
            Salve seus relatórios, créditos de assinatura e monitore placas na sua Garagem.
          </p>

          <form onSubmit={handleAuth} className="mt-5 space-y-3.5">
            {mode === "register" && (
              <div>
                <label className="mb-1 block text-xs font-bold text-[#374151]">Nome completo</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-[#D1D5DB] px-3 py-2.5 text-sm"
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-bold text-[#374151]">E-mail</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-[#D1D5DB] px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#374151]">Senha</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-[#D1D5DB] px-3 py-2.5 text-sm"
              />
            </div>

            {error && <p className="text-xs font-semibold text-[#DC2626]">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#059669] py-3 text-sm font-bold text-white hover:bg-[#047857]"
            >
              {submitting && <SpinnerGap size={16} className="animate-spin" />}
              {mode === "login" ? "Entrar" : "Criar Conta Grátis"}
            </button>
          </form>

          <button
            type="button"
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setError(null);
            }}
            className="mt-4 w-full text-center text-xs font-semibold text-[#059669] hover:underline"
          >
            {mode === "login" ? "Ainda não tem conta? Criar agora" : "Já tem conta? Entrar"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E6EA] bg-white p-6">
        <div>
          <span className="rounded bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-bold text-[#047857]">
            Plano: {data.user.planTier} ({data.user.subscriptionStatus})
          </span>
          <h1 className="mt-1.5 font-display text-2xl font-extrabold text-[#0D1117]">
            Olá, {data.user.name}
          </h1>
          <p className="text-xs text-[#6B7280]">{data.user.email} · Código de indicação: <strong className="font-mono text-[#0D1117]">{data.user.referralCode}</strong></p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/servicos" className="font-semibold text-emerald-800 underline">Serviços, créditos e API</Link>
          {data.user.role === "ADMIN" && (
            <Link
              href="/dashboard"
              className="rounded-lg bg-[#0D1117] px-4 py-2 text-xs font-bold text-white hover:bg-[#1F2937]"
            >
              Abrir Dashboard Admin
            </Link>
          )}
          <button
            type="button"
            onClick={openStripePortal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] px-3.5 py-2 text-xs font-bold text-[#0D1117] hover:border-[#0D1117]"
          >
            <CreditCard size={15} weight="bold" />
            Gerenciar Assinatura Stripe
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#FECACA] px-3.5 py-2 text-xs font-bold text-[#DC2626] hover:bg-[#FEF2F2]"
          >
            <SignOut size={15} weight="bold" /> Sair
          </button>
        </div>
      </div>

      {portalMsg && (
        <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-2.5 text-xs font-medium text-[#92400E]">
          {portalMsg}
        </div>
      )}

      <DeliveryStatus/>
      {/* Créditos & Garagem */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="rounded-xl border border-[#E2E6EA] bg-white p-5">
          <div className="text-xs font-semibold text-[#6B7280]">Créditos Dossiê Completo</div>
          <div className="mt-1 font-mono text-4xl font-extrabold text-[#059669]">
            {data.user.completeCredits}
          </div>
          <Link href="/planos" className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#059669] hover:underline">
            Adicionar créditos ou assinar <ArrowRight size={13} />
          </Link>
        </div>

        <div className="rounded-xl border border-[#E2E6EA] bg-white p-5">
          <div className="text-xs font-semibold text-[#6B7280]">Outros créditos por serviço</div>
          <div className="mt-1 font-mono text-4xl font-extrabold text-[#0D1117]">
            {data.user.essentialCredits}
          </div>
          <p className="mt-3 text-xs text-[#6B7280]">
            Desconto em extras: {data.user.extraDiscountPct}% OFF
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E6EA] bg-white p-5">
          <div className="text-xs font-semibold text-[#6B7280]">Garagem Monitorada (FIPE & Recall)</div>
          <form onSubmit={handleAddGarage} className="mt-2 flex gap-2">
            <input
              type="text"
              maxLength={7}
              value={newPlate}
              onChange={(e) => setNewPlate(e.target.value.toUpperCase())}
              placeholder="BRA2E19"
              className="font-mono w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-sm uppercase"
            />
            <button type="submit" className="rounded-lg bg-[#059669] px-3 text-white hover:bg-[#047857]">
              <Plus size={18} weight="bold" />
            </button>
          </form>
          <div className="mt-3 space-y-1.5">
            {(data.monitored || []).map((m) => (
              <div key={m.id} className="flex items-center justify-between text-xs">
                <span className="font-mono font-bold">{m.plate}</span>
                <span className="text-[#4B5563]">{m.nickname}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Relatórios Salvos */}
      <div className="rounded-xl border border-[#E2E6EA] bg-white p-6">
        <h2 className="font-display text-lg font-bold text-[#0D1117]">Seus Relatórios Salvos</h2>
        {!data.reports || data.reports.length === 0 ? (
          <p className="mt-3 text-sm text-[#6B7280]">
            Nenhuma consulta salva ainda.{" "}
            <Link href="/consultar" className="font-bold text-[#059669] hover:underline">
              Consultar primeira placa grátis
            </Link>
          </p>
        ) : (
          <div className="mt-4 divide-y divide-[#F3F4F6]">
            {data.reports.map((rep) => (
              <Link
                key={rep.id}
                href={`/relatorio/${rep.id}`}
                className="flex flex-wrap items-center justify-between gap-3 py-3 hover:bg-[#F9FAFB]"
              >
                <div className="flex items-center gap-3">
                  <CarProfile size={20} className="text-[#059669]" />
                  <div>
                    <div className="text-sm font-bold text-[#0D1117]">
                      <span className="font-mono">{rep.plate}</span> · {rep.vehicleName}
                    </div>
                    <div className="text-xs text-[#6B7280]">{rep.tier} · {new Date(rep.createdAt).toLocaleString("pt-BR")}</div>
                  </div>
                </div>
                <span
                  className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold text-white ${
                    !rep.mostrarNota ? "bg-slate-600" : rep.signal === "VERDE"
                      ? "bg-[#059669]"
                      : rep.signal === "AMARELO"
                        ? "bg-[#D97706]"
                        : "bg-[#DC2626]"
                  }`}
                >
                  {rep.mostrarNota ? rep.signal+" · "+rep.score+"/100" : "Sem avaliação global"}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
