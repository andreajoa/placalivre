"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BookOpenText,
  CarProfile,
  ChartLineUp,
  CurrencyCircleDollar,
  FileMagnifyingGlass,
  List,
  Scales,
  ShieldCheck,
  UserCircle,
  X,
} from "@phosphor-icons/react";

interface NavUser {
  id: string;
  name: string;
  role: string;
  planTier: string;
  completeCredits: number;
  essentialCredits: number;
}

const NAV_LINKS = [
  { href: "/consultar", label: "Consultar Placa", icon: CarProfile },
  { href: "/tradutor-laudo", label: "Tradutor", icon: FileMagnifyingGlass },
  { href: "/copiloto-vistoria", label: "Vistoria IA", icon: ShieldCheck },
  { href: "/comparar", label: "Comparar", icon: Scales },
  { href: "/guias", label: "Guias", icon: BookOpenText },
  { href: "/planos", label: "Planos", icon: ChartLineUp },
  { href: "/afiliados", label: "Afiliados 20%", icon: CurrencyCircleDollar },
];

export function Navbar() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState<NavUser | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d: { user?: NavUser | null }) => {
        if (active && d.user) setUser(d.user);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-[#E2E6EA] bg-white/95 backdrop-blur-sm no-print">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 shrink-0" data-track="Logo Home">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0D1117] text-white">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#059669]" />
              <span className="h-2 w-2 rounded-full bg-[#D97706]" />
              <span className="h-2 w-2 rounded-full bg-[#DC2626]" />
            </span>
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-[#0D1117]">
            Placa<span className="text-[#059669]">Livre</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#ECFDF5] text-[#047857]"
                    : "text-[#374151] hover:bg-[#F3F4F6] hover:text-[#0D1117]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          {user?.role === "ADMIN" && (
            <Link
              href="/dashboard"
              className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                pathname.startsWith("/dashboard")
                  ? "bg-[#0D1117] text-white"
                  : "bg-[#FEF3C7] text-[#92400E] hover:bg-[#FDE68A]"
              }`}
            >
              Dashboard
            </Link>
          )}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex shrink-0">
          <Link
            href="/minha-conta"
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm font-semibold text-[#0D1117] transition hover:border-[#0D1117]"
          >
            <UserCircle size={18} weight="bold" />
            {user ? `${user.name.split(" ")[0]} (${user.completeCredits + user.essentialCredits})` : "Entrar"}
          </Link>
          <Link
            href="/consultar"
            className="whitespace-nowrap rounded-lg bg-[#059669] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#047857] active:scale-[0.98]"
          >
            Consultar Grátis
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Abrir menu"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E6EA] text-[#0D1117] lg:hidden"
        >
          {menuOpen ? <X size={20} weight="bold" /> : <List size={20} weight="bold" />}
        </button>
      </div>

      {menuOpen && (
        <div className="border-b border-[#E2E6EA] bg-white px-4 py-4 shadow-lg lg:hidden">
          <div className="flex flex-col gap-1.5">
            {NAV_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-[#0D1117] hover:bg-[#F3F4F6]"
                >
                  <Icon size={18} weight="bold" className="text-[#059669]" />
                  {item.label}
                </Link>
              );
            })}
            {user?.role === "ADMIN" && <Link
              href="/dashboard"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-[#92400E] bg-[#FFFBEB]"
            >
              Dashboard Admin
            </Link>}
            <Link
              href="/minha-conta"
              onClick={() => setMenuOpen(false)}
              className="mt-2 flex items-center justify-center gap-2 rounded-lg border border-[#D1D5DB] px-4 py-2.5 text-sm font-semibold text-[#0D1117]"
            >
              <UserCircle size={18} weight="bold" />
              {user ? `Minha Conta (${user.name.split(" ")[0]})` : "Entrar / Criar Conta"}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
