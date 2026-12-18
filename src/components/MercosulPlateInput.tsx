"use client";

import { useRef, useState } from "react";
import { Camera, MagnifyingGlass, SpinnerGap } from "@phosphor-icons/react";
import { isValidPlate, normalizePlate } from "@/lib/plate";

interface MercosulPlateInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (plate: string) => void;
  loading?: boolean;
  submitLabel?: string;
}

const DEMO_PLATES = [
  { plate: "BRA2E19", label: "Corolla Limpo", tone: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]" },
  { plate: "LEI4F88", label: "Renegade Leilão", tone: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]" },
  { plate: "SIN9X01", label: "Onix Sinistro+Renajud", tone: "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]" },
];

export function MercosulPlateInput({
  value,
  onChange,
  onSubmit,
  loading = false,
  submitLabel = "Puxar Raio-X Grátis",
}: MercosulPlateInputProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrNote, setOcrNote] = useState<string | null>(null);

  const clean = normalizePlate(value);
  const valid = isValidPlate(clean);

  async function handleOcrFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrLoading(true);
    setOcrNote(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Erro ao ler imagem"));
        reader.readAsDataURL(file);
      });
      const res = await fetch("/api/vehicle/ocr-plate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64, mimeType: file.type || "image/jpeg" }),
      });
      const data = (await res.json()) as { plate?: string | null; note?: string };
      if (data.plate) {
        onChange(data.plate);
        setOcrNote(`Placa lida pela câmera: ${data.plate}`);
      } else {
        setOcrNote(data.note || "Não foi possível ler a placa. Digite os 7 caracteres.");
      }
    } catch {
      setOcrNote("Erro ao processar foto da placa.");
    } finally {
      setOcrLoading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="space-y-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (valid && !loading) onSubmit(clean);
        }}
        className="flex flex-col gap-3 sm:flex-row sm:items-stretch"
      >
        {/* Placa Mercosul Interativa Real */}
        <div className="relative flex-1 overflow-hidden rounded-xl border-2 border-[#0D1117] bg-white shadow-[0_6px_0_0_#0D1117]">
          <div className="flex items-center justify-between bg-[#003399] px-3 py-1 text-[10px] font-bold tracking-[0.2em] text-white">
            <span>MERCOSUL</span>
            <span>BRASIL</span>
            <span className="rounded bg-white/20 px-1.5 py-0.5 text-[9px] tracking-normal">BR</span>
          </div>
          <div className="flex items-center px-3 py-2.5">
            <label htmlFor="plate-input" className="sr-only">
              Digite a placa do veículo
            </label>
            <input
              id="plate-input"
              type="text"
              inputMode="text"
              autoComplete="off"
              maxLength={8}
              value={clean}
              onChange={(e) => onChange(normalizePlate(e.target.value))}
              placeholder="BRA2E19"
              className="font-plate w-full bg-transparent text-center text-3xl font-extrabold uppercase text-[#0D1117] placeholder:text-[#CBD5E1] focus:outline-none sm:text-4xl"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={ocrLoading}
              title="Ler placa pela câmera do celular"
              data-track="OCR Foto da Placa"
              className="ml-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#E2E6EA] bg-[#F6F7F8] text-[#0D1117] transition hover:border-[#059669] hover:text-[#059669]"
            >
              {ocrLoading ? (
                <SpinnerGap size={20} className="animate-spin" />
              ) : (
                <Camera size={20} weight="bold" />
              )}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleOcrFile}
              className="hidden"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={!valid || loading}
          data-track="Consultar Placa Submit"
          className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#059669] px-6 py-4 text-base font-bold text-white shadow-[0_6px_0_0_#047857] transition hover:bg-[#047857] active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <SpinnerGap size={20} className="animate-spin" />
          ) : (
            <MagnifyingGlass size={20} weight="bold" />
          )}
          {loading ? "Puxando..." : submitLabel}
        </button>
      </form>

      {ocrNote && (
        <p className="rounded-lg border border-[#E2E6EA] bg-white px-3 py-2 text-xs font-medium text-[#374151]">
          {ocrNote}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-medium text-[#4B5563]">Teste 1 clique (placas em cache):</span>
        {DEMO_PLATES.map((demo) => (
          <button
            key={demo.plate}
            type="button"
            onClick={() => {
              onChange(demo.plate);
              onSubmit(demo.plate);
            }}
            data-track={`Placa Exemplo ${demo.plate}`}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-semibold transition hover:opacity-85 ${demo.tone}`}
          >
            <span className="font-mono">{demo.plate}</span>
            <span className="font-normal opacity-80">· {demo.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
