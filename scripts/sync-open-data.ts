import { syncOpenAutomotiveData } from "../src/lib/providers/open-data";
import { fetchFipeBrands } from "../src/lib/providers/fipe";

async function main() {
  console.log("Sincronizando dados abertos automotivos (FIPE + INMETRO PBEV + SENATRAN Recall)...");
  const brands = await fetchFipeBrands("carros");
  console.log(`FIPE marcas ativas: ${brands.length}`);
  const openData = await syncOpenAutomotiveData();
  for (const item of openData) {
    console.log(`[${item.dataset}] ${item.status} — ${item.message}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
