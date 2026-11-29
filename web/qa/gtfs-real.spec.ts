import {test,expect} from "@playwright/test";
import {readFileSync} from "node:fs";

const base=process.env.QA_URL||"http://127.0.0.1:3000";
type Stop={name:string;lat:number;lon:number};
type Call={id:string;board:boolean;alight:boolean};
type Snapshot={stops:Record<string,Stop>;patterns:{route:string;calls:Call[]}[]};

test("real operator GTFS: search two stops and display a directional bus itinerary",async({page,request})=>{
 const snapshot=JSON.parse(readFileSync(process.env.TRANSITKITA_GTFS_PATH||"/tmp/gtfs-topology.json","utf8")) as Snapshot;
 // Choose a pair whose names resolve to the correct IDs in the bounded search API.
 const names=new Map<string,number>();
 for(const stop of Object.values(snapshot.stops)){
  const name=stop.name.trim().toLowerCase();
  names.set(name,(names.get(name)||0)+1);
 }
 let pair:{origin:string;destination:string}|undefined;
 outer: for(const pattern of snapshot.patterns){
  for(let i=0;i<pattern.calls.length-1;i++){
   const a=pattern.calls[i],b=pattern.calls[i+1];
   if(!a.board||!b.alight||a.id===b.id)continue;
   const sa=snapshot.stops[a.id],sb=snapshot.stops[b.id];
   if(!sa||!sb||sa.name.length<2||sb.name.length<2||sa.name.length>100||sb.name.length>100)continue;
   if(names.get(sa.name.trim().toLowerCase())!==1||names.get(sb.name.trim().toLowerCase())!==1)continue;
   const ar=await request.get(base+"/api/gtfs/stops",{params:{q:sa.name}});
   const br=await request.get(base+"/api/gtfs/stops",{params:{q:sb.name}});
   if(!ar.ok()||!br.ok())continue;
   if(!(await ar.json()).stops.some((s:{id:string})=>s.id===a.id)||!(await br.json()).stops.some((s:{id:string})=>s.id===b.id))continue;
   pair={origin:a.id,destination:b.id};break outer;
  }
 }
 expect(pair,"A searchable directional pair must exist in the official feed").toBeDefined();
 const {origin,destination}=pair!;
 const a=snapshot.stops[origin],b=snapshot.stops[destination];
 const actual=await request.get(base+"/api/gtfs/direct",{params:{origin,destination}});
 expect(actual.ok()).toBeTruthy();
 const expected=(await actual.json()).routes;
 expect(expected.length).toBeGreaterThan(0);
 await page.goto(base);
 await page.getByRole("button",{name:"Transjakarta (TJ)",exact:true}).click();
 const bus=page.getByRole("region",{name:"Cari perjalanan bus langsung"});
 await bus.getByLabel("Halte bus asal").fill(a.name);
 await bus.getByRole("button",{name:a.name+" ("+origin+")",exact:true}).click();
 await bus.getByLabel("Halte bus tujuan").fill(b.name);
 await bus.getByRole("button",{name:b.name+" ("+destination+")",exact:true}).click();
 await bus.getByRole("button",{name:"Cari bus langsung",exact:true}).click();
 const route=bus.locator("article").first();
 await expect(route.getByRole("heading")).toHaveText(expected[0].name);
 await expect(route.getByRole("img",{name:"Peta posisi geografis halte"})).toBeVisible();
 await expect(route.locator("svg polyline")).toHaveCount(1);
 await expect(route.locator("figcaption")).toContainText("bukan lintasan jalan");
 await expect(route.getByRole("listitem").first()).toContainText(a.name);
 await expect(route.getByRole("listitem").last()).toContainText(b.name);
 await expect(route.getByRole("link",{name:"Lokasi halte"}).first()).toHaveAttribute("href",/openstreetmap\.org/);
 console.log("Verified official-feed itinerary:",origin,"=>",destination);
});
