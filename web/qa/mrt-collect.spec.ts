import {test,expect} from "@playwright/test";
import {writeFileSync} from "node:fs";

const official="https://jakartamrt.co.id";
const stationSlugs=["lebak-bulus","fatmawati","cipete-raya","haji-nawi","blok-a","blok-m","asean","senayan","istora","bendungan-hilir","setiabudi","dukuh-atas","bundaran-hi"];
const prefix="/layanan-pelanggan/stasiun/stasiun-";
// Operator naming-rights aliases: candidates only, never trusted without
// verifying the station heading and published timetable on the official host.
const aliases:Record<string,string[]>={
 "fatmawati":["fatmawati-indomaret"],
 "blok-m":["blok-m-bca"],
 "senayan":["senayan-mastercard"],
 "istora":["istora-mandiri"],
 "setiabudi":["setiabudi-astra"],
 "dukuh-atas":["dukuh-atas-bni"],
 "bundaran-hi":["bundaran-hi-bank-jakarta","bundaran-hi-bank-dki"],
};

test("collect published first and last Ratangga by station and direction",async({page})=>{
 test.setTimeout(600000);
 const stations:{name:string;source:string;directions:{toward:string;first:string;last:string}[]}[]=[];
 const errors:string[]=[];
 for(const slug of stationSlugs){
  const attempts:string[]=[];
  let verified=false;
  const candidates=[...(aliases[slug]??[]),slug].map(s=>prefix+s);
  // The operator has also published station pages under /id/stasiun.
  if(slug==="bundaran-hi"){
   // Discover current canonical links from the operator, not search-engine
   // cache or a guessed timetable on the staging domain.
   for(const indexPath of ["/layanan-pelanggan/stasiun","/"]){
    try{
     const response=await page.goto(official+indexPath,{waitUntil:"domcontentloaded",timeout:20000});
     if(!response?.ok()||new URL(page.url()).origin!==official)continue;
     const links=page.locator('a[href*="bundaran" i]');
     await links.first().waitFor({state:"attached",timeout:8000}).catch(()=>{});
     const found=await links.evaluateAll(els=>els.map(el=>(el as HTMLAnchorElement).href));
     const officialPaths=found.map(h=>new URL(h)).filter(u=>u.origin===official&&[prefix,"/id/stasiun/stasiun-"].some(p=>u.pathname.startsWith(p))&&/bundaran/i.test(u.pathname)).map(u=>u.pathname);
     candidates.unshift(...officialPaths);
     console.log("Bundaran HI directory candidates",indexPath,[...new Set(officialPaths)]);
    }catch(e){console.log("Station directory discovery unavailable",indexPath,String(e).slice(0,250));}
   }
   candidates.push("/id/stasiun/stasiun-bundaran-hi-bank-dki","/id/stasiun/stasiun-bundaran-hi-bank-jakarta",prefix+"bundaran-hotel-indonesia");
  }
  for(const candidate of [...new Set(candidates)]){
   const url=official+candidate;
   try{
   const response=await page.goto(url,{waitUntil:"domcontentloaded",timeout:20000});
   if(!response?.ok()||new URL(page.url()).origin!==official||![prefix,"/id/stasiun/stasiun-"].some(p=>new URL(page.url()).pathname.startsWith(p)))throw Error("Unexpected source response");
   const heading=page.getByRole("heading",{name:"Jadwal Ratangga",exact:true});
   await expect(heading).toBeVisible({timeout:12000});
   const name=(await page.locator("h1").first().innerText()).trim();
   const normalized=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,"");
   if(!normalized(name).includes(normalized(slug))&&!(slug==="bundaran-hi"&&normalized(name).includes("bundaranhotelindonesia")))throw Error("Station identity mismatch: "+name);
   const body=await heading.evaluate(h=>{
    let n=h.parentElement;
    for(let i=0;i<5&&n;i++,n=n.parentElement){
     if(n.innerText.includes("Ratangga Akhir")&&n.innerText.includes("Menuju Ke"))return n.innerText;
    }
    return "";
   });
   const directions=[...body.matchAll(/Menuju Ke\s*:\s*([^\n]+)\s+Ratangga Awal\s+([0-2]\d:[0-5]\d)\s*WIB\s+Ratangga Akhir\s+([0-2]\d:[0-5]\d)\s*WIB/gi)].map(m=>({toward:m[1].trim(),first:m[2],last:m[3]}));
   if(!directions.length||directions.some(d=>!d.toward||Number(d.first.slice(0,2))>23||Number(d.last.slice(0,2))>23||d.first>d.last)||new Set(directions.map(d=>d.toward)).size!==directions.length)throw Error("Missing or invalid direction timetable");
   stations.push({name,source:page.url(),directions});
   verified=true;break;
   }catch(e){
    const headings=await page.locator("h1,h2,h3,h4,h5").allTextContents().catch(()=>[]);
    attempts.push(candidate+": "+String(e).slice(0,250)+" | URL: "+page.url()+" | headings: "+headings.slice(0,12).join(" / ").slice(0,350));
   }
  }
  if(!verified)errors.push(slug+": "+attempts.join(" || "));
 }
 console.log("Verified MRT stations",stations.map(s=>s.name));
 console.log("MRT source errors",errors);
 expect(errors,"All 13 official station pages must be verified").toEqual([]);
 expect(stations).toHaveLength(13);
 const snapshot={retrieved_at:new Date().toISOString(),scope:"published first and last trains only; confirm directions and special service with operator",stations};
 writeFileSync(process.env.MRT_SNAPSHOT_PATH||"/tmp/mrt-schedule.json",JSON.stringify(snapshot,null,2));
 console.log("Validated MRT snapshot",JSON.stringify(snapshot));
});
