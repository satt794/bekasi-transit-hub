import {test,expect} from "@playwright/test";
import {writeFileSync} from "node:fs";
import {isMrtSnapshot,mrtStationIds,unavailableMrtSource,type MrtStation} from "../src/lib/mrtSnapshot";

const official="https://jakartamrt.co.id";
const stationSlugs=mrtStationIds;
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
 const stations:MrtStation[]=[];
 const errors:string[]=[];
 const discovered=new Set<string>();
 const pending=new Set<Promise<void>>();
 page.on("pageerror",error=>{
  if(/\/stasiun-bundaran-hi-bank-jakarta$/.test(new URL(page.url()).pathname))console.log("Bundaran canonical rendering error",error.name,error.message.slice(0,250));
 });
 // Observe only public data already fetched by the operator's own website.
 // No schedule values are trusted from navigation data: they only identify
 // candidate public station pages that must pass the original validation.
 page.on("response",response=>{
  const u=new URL(response.url());
  if(!response.ok()||u.protocol!=="https:"||!["jakartamrt.co.id","beweb-dev.jakartamrt.co.id"].includes(u.hostname)||!["/middleware/api/navigations","/middleware/api/datum"].includes(u.pathname))return;
  const work=(async()=>{
   try{
    const data=await response.json();
    // Diagnose the canonical page only. Log field names and explicitly
    // labelled public station/schedule values, not raw response bodies.
    if(/\/stasiun-bundaran-hi-bank-jakarta$/.test(new URL(page.url()).pathname)&&u.pathname.endsWith("/datum")){
     const matches:Record<string,unknown>[]=[];
     let scanned=0;
     const inspect=(v:unknown,depth=0)=>{
      if(++scanned>20000||depth>15||!v||typeof v!=="object")return;
      if(Array.isArray(v)){for(const item of v)inspect(item,depth+1);return;}
      const record=v as Record<string,unknown>;
      const keys=Object.keys(record);
      const named=keys.some(k=>/^(name|title|slug|station_name|stationName|nama|nama_stasiun)$/i.test(k)&&typeof record[k]==="string"&&/bundaran/i.test(record[k] as string));
      const schedule=keys.filter(k=>/ratangga|first.?train|last.?train|schedule|timetable|departure|jadwal|waktu|(^|_)(awal|akhir)(_|$)/i.test(k));
      if((named||schedule.length)&&matches.length<20){
       const summary:Record<string,unknown>={keys:keys.slice(0,40),stationMatch:named};
       for(const k of schedule){
        const item=record[k];
        if(typeof item==="string"&&item.length<=80&&/\b\d{2}:\d{2}\b/.test(item))summary[k]=item;
        else if(item&&typeof item==="object")summary[k]=Array.isArray(item)?{arrayLength:item.length}:{keys:Object.keys(item).slice(0,40)};
       }
       matches.push(summary);
      }
      for(const item of Object.values(record))inspect(item,depth+1);
     };
     inspect(data);
     console.log("Bundaran canonical public datum shape",JSON.stringify({topKeys:data&&typeof data==="object"?Object.keys(data).slice(0,40):[],matches}));
    }
    let visited=0;
    const visit=(value:unknown,depth=0)=>{
     if(++visited>50000||depth>20)return;
     if(typeof value==="string"){
      if(!/bundaran/i.test(value)||value.length>500)return;
      const s=value.trim();
      if(/^(?:stasiun-)?bundaran[-a-z0-9]+$/i.test(s)){
       discovered.add(prefix+s.replace(/^stasiun-/i,""));return;
      }
      try{
       const candidate=new URL(s,official);
       if(candidate.origin===official&&[prefix,"/id/stasiun/stasiun-"].some(p=>candidate.pathname.startsWith(p))&&/bundaran/i.test(candidate.pathname))discovered.add(candidate.pathname);
      }catch{}
     }else if(Array.isArray(value)){for(const item of value)visit(item,depth+1);}
     else if(value&&typeof value==="object"){for(const item of Object.values(value))visit(item,depth+1);}
    };
    visit(data);
   }catch{}
  })();
  pending.add(work);void work.finally(()=>pending.delete(work));
 });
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
   await Promise.allSettled([...pending]);
   console.log("Bundaran HI public navigation candidates",[...discovered]);
   candidates.unshift(...[...discovered].slice(0,15));
   candidates.push("/id/stasiun/stasiun-bundaran-hi-bank-dki","/id/stasiun/stasiun-bundaran-hi-bank-jakarta",prefix+"bundaran-hotel-indonesia");
  }
  for(const candidate of [...new Set(candidates)].slice(0,slug==="bundaran-hi"?2:10)){
   const url=official+candidate;
   try{
   const response=await page.goto(url,{waitUntil:"domcontentloaded",timeout:20000});
   if(!response?.ok()||new URL(page.url()).origin!==official||![prefix,"/id/stasiun/stasiun-"].some(p=>new URL(page.url()).pathname.startsWith(p)))throw Error("Unexpected source response");
   const heading=page.getByRole("heading",{name:"Jadwal Ratangga",exact:true});
   await expect(heading).toBeVisible({timeout:slug==="bundaran-hi"&&candidate===prefix+"bundaran-hi-bank-jakarta"?30000:12000});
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
   stations.push({id:slug,name,source:page.url(),status:"verified",directions});
   verified=true;break;
   }catch(e){
    const headings=await page.locator("h1,h2,h3,h4,h5").allTextContents().catch(()=>[]);
    attempts.push(candidate+": "+String(e).slice(0,250)+" | URL: "+page.url()+" | headings: "+headings.slice(0,12).join(" / ").slice(0,350));
   }
  }
  if(!verified){
   if(slug==="bundaran-hi"){
    // Approved V1 exception: never synthesize times or borrow another station's schedule.
    console.warn("Bundaran HI source unavailable; emitting explicitly unavailable station",attempts.join(" || "));
    stations.push({id:slug,name:"Stasiun MRT Bundaran HI",source:unavailableMrtSource,status:"unavailable",directions:[]});
   }else errors.push(slug+": "+attempts.join(" || "));
  }
 }
 console.log("Verified MRT stations",stations.filter(s=>s.status==="verified").map(s=>s.name));
 await Promise.allSettled([...pending]);
 console.log("MRT source errors",errors);
 expect(errors,"All non-exempt official station pages must be verified").toEqual([]);
 expect(stations).toHaveLength(13);
 const snapshot={retrieved_at:new Date().toISOString(),scope:"published first and last trains only; confirm directions and special service with operator",stations};
 expect(isMrtSnapshot(snapshot),"Complete station roster with >=12 verified schedules and at most the approved Bundaran HI exception").toBe(true);
 writeFileSync(process.env.MRT_SNAPSHOT_PATH||"/tmp/mrt-schedule.json",JSON.stringify(snapshot,null,2));
 console.log("Validated MRT snapshot",JSON.stringify(snapshot));
});
