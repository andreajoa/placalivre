import {queue,processJob} from "@/lib/deliveries";
export async function POST(req:Request){
 if(!process.env.INTERNAL_STATE_SECRET||req.headers.get("x-internal-secret")!==process.env.INTERNAL_STATE_SECRET)return new Response(null,{status:404});
 const {jobs}=await queue<{jobs:{id:string}[]}>("due");
 const results=await Promise.allSettled(jobs.map(j=>processJob(j.id)));
 return Response.json({count:jobs.length},{status:results.some(r=>r.status==="rejected")?503:200});
}
