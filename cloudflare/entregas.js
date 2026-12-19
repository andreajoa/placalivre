// Só recebe comandos do servidor autenticado. O lote D1 é transacional.
export async function delivery(db,b,now=Date.now()){
 const q=(sql,...args)=>db.prepare(sql).bind(...args);
 const {id,user,tier,plate}=b;
 switch(b.action){
 case "grant":{
  const grants=b.tiers.map((t,i)=>q("INSERT OR IGNORE INTO pl_tickets(id,customer,tier) VALUES(?,?,?)",id+"-"+i,user,t));
  if(b.sale)grants.push(q("INSERT OR IGNORE INTO pl_delivery_sales(id,product,received,fee,commission,created) VALUES(?,?,?,?,?,?)",id,b.sale.product,b.sale.received,b.sale.fee??null,b.sale.commission,now));
  if(plate){
   grants.push(q("INSERT OR IGNORE INTO pl_deliveries(id,customer,plate,tier,created,due,receipt) SELECT ?,customer,?,tier,?,?,id FROM pl_tickets WHERE id=? AND customer=? AND used IS NULL",id,plate,now,now,id+"-0",user));
   grants.push(q("UPDATE pl_tickets SET used=? WHERE id=? AND EXISTS(SELECT 1 FROM pl_deliveries WHERE id=? AND receipt=pl_tickets.id)",id,id+"-0",id));
  }
  await db.batch(grants); return {ok:true};
 }
 case "reserve":{
  const queries=[q("INSERT OR IGNORE INTO pl_deliveries(id,customer,plate,tier,created,due,receipt) SELECT ?,customer,?,tier,?,?,id FROM pl_tickets WHERE customer=? AND tier=? AND used IS NULL LIMIT 1",id,plate,now,now,user,tier),
   q("UPDATE pl_tickets SET used=? WHERE id=(SELECT receipt FROM pl_deliveries WHERE id=? AND customer=?)",id,id,user)];
  await db.batch(queries);
  return await q("SELECT id FROM pl_deliveries WHERE customer=? AND plate=? AND tier=? AND (report IS NULL OR id=?) ORDER BY created DESC LIMIT 1",user,plate,tier,id).first()||{};
 }
 case "account":return {tickets:(await q("SELECT tier,count(*) AS n FROM pl_tickets WHERE customer=? AND used IS NULL GROUP BY tier",user).all()).results,
  jobs:(await q("SELECT id,plate,tier,created,report FROM pl_deliveries WHERE customer=? ORDER BY created DESC LIMIT 30",user).all()).results};
 case "alerts":return {rows:(await db.prepare("SELECT state,count(*) AS n,min(created) AS oldest FROM pl_deliveries WHERE report IS NULL OR emailed=0 GROUP BY state").all()).results};
 case "due":return {jobs:(await q("SELECT id FROM pl_deliveries WHERE due<=? AND until_ms<? AND (report IS NULL OR emailed=0) ORDER BY due LIMIT 10",now,now).all()).results};
 case "lock":return {job:await q("UPDATE pl_deliveries SET lease=?,until_ms=? WHERE id=? AND due<=? AND until_ms<? AND (report IS NULL OR emailed=0) RETURNING *",b.lease,now+150000,id,now,now).first()};
 case "save":{
  const keys=["state","search_id","basic","basic_cost","provider_cost","report","notice","emailed","issue"].filter(k=>Object.hasOwn(b.patch,k));
  const result=await q("UPDATE pl_deliveries SET due=?,until_ms=?"+keys.map(k=>","+k+"=?").join("")+" WHERE id=? AND lease=? AND until_ms>?",now+b.delay,b.release?0:now+150000,...keys.map(k=>b.patch[k]),id,b.lease,now).run();
  if(result.meta.changes!==1)throw Error("Lease expirado");
  return {ok:true};
 }
 case "margins":return {rows:(await db.prepare(`
    SELECT product, COUNT(*) sales, SUM(received) received, SUM(commission) commission,
      SUM(fee) fee, SUM(registered) registered, SUM(unused) unused,
      SUM(CASE WHEN fee IS NULL OR unused>0 THEN 1 ELSE 0 END) pending
    FROM (SELECT s.id,s.product,s.received,s.commission,s.fee,
      SUM(COALESCE(d.basic_cost,0)+COALESCE(d.provider_cost,0)) registered,
      SUM(CASE WHEN d.report IS NULL THEN 1 ELSE 0 END) unused
      FROM pl_delivery_sales s JOIN pl_tickets t ON substr(t.id,1,length(s.id)+1)=s.id||'-' AND substr(t.id,length(s.id)+2) NOT GLOB '*[^0-9]*'
      LEFT JOIN pl_deliveries d ON t.used=d.id GROUP BY s.id)
    GROUP BY product ORDER BY received DESC`).all()).results};
 case "costs":return {rows:(await db.prepare("SELECT tier,created,basic_cost,provider_cost,issue,search_id,report IS NOT NULL AS done,state FROM pl_deliveries ORDER BY created DESC LIMIT 500").all()).results};
 default:throw Error("Ação desconhecida");
 }
}
