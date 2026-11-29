import {test,expect} from "@playwright/test";
import {writeFileSync} from "node:fs";

const official="https://jakartamrt.co.id";
const stationSlugs=["lebak-bulus","fatmawati","cipete-raya","haji-nawi","blok-a","blok-m","asean","senayan","istora","bendungan-hilir","setiabudi","dukuh-atas","bundaran-hi"];
const prefix="/layanan-pelanggan/stasiun/stasiun-";

test("collect published first and last Ratangga by station and direction",async({page})=>{
 test.setTimeout(240000);
 const stations:{name:string;source:string;directions:{toward:string;first:string;last:string}[]}[]=[];
 const errors:string[]=[];
 for(const slug of stationSlugs){
  const url=official+prefix+slug;
  try{
   const response=await page.goto(url,{waitUntil:"domcontentloaded",timeout:20000});
   if(!response?.ok()||new URL(page.url()).origin!==official)throw Error("Unexpected source response");
   const heading=page.getByRole("heading",{name:"Jadwal Ratangga",exact:true});
   await expect(heading).toBeVisible({timeout:12000});
   const name=(await page.locator("h1").first().innerText()).trim();
   const normalized=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,"");
   if(!normalized(name).includes(normalized(slug)))throw Error("Station identity mismatch: "+name);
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
  }catch(e){errors.push(slug+": "+String(e).slice(0,250));}
 }
 console.log("Verified MRT stations",stations.map(s=>s.name));
 console.log("MRT source errors",errors);
 expect(errors,"All 13 official station pages must be verified").toEqual([]);
 expect(stations).toHaveLength(13);
 const snapshot={retrieved_at:new Date().toISOString(),scope:"published first and last trains only; confirm directions and special service with operator",stations};
 writeFileSync(process.env.MRT_SNAPSHOT_PATH||"/tmp/mrt-schedule.json",JSON.stringify(snapshot,null,2));
 console.log("Validated MRT snapshot",JSON.stringify(snapshot));
});
