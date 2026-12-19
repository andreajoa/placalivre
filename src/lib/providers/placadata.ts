import { isValidPlate } from "@/lib/plate";

function objeto(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function placaEstrita(input: unknown) {
  if (typeof input !== "string" || !/^[A-Za-z]{3}-?[0-9][0-9A-Za-z][0-9]{2}$/.test(input.trim())) return null;
  const plate = input.trim().toUpperCase().replace("-", "");
  return isValidPlate(plate) ? plate : null;
}

const tipos = ["Alienação fiduciária", "Leilão", "Roubo/furto", "Sinistro", "Restrição administrativa", "Gravame", "Furto", "Roubo"];
const estados = ["Ativa", "Ativo", "Inativa", "Inativo", "Baixada", "Baixado", "Registrado", "Registrada", "Pendente", "Regularizada"];

function rotulo(valor: unknown, opcoes: string[]) {
  if (typeof valor !== "string") return null;
  return opcoes.find(t => t.localeCompare(valor.trim(), "pt-BR", {sensitivity:"base"}) === 0) ?? null;
}

// Não devolve o objeto original do fornecedor nem deduz ausência de restrições de blocos ausentes.
export function indicadores(raw: unknown, plate: string) {
  if (!objeto(raw) || raw.error || raw.erro || raw.demo || raw.success === false ||
      placaEstrita(raw.placa) !== plate || !objeto(raw.restricoes)) return null;
  const { pendencias, itens } = raw.restricoes;
  if (typeof pendencias !== "number" || !Number.isSafeInteger(pendencias) || pendencias < 0 ||
      !Array.isArray(itens) || pendencias > itens.length || itens.length > 100) return null;
  const registros: {tipo: string; status: string}[] = [];
  for (const item of itens) {
    if (!objeto(item)) return null;
    const tipo = rotulo(item.tipo, tipos);
    const status = rotulo(item.status, estados);
    if (!tipo || !status) return null;
    registros.push({ tipo, status });
  }
  if (registros.filter(i => ["Ativa","Ativo","Pendente"].includes(i.status)).length > pendencias) return null;
  return { pendencias, registros };
}

export async function consultarRestricoes(plate: string) {
  const key = process.env.PLACADATA_API_KEY?.trim();
  if (!key || placaEstrita(plate) !== plate) return null;
  try {
    const resposta = await fetch("https://api.placadata.com/veiculo/" + plate, {
      headers: { "x-api-key": key, Accept: "application/json" },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    if (resposta.status !== 200) return null;
    return indicadores(await resposta.json(), plate);
  } catch {
    return null;
  }
}
