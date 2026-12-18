import { getStateIpvaRule } from "@/data/brazil-ipva";

export interface TcoInput {
  fipeValueBrl: number;
  yearModel: number;
  uf: string;
  category?: string;
  fuelType?: "Flex" | "Gasolina" | "Diesel" | "Híbrido" | "Elétrico";
  monthlyKm?: number;
  cityKmL?: number;
  highwayKmL?: number;
  electricRangeKm?: number;
  fuelPriceBrl?: number;
  depreciation12mPct?: number;
  insuranceScore?: number;
  annualMaintenanceBrl?: number;
}

export interface TcoBreakdown {
  uf: string;
  ufName: string;
  ipvaRatePct: number;
  isIpvaExempt: boolean;
  ipvaExemptReason: string;
  ipvaAnnualBrl: number;
  ipvaMonthlyBrl: number;
  licensingMonthlyBrl: number;
  insuranceMonthlyBrl: number;
  fuelMonthlyBrl: number;
  maintenanceMonthlyBrl: number;
  depreciationMonthlyBrl: number;
  totalMonthlyCashBrl: number;
  totalMonthlyWithDepreciationBrl: number;
  costPerKmBrl: number;
  detranUrl: string;
  sefazIpvaUrl: string;
}

export function calculateMonthlyTco(input: TcoInput): TcoBreakdown {
  const currentYear = new Date().getFullYear();
  const stateRule = getStateIpvaRule(input.uf);
  const ageYears = Math.max(0, currentYear - input.yearModel);
  const isMoto = input.category === "Moto";
  const isEv = input.fuelType === "Elétrico";

  const baseRatePct = isEv
    ? stateRule.evRatePct
    : isMoto
      ? stateRule.motoRatePct
      : stateRule.carRatePct;

  const isIpvaExempt = ageYears >= stateRule.exemptionAgeYears || baseRatePct === 0;
  const ipvaAnnualBrl = isIpvaExempt ? 0 : Number(((input.fipeValueBrl * baseRatePct) / 100).toFixed(2));
  const ipvaMonthlyBrl = Number((ipvaAnnualBrl / 12).toFixed(2));
  const licensingMonthlyBrl = Number((170 / 12).toFixed(2));

  // Seguro estimado realista baseado no score de aceitação e valor FIPE
  const insuranceScore = input.insuranceScore ?? 85;
  const riskMultiplier = insuranceScore >= 88 ? 0.036 : insuranceScore >= 80 ? 0.048 : 0.068;
  const motoMultiplier = isMoto ? 1.45 : 1.0;
  const insuranceAnnual = Math.max(950, input.fipeValueBrl * riskMultiplier * motoMultiplier);
  const insuranceMonthlyBrl = Number((insuranceAnnual / 12).toFixed(2));

  const monthlyKm = input.monthlyKm ?? 1000;
  let fuelMonthlyBrl = 0;

  if (isEv) {
    // Média ~15 kWh/100km a R$ 0,85/kWh
    fuelMonthlyBrl = Number((((monthlyKm / 100) * 15) * 0.85).toFixed(2));
  } else {
    const avgKmL = Math.max(
      4,
      ((input.cityKmL ?? 11.5) * 0.7 + (input.highwayKmL ?? 14.0) * 0.3)
    );
    const defaultFuelPrice = input.fuelType === "Diesel" ? 6.15 : 6.29;
    const fuelPrice = input.fuelPriceBrl ?? defaultFuelPrice;
    fuelMonthlyBrl = Number(((monthlyKm / avgKmL) * fuelPrice).toFixed(2));
  }

  const maintenanceAnnual =
    input.annualMaintenanceBrl ??
    (isMoto
      ? 1100
      : isEv
        ? 1200
        : Math.max(1800, Math.min(8500, input.fipeValueBrl * 0.026)));
  const maintenanceMonthlyBrl = Number((maintenanceAnnual / 12).toFixed(2));

  const depPct = Math.abs(input.depreciation12mPct ?? 5.5);
  const depreciationMonthlyBrl = Number(((input.fipeValueBrl * (depPct / 100)) / 12).toFixed(2));

  const totalMonthlyCashBrl = Number(
    (ipvaMonthlyBrl + licensingMonthlyBrl + insuranceMonthlyBrl + fuelMonthlyBrl + maintenanceMonthlyBrl).toFixed(2)
  );
  const totalMonthlyWithDepreciationBrl = Number(
    (totalMonthlyCashBrl + depreciationMonthlyBrl).toFixed(2)
  );
  const costPerKmBrl = Number((totalMonthlyCashBrl / Math.max(1, monthlyKm)).toFixed(2));

  return {
    uf: stateRule.uf,
    ufName: stateRule.name,
    ipvaRatePct: baseRatePct,
    isIpvaExempt,
    ipvaExemptReason: isIpvaExempt
      ? baseRatePct === 0
        ? `Alíquota 0% em ${stateRule.uf} para este tipo de propulsão.`
        : `Veículo com ${ageYears} anos atinge a regra de isenção de ${stateRule.exemptionAgeYears} anos em ${stateRule.uf}.`
      : stateRule.exemptionNote,
    ipvaAnnualBrl,
    ipvaMonthlyBrl,
    licensingMonthlyBrl,
    insuranceMonthlyBrl,
    fuelMonthlyBrl,
    maintenanceMonthlyBrl,
    depreciationMonthlyBrl,
    totalMonthlyCashBrl,
    totalMonthlyWithDepreciationBrl,
    costPerKmBrl,
    detranUrl: stateRule.detranUrl,
    sefazIpvaUrl: stateRule.sefazIpvaUrl,
  };
}
