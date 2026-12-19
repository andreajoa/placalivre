import { it, expect, vi, afterEach } from "vitest";
import { isOwner,panelProof,validProof } from "@/lib/panel";
afterEach(()=>{vi.unstubAllEnvs()});
it("exige papel, ID e e-mail do titular",()=>{
 vi.stubEnv("PL_OWNER_ID","1");vi.stubEnv("PL_OWNER_EMAIL","a@example.org");
 const owner={id:"1",role:"ADMIN",email:"a@example.org"};
 type User=Parameters<typeof isOwner>[0];
 expect(isOwner(null)).toBe(false);
 expect(isOwner(owner as User)).toBe(true);
 for(const change of [{id:"2"},{email:"b@example.org"},{role:"USER"}]){
   expect(isOwner({...owner,...change} as User)).toBe(false);
 }
});
it("vincula desbloqueio à sessão, senha e suporta liberação sem prazo",()=>{
 vi.stubEnv("JWT_SECRET","test");vi.stubEnv("PANEL_HASH","hash");
 const permanent=panelProof("one",0);
 expect(validProof("one",permanent)).toBe(true);
 expect(validProof("two",permanent)).toBe(false);
 expect(validProof("one",permanent+"a")).toBe(false);
 expect(validProof("one","00."+permanent.split(".")[1])).toBe(false);
 const timed=panelProof("one",Date.now()+60000);
 expect(validProof("one",timed)).toBe(true);
 expect(validProof("one",panelProof("one",Date.now()-1))).toBe(false);
 vi.stubEnv("PANEL_HASH","other");
 expect(validProof("one",permanent)).toBe(false);
 expect(validProof("one",timed)).toBe(false);
});
