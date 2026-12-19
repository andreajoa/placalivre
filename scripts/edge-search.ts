import {writeFileSync} from "node:fs";
import sitemap from "../src/app/sitemap";
import robots from "../src/app/robots";
const urls=sitemap().map(entry=>new URL(entry.url).href);
if(new Set(urls).size!==urls.length || urls.some(u=>new URL(u).origin!=="https://placalivre.click"))throw Error("Sitemap inconsistente");
const xml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(u=>'<url><loc>'+u.replaceAll('&','&amp;')+'</loc></url>').join('\n')+'\n</urlset>';
const rules=robots().rules;
const txt=[Array.isArray(rules)?rules:[rules]].flat().map(r=>[
 ...[r.userAgent].flat().map(a=>"User-agent: "+a),
 ...[r.allow||[]].flat().map(a=>"Allow: "+a),
 ...[r.disallow||[]].flat().map(a=>"Disallow: "+a),
].join("\n")).join("\n\n")+"\n\nSitemap: https://placalivre.click/sitemap.xml\n";
writeFileSync("cloudflare/search.generated.json",JSON.stringify({xml,txt}));
