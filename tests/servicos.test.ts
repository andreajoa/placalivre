import {it,expect,vi,beforeEach} from "vitest";
import type Stripe from "stripe";
import {comparar,produto} from "@/data/servicos";
import {fulfillService} from "@/lib/paid-services";
import {commercial} from "@/lib/commerce";
vi.mock("@/lib/commerce",()=>({commercial:vi.fn()}));
beforeEach(()=>{vi.clearAllMocks()});
it("calcula preço com despesas, distinguindo a referência do preço à vista",()=>{
 expect(comparar(4750000,5000000,200000)).toEqual({totalCentavos:4950000,diferencaCentavos:-50000,diferencaPercentual:-1});
 expect(produto("constructor")).toBe(false);
});
function checkout(amount_total:number,payment_status:string){
 return {type:"checkout.session.completed",data:{object:{id:"cs_test",metadata:{plUser:"u",plService:"api"},currency:"brl",mode:"payment",payment_status,amount_total}}} as unknown as Stripe.Event;
}
it("não entrega créditos sem pagamento ou com valor incorreto",async()=>{
 await fulfillService(checkout(4900,"unpaid"));
 await expect(fulfillService(checkout(1,"paid"))).rejects.toThrow();
 expect(commercial).not.toHaveBeenCalled();
 await fulfillService(checkout(4900,"paid"));
 expect(commercial).toHaveBeenCalledWith("grant",expect.objectContaining({units:1000,id:"cs_test",user:"u"}));
});
it("usa a fatura e o período do item na renovação",async()=>{
 await fulfillService({type:"invoice.paid",data:{object:{id:"in_test",amount_paid:19900,currency:"brl",parent:{subscription_details:{subscription:"sub_test",metadata:{plUser:"u",plService:"revendas"}}},lines:{data:[{amount:19900,period:{end:2000000000}}]}}}} as unknown as Stripe.Event);
 expect(commercial).toHaveBeenCalledWith("grant",expect.objectContaining({units:50,id:"in_test",subscription:"sub_test",expires:2000000000000}));
});
