import {it,expect} from "vitest";
import {generateHumanVerdict} from "@/lib/ai/gemini";
import type {BasicVehicleData} from "@/lib/providers/types";

it("não atesta segurança, histórico ou restrições apenas com cadastro e FIPE",async()=>{
  const basic={brand:"VW",model:"Polo",yearModel:2024,fipeValueBrl:70000} as BasicVehicleData;
  const r=await generateHumanVerdict({basic,chronicIssues:[]});
  expect(r.signal).not.toBe("VERDE");
  expect(r.headline).toBe("Consulta parcial");
  expect(r.negotiationScript).not.toContain("histórico completo");
  expect(r.topRisks).toEqual([]);
});
