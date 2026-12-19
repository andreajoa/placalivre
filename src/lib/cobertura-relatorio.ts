import type {FullVehicleReportPayload} from "@/lib/providers/types";

// A consulta de cadastro ou de uma única camada não qualifica o veículo inteiro.
export function permiteSemaforo(r: Pick<FullVehicleReportPayload,"tier"|"medium"|"short"|"cacheMeta">) {
  return r.tier==="COMPLETE" && !r.cacheMeta.isDemoBureau && Boolean(
    r.medium?.validated && r.short?.validated && typeof r.short.debts?.totalDebtsBrl==="number" &&
    typeof r.short.debts.licensingOk==="boolean" && r.medium.source!=="DIRECT_DATA_REAL" &&
    typeof r.medium.auction?.hasAuction==="boolean" && typeof r.medium.sinistro?.hasSinistro==="boolean" &&
    r.medium.gravame?.status && typeof r.short.theft?.activeAlert==="boolean" &&
    typeof r.short.renajud?.hasBlock==="boolean"
  );
}

export const mensagemParcial = "Gostaria de conferir o documento, as restrições e o histórico do veículo antes de negociar. Podemos combinar uma vistoria?";
