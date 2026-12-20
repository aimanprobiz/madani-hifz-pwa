import type { MadaniDataset } from "../types/quran";
import { createSeedMadaniDataset } from "./seedSample";

export async function loadMadani1440Dataset(_allowNetworkFetch = false): Promise<{
  dataset: MadaniDataset;
  source: "bundled-madani-1440" | "alquran-uthmani-api";
}> {
  return {
    dataset: createSeedMadaniDataset(),
    source: "bundled-madani-1440",
  };
}