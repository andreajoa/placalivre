import { BRAZIL_MODEL_CATALOG } from "@/data/brazil-models";
import { store } from "@/lib/store";
import { HomeClient } from "@/components/HomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const settings = await store.getSettings();
  return (
    <HomeClient
      featuredModels={BRAZIL_MODEL_CATALOG}
      totalCatalogCount={BRAZIL_MODEL_CATALOG.length}
      plans={settings.plans}
    />
  );
}
