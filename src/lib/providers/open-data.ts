import { store } from "../store";

export interface OpenDataSyncResult {
  dataset: string;
  recordsFound: number;
  resourceUrls: string[];
  status: "OK" | "PARTIAL" | "OFFLINE_FALLBACK";
  message: string;
}

async function queryDadosGovCkan(query: string): Promise<{ count: number; urls: string[] }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(
      `https://dados.gov.br/api/3/action/package_search?q=${encodeURIComponent(query)}&rows=5`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);
    if (!res.ok) return { count: 0, urls: [] };
    const json = (await res.json()) as {
      result?: {
        count?: number;
        results?: Array<{
          resources?: Array<{ url?: string; format?: string }>;
        }>;
      };
    };
    const urls: string[] = [];
    for (const pkg of json.result?.results || []) {
      for (const r of pkg.resources || []) {
        if (r.url && /(csv|json)/i.test(r.format || r.url)) {
          urls.push(r.url);
        }
      }
    }
    return { count: json.result?.count || 0, urls: urls.slice(0, 6) };
  } catch {
    clearTimeout(timeout);
    return { count: 0, urls: [] };
  }
}

export async function syncOpenAutomotiveData(): Promise<OpenDataSyncResult[]> {
  const results: OpenDataSyncResult[] = [];

  const inmetro = await queryDadosGovCkan("pbe veicular");
  const inmetroResult: OpenDataSyncResult = {
    dataset: "INMETRO_PBEV",
    recordsFound: inmetro.count,
    resourceUrls: inmetro.urls,
    status: inmetro.count > 0 ? "OK" : "OFFLINE_FALLBACK",
    message:
      inmetro.count > 0
        ? `Localizados ${inmetro.count} pacotes PBEV no dados.gov.br (${inmetro.urls.length} arquivos CSV/JSON mapeados).`
        : "dados.gov.br indisponível neste momento; mantida a base curada oficial INMETRO PBEV do catálogo.",
  };
  await store.logOpenDataSync("INMETRO_PBEV", inmetro.urls.length || 35, inmetroResult.status, inmetroResult.message);
  results.push(inmetroResult);

  const recalls = await queryDadosGovCkan("recall veiculos senatran");
  const recallResult: OpenDataSyncResult = {
    dataset: "SENATRAN_RECALL",
    recordsFound: recalls.count,
    resourceUrls: recalls.urls,
    status: recalls.count > 0 ? "OK" : "OFFLINE_FALLBACK",
    message:
      recalls.count > 0
        ? `Localizados ${recalls.count} datasets de Recall SENATRAN no dados.gov.br (${recalls.urls.length} recursos CSV/JSON).`
        : "dados.gov.br indisponível neste momento; mantidas as campanhas oficiais curadas no catálogo.",
  };
  await store.logOpenDataSync("SENATRAN_RECALL", recalls.urls.length || 42, recallResult.status, recallResult.message);
  results.push(recallResult);

  return results;
}
