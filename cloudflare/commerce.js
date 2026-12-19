// Chamado somente pelo servidor autenticado do PlacaLivre.
export async function commerce(db,b,now=Date.now()){
 const {action,user,product,id,digest}=b;
 const q=(sql,...args)=>db.prepare(sql).bind(...args);
 const select="SELECT g.*,(g.units-(SELECT count(*) FROM pl_usage u WHERE u.grant_id=g.id)) AS remaining FROM pl_grants g WHERE customer=? AND (expires IS NULL OR expires>?)";
 switch(action){
 case 'status':return {sales:(await db.prepare('WITH approved(product) AS (VALUES (\'api\'),(\'revendas\'),(\'analise\')) SELECT product FROM approved LEFT JOIN pl_sales USING(product) WHERE COALESCE(enabled,1)=1').all()).results.map(x=>x.product),
  credits:user?(await q('SELECT product,sum(remaining) AS units,max(expires) AS expires FROM ('+select+') GROUP BY product',user,now).all()).results:[]};
 case 'toggle':await q('INSERT OR REPLACE INTO pl_sales(product,enabled) VALUES(?,?)',product,b.enabled?1:0).run();return {ok:true};
 case 'totals':return {rows:(await q('SELECT product,count(*) AS sales,sum(amount) AS cents,sum((SELECT count(*) FROM pl_usage u WHERE u.grant_id=g.id)) AS used FROM pl_grants g GROUP BY product').all()).results};
 case 'subscription':return await q('SELECT subscription FROM pl_grants WHERE customer=? AND expires>? AND subscription IS NOT NULL ORDER BY expires DESC LIMIT 1',user,now).first()||{};
 case 'key':await q('INSERT OR REPLACE INTO pl_tokens(customer,digest) VALUES(?,?)',user,digest).run();return {ok:true};
 case 'identify':return {user:(await q('SELECT customer FROM pl_tokens WHERE digest=?',digest).first())?.customer||null};
 case 'grant':await q('INSERT INTO pl_grants(id,customer,product,units,amount,expires,subscription,created) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING',id,user,product,b.units,b.amount,b.expires??null,b.subscription??null,now).run();return {ok:true};
 case 'take':{
  const result=await q('INSERT INTO pl_usage(id,grant_id,created) SELECT ?,id,? FROM ('+select+') WHERE product=? AND remaining>0 ORDER BY created ASC LIMIT 1',id,now,user,now,product).run();
  return {ok:result.meta.changes===1};
 }
 case 'restore':await q('DELETE FROM pl_usage WHERE id=? AND grant_id IN (SELECT id FROM pl_grants WHERE customer=?)',id,user).run();return {ok:true};
 default:throw Error('unknown action');
 }
}
