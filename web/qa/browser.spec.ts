import { test, expect } from "@playwright/test";

const base = process.env.QA_URL || "http://127.0.0.1:3000";

test("mobile: live WIB clock, navigation, and theme", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base, { waitUntil: "domcontentloaded" });
  const clock = page.locator("header time");
  await expect(clock).toHaveText(/^\d{2}:\d{2}:\d{2}$/);
  const before = await clock.innerText();
  await expect.poll(() => clock.innerText()).not.toBe(before);
  await page.getByRole("radio", { name: "Gelap", exact: true }).click();
  await expect(page.getByRole("radio", { name: "Gelap", exact: true })).toHaveAttribute("aria-checked", "true");
  await page.getByRole("radio", { name: "Terang", exact: true }).click();
  await expect(page.getByRole("radio", { name: "Terang", exact: true })).toHaveAttribute("aria-checked", "true");
  const nav = page.getByRole("navigation", { name: "Navigasi utama" });
  await nav.getByRole("button", { name: "Panduan", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Panduan pengguna pemula" })).toBeVisible();
  await page.getByRole("button", { name: "Langkah berikutnya" }).click();
  await expect(page.getByText("Langkah 2 dari 5")).toBeVisible();
  await nav.getByRole("button", { name: "Sekitar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Transportasi di sekitar" })).toBeVisible();
  await nav.getByRole("button", { name: "Beranda", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Mau ke mana hari ini?" })).toBeVisible();
});

test("desktop: route selection, swap, and transfer guidance", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(base, { waitUntil: "domcontentloaded" });
  const planner = page.locator("form.tk-planner");
  const from = planner.locator("select").nth(0);
  const to = planner.locator("select").nth(1);
  await from.selectOption("BKS");
  await to.selectOption("BOO");
  await planner.getByRole("button", { name: "Tukar asal dan tujuan" }).click();
  await expect(from).toHaveValue("BOO");
  await expect(to).toHaveValue("BKS");
  await planner.getByRole("button", { name: "Tukar asal dan tujuan" }).click();
  await planner.getByRole("button", { name: "Cari perjalanan" }).click();
  await expect(page.getByRole("heading", { name: "Hasil perjalanan" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Panduan rute jaringan/ })).toBeVisible();
  const itinerary = page.getByTestId("connected-journey");
  await expect(itinerary).toBeVisible();
  await expect(itinerary.getByText("Memuat jadwal sambungan…")).toHaveCount(0, { timeout: 45000 });
  await expect(itinerary.getByRole("button", { name: "Perbarui jadwal sambungan" })).toBeVisible();
});

for (const width of [360, 390, 768, 1440]) {
 test("transport logo bounds at "+width+"px", async ({page})=>{
  await page.setViewportSize({width,height:900});
  await page.goto(base);
  const tiles=page.locator(".tk-mode-brand");
  await expect(tiles).toHaveCount(4);
  for(const tile of await tiles.all()){
   const wrapper=tile.locator(":scope > span").first();
   const img=wrapper.locator("img");
   await expect.poll(async()=>await img.evaluate((el:HTMLImageElement)=>el.complete)).toBe(true);
   const fallback=wrapper.locator(".tk-mode-fallback");
   if(await img.isVisible()){
    await expect(fallback).toBeHidden();
    const b=await wrapper.boundingBox(),i=await img.boundingBox();
    expect(b).not.toBeNull();expect(i).not.toBeNull();
    expect(i!.width).toBeLessThanOrEqual(b!.width);
    expect(i!.height).toBeLessThanOrEqual(b!.height);
    expect(i!.x).toBeGreaterThanOrEqual(b!.x-1);
    expect(i!.x+i!.width).toBeLessThanOrEqual(b!.x+b!.width+1);
    expect(i!.y).toBeGreaterThanOrEqual(b!.y-1);
    expect(i!.y+i!.height).toBeLessThanOrEqual(b!.y+b!.height+1);
   }else await expect(fallback).toBeVisible();
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
 });
}
test("balance calculator and persistent confirmed expenses",async({page})=>{
 await page.goto(base);
 await page.getByRole("button",{name:/Cek saldo terakhir/}).click();
 await expect(page.getByRole("heading",{name:"Cek saldo terakhir"}).first()).toBeVisible();
 await page.getByLabel("Saldo awal kartu (Rp)").fill("50000");
 await page.getByLabel("Estimasi tarif sekali jalan (Rp)").fill("4000");
 await expect(page.locator(".tk-balance-result strong")).toHaveText("Rp46.000");
 await page.getByLabel("Pulang-pergi dengan estimasi tarif sama").check();
 await expect(page.locator(".tk-balance-result strong")).toHaveText("Rp42.000");
 await page.getByRole("button",{name:"Simpan saldo awal"}).click();
 await page.getByRole("button",{name:"Gunakan biaya ini untuk pencatatan"}).click();
 await page.getByRole("button",{name:"Konfirmasi dan simpan"}).click();
 await expect(page.locator(".tk-balance-hero h2")).toHaveText("Rp42.000");
 await page.reload();
 await page.getByRole("button",{name:/Cek saldo terakhir/}).click();
 await expect(page.locator(".tk-balance-hero h2")).toHaveText("Rp42.000");
 await page.getByRole("button",{name:"Top up",exact:true}).click();
 await page.getByLabel("Nominal top up yang berhasil (Rp)").fill("10000");
 await page.getByRole("button",{name:"Konfirmasi dan simpan"}).click();
 await expect(page.locator(".tk-balance-hero h2")).toHaveText("Rp52.000");
});

test("desktop: top navigation and stable two-column composition",async({page})=>{
 await page.setViewportSize({width:1440,height:900});
 await page.goto(base);
 const nav=page.locator("header nav");
 await expect(nav).toBeVisible();
 expect(await nav.evaluate(e=>getComputedStyle(e).position)).toBe("static");
 const left=await page.locator(".tk-home-left").boundingBox(),right=await page.locator(".tk-home-right").boundingBox();
 expect(left).not.toBeNull();expect(right).not.toBeNull();
 expect(right!.x).toBeGreaterThanOrEqual(left!.x+left!.width);
 expect(Math.abs(right!.y-left!.y)).toBeLessThan(3);
 for(const tile of await page.locator(".tk-mode-brand").all()){
  await expect(tile.locator("strong")).toBeVisible();
  expect(await tile.evaluate(e=>getComputedStyle(e).flexDirection)).toBe("row");
 }
});
test("homepage GPS: labeled distance and fare from tagged map records",async({page,context})=>{
 await context.grantPermissions(["geolocation"]);
 await context.setGeolocation({latitude:-6.2,longitude:106.82});
 await page.route("**/api/nearby",route=>route.fulfill({json:{elements:[
 {id:1,type:"node",lat:-6.201,lon:106.82,tags:{name:"Stasiun Uji",railway:"station",operator:"KAI Commuter"}},
 {id:2,type:"node",lat:-6.202,lon:106.82,tags:{name:"Halte Uji",highway:"bus_stop",operator:"Transjakarta"}},
 {id:3,type:"node",lat:-6.203,lon:106.82,tags:{name:"Halte lain",highway:"bus_stop"}}
 ]}}));
 await page.goto(base);
 await page.getByRole("button",{name:"Aktifkan GPS / Cari yang terdekat"}).click();
 await expect(page.getByText("Stasiun Uji",{exact:true})).toBeVisible();
 await expect(page.getByText("Mulai Rp3.000",{exact:true})).toBeVisible();
 await expect(page.getByText("Tarif reguler Rp3.500; layanan khusus berbeda",{exact:true})).toBeVisible();
 await expect(page.getByText(/Stasiun \(KRL\) · Berjarak/)).toBeVisible();
 await expect(page.locator(".tk-mapcard .tk-place").filter({hasText:"Halte lain"})).not.toContainText("Rp");
});

test("station suggestions handle prefix, spacing, empty results and selection",async({page})=>{
 await page.goto(base);
 const planner=page.locator("form.tk-planner");
 const input=planner.getByLabel("Cari stasiun asal");
 await input.fill("Stasiun Bekasi");
 await planner.locator(".tk-station-suggestions").getByRole("button",{name:"Bekasi BKS",exact:true}).click();
 await expect(planner.locator("select").nth(0)).toHaveValue("BKS");
 const dest=planner.getByLabel("Cari stasiun tujuan");
 await dest.fill("zzzzunknown");
 await expect(planner.getByText("Stasiun tidak ditemukan. Coba nama yang lebih pendek.")).toBeVisible();
 await dest.fill("b o g o r");
 await planner.locator(".tk-station-suggestions").getByRole("button",{name:"Bogor BOO",exact:true}).click();
 await expect(planner.locator("select").nth(1)).toHaveValue("BOO");
});
test("manual KRL budget transfers to balance without debiting",async({page})=>{
 await page.goto(base);
 await page.getByRole("button",{name:/Rute antarmoda/}).first().click();
 const form=page.locator("main form").first();
 await form.getByLabel("Stasiun asal",{exact:true}).selectOption("BKS");
 await form.getByLabel("Stasiun tujuan",{exact:true}).selectOption("MRI");
 await form.getByRole("button",{name:"Cari rute antarmoda"}).click();
 await expect(page.getByText("Subtotal tarif yang diketahui (belum lengkap)")).toBeVisible();
 await expect(page.getByRole("button",{name:"Cek kecukupan saldo"})).toHaveCount(0);
 await page.getByLabel("Masukkan estimasi tarif (Rp)").fill("4000");
 await page.getByRole("button",{name:"Cek kecukupan saldo"}).click();
 await expect(page.getByLabel("Estimasi tarif sekali jalan (Rp)")).toHaveValue("4000");
 await page.getByLabel("Saldo awal kartu (Rp)").fill("50000");
 await expect(page.locator(".tk-balance-result strong")).toHaveText("Rp46.000");
 await expect(page.locator(".tk-balance-hero h2")).toHaveText("Rp50.000");
});

test("nearby API rejects malformed and oversized requests before contacting providers",async({request})=>{
 const url=base+"/api/nearby";
 for(const c of [
 {body:"not json",type:"text/plain",status:415},
 {body:"{}",type:"application/jsonx",status:415},
 {body:"{",type:"application/json",status:400},
 {body:JSON.stringify({lat:"-6.2",lon:106.8}),type:"application/json",status:400},
 {body:JSON.stringify({lat:91,lon:106.8}),type:"application/json",status:400},
 {body:JSON.stringify({lat:-6.2,lon:181}),type:"application/json",status:400},
 {body:JSON.stringify({lat:-6.2,lon:106.8,padding:"x".repeat(2048)}),type:"application/json",status:413}
 ]){
 const res=await request.post(url,{data:c.body,headers:{"Content-Type":c.type}});
 expect(res.status()).toBe(c.status);
 expect(res.headers()["cache-control"]).toContain("no-store");
 expect(typeof (await res.json()).error).toBe("string");
 }
});

test("GPS: leaving nearby view cancels outstanding search and does not display stale results",async({page,context})=>{
 await context.grantPermissions(["geolocation"]);
 await context.setGeolocation({latitude:-6.2,longitude:106.82});
 let release!:()=>void;
 const gate=new Promise<void>(resolve=>{release=resolve;});
 let requests=0;
 await page.route("**/api/nearby",async route=>{
  requests++;
  if(requests===1){await gate;await route.fulfill({json:{elements:[{id:1,type:"node",lat:-6.201,lon:106.82,tags:{name:"Hasil Lama",railway:"station"}}]}}).catch(()=>{});return;}
  await route.fulfill({json:{elements:[{id:2,type:"node",lat:-6.202,lon:106.82,tags:{name:"Hasil Baru",railway:"station"}}]}});
 });
 try{
  await page.goto(base);
  const nav=page.getByRole("navigation",{name:"Navigasi utama"});
  await page.getByRole("button",{name:"Aktifkan GPS / Cari yang terdekat"}).click();
  await expect.poll(()=>requests).toBe(1);
  await nav.getByRole("button",{name:"Panduan",exact:true}).click();
  await nav.getByRole("button",{name:"Beranda",exact:true}).click();
  await page.getByRole("button",{name:"Aktifkan GPS / Cari yang terdekat"}).click();
  await expect(page.getByText("Hasil Baru",{exact:true})).toBeVisible();
  release();
  await expect(page.getByText("Hasil Lama",{exact:true})).toHaveCount(0);
 }finally{release();}
});

test("operator logos load locally without Wikimedia or text fallback",async({page})=>{
 await page.route("https://upload.wikimedia.org/**",r=>r.abort());
 await page.goto(base);
 const images=page.locator(".tk-mode-brand img");
 await expect(images).toHaveCount(4);
 const paths=await images.evaluateAll(nodes=>nodes.map(n=>n.getAttribute("src")).sort());
 expect(paths).toEqual(["/operators/krl.svg","/operators/lrt.svg","/operators/mrt.svg","/operators/tj.svg"]);
 for(const img of await images.all()){
  await expect(img).toBeVisible();
  await expect.poll(()=>img.evaluate(n=>(n as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
 }
});

test("unified planner opens cross-mode route and manual journey assistant",async({page})=>{
 await page.goto(base);
 const planner=page.locator("form.tk-planner");
 await planner.locator("select").nth(0).selectOption("BKS");
 await planner.locator("select").nth(1).selectOption("MRT:Bundaran HI");
 await planner.getByRole("button",{name:"Cari perjalanan",exact:true}).click();
 await expect(page.getByRole("heading",{name:"KRL · Bekasi → MRT · Bundaran HI",exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Mulai panduan perjalanan",exact:true}).click();
 const guide=page.getByRole("region",{name:"Panduan perjalanan interaktif"});
 await expect(guide.getByText(/Langkah 1 dari/)).toBeVisible();
 await guide.getByRole("button",{name:"Langkah selesai",exact:true}).click();
 await expect(guide.getByText(/Langkah 2 dari/)).toBeVisible();
 await guide.getByRole("button",{name:"Langkah sebelumnya",exact:true}).click();
 await expect(guide.getByText(/Langkah 1 dari/)).toBeVisible();
 await guide.getByRole("button",{name:"Akhiri panduan",exact:true}).click();
 await expect(guide.getByRole("button",{name:"Mulai panduan perjalanan",exact:true})).toBeVisible();
});

test("cross-mode diagram and operator information disclose data limits",async({page})=>{
 await page.goto(base);
 const planner=page.locator("form.tk-planner");
 await planner.locator("select").nth(0).selectOption("BKS");
 await planner.locator("select").nth(1).selectOption("MRT:Bundaran HI");
 await planner.getByRole("button",{name:"Cari perjalanan",exact:true}).click();
 const diagram=page.getByRole("region",{name:"Diagram jaringan perjalanan"});
 await expect(diagram.getByText(/bukan peta geografis/)).toBeVisible();
 await diagram.locator("summary").first().click();
 await expect(diagram.locator("details").first()).toHaveAttribute("open","");
 const info=page.getByRole("region",{name:"Informasi operasional"});
 await expect(info.getByText(/belum menerima feed gangguan langsung/)).toBeVisible();
 await expect(info.getByRole("link")).toHaveCount(4);
});

test("cross-mode history survives reload and favorites reopen correct route",async({page})=>{
 await page.goto(base);
 const planner=page.locator("form.tk-planner");
 await planner.locator("select").nth(0).selectOption("BKS");
 await planner.locator("select").nth(1).selectOption("MRT:Bundaran HI");
 await planner.getByRole("button",{name:"Cari perjalanan",exact:true}).click();
 await expect(page.getByRole("heading",{name:"KRL · Bekasi → MRT · Bundaran HI",exact:true})).toBeVisible();
 await page.reload();
 await expect(page.getByRole("heading",{name:"KRL · Bekasi → MRT · Bundaran HI",exact:true})).toBeVisible();
 await page.getByRole("navigation",{name:"Navigasi utama"}).getByRole("button",{name:"Beranda",exact:true}).click();
 await page.getByRole("button",{name:"☆ Simpan rute pilihan",exact:true}).click();
 await expect(page.getByRole("button",{name:"★ Hapus dari favorit",exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Bekasi → MRT · Bundaran HI",exact:true}).first().click();
 await expect(page.getByRole("heading",{name:"KRL · Bekasi → MRT · Bundaran HI",exact:true})).toBeVisible();
});

test("KRL fare calculator respects distance boundaries and invalid inputs",async({page})=>{
 await page.goto(base);
 await page.getByRole("button",{name:/Tarif perjalanan/}).click();
 const distance=page.getByLabel("Jarak perjalanan di jalur rel (km)");
 for(const [km,fare] of [["25","3.000"],["25.1","4.000"],["35","4.000"],["35.1","5.000"],["0",""],["301",""]]){
  await distance.fill(km);
  if(fare)await expect(page.getByText(new RegExp("Rp\\s*"+fare.replace(".","\\.")+" / perjalanan"))).toBeVisible();
  else await expect(page.getByText("Masukkan jarak rel untuk menghitung",{exact:true})).toBeVisible();
 }
});
test("MRT conflicting fare is withheld until manual confirmation",async({page})=>{
 await page.goto(base);
 const planner=page.locator("form.tk-planner");
 await planner.locator("select").nth(0).selectOption("MRT:Istora");
 await planner.locator("select").nth(1).selectOption("MRT:Bendungan Hilir");
 await planner.getByRole("button",{name:"Cari perjalanan",exact:true}).click();
 await expect(page.getByText("Subtotal tarif yang diketahui (belum lengkap)")).toBeVisible();
 await expect(page.getByRole("button",{name:"Cek kecukupan saldo"})).toHaveCount(0);
 await page.getByLabel("Masukkan estimasi tarif (Rp)").fill("4000");
 await expect(page.getByRole("button",{name:"Cek kecukupan saldo"})).toBeVisible();
});

test("route comparison deduplicates identical routes and does not invent duration",async({page})=>{
 await page.goto(base);
 const planner=page.locator("form.tk-planner");
 await planner.locator("select").nth(0).selectOption("MRT:Lebak Bulus");
 await planner.locator("select").nth(1).selectOption("MRT:Bundaran HI");
 await planner.getByRole("button",{name:"Cari perjalanan",exact:true}).click();
 const comparison=page.getByRole("region",{name:"Perbandingan rute jaringan"});
 await expect(comparison.getByText("Kedua strategi menghasilkan rute yang sama.")).toBeVisible();
 await expect(comparison.getByRole("button")).toHaveCount(1);
 await expect(comparison.getByText(/bukan jaminan tercepat atau termurah/)).toBeVisible();
 await expect(comparison.getByRole("button")).toHaveAttribute("aria-pressed","true");
});

test("route engine: continuity, known stations, transfer links and preference objectives",async()=>{
 const {multiRoute,multiStations,compareRoutes}=await import("../src/lib/multimodal");
 const {suggestRoute}=await import("../src/lib/network");
 const cases=[["BKS","BOO"],["CKR","TNG"],["RK","MRT:Bundaran HI"],["LRT:Jatimulya","LRT:Harjamukti"],["MRT:Lebak Bulus","LRT:Jatimulya"],["CW","LRT:Cikoko"],["JAKK","TPK"],["BKS","MRT:Bundaran HI"]];
 const walking=new Set(["SUD|MRT:Dukuh Atas","SUD|LRT:Dukuh Atas","MRT:Dukuh Atas|LRT:Dukuh Atas","CW|LRT:Cikoko"].flatMap(s=>[s,s.split("|").reverse().join("|")]));
 for(const [a,b] of cases)for(const [from,to] of [[a,b],[b,a]]){
  const routes=(["transfers","stops"] as const).map(p=>multiRoute(from,to,p));
  for(const route of routes){
   expect(route).not.toBeNull();
   const legs=route!;
   expect(legs[0].from).toBe(from);
   expect(legs.at(-1)?.to).toBe(to);
   for(let i=0;i<legs.length;i++){
    const l=legs[i];
    if(i)expect(l.from).toBe(legs[i-1].to);
    expect(l.stops[0]).toBe(l.from);
    expect(l.stops.at(-1)).toBe(l.to);
    expect(new Set(l.stops).size).toBe(l.stops.length);
    for(const id of l.stops)expect(Object.hasOwn(multiStations,id)).toBeTruthy();
    if(l.mode==="Jalan kaki")expect(walking.has(l.from+"|"+l.to)).toBeTruthy();
    else expect(Object.hasOwn(multiStations,l.toward!)).toBeTruthy();
   }
  }
  const [fewBoardings,fewStops]=routes.map(r=>r!.filter(l=>l.mode!=="Jalan kaki"));
  expect(fewBoardings.length).toBeLessThanOrEqual(fewStops.length);
  expect(fewStops.reduce((n,l)=>n+l.stops.length-1,0)).toBeLessThanOrEqual(fewBoardings.reduce((n,l)=>n+l.stops.length-1,0));
  expect(compareRoutes(from,to).length).toBeGreaterThan(0);
 }
 expect(multiRoute("BKS","BKS")).toBeNull();
 expect(multiRoute("__proto__","BKS")).toBeNull();
 expect(suggestRoute("BKS","not-a-station")).toBeNull();
});

test("bus directory distinguishes outage from empty results and supports retry",async({page})=>{
 let attempts=0;
 await page.route("**/api/transjakarta/routes",async route=>{
  attempts++;
  if(attempts===1)await route.fulfill({status:503,json:{error:"Unavailable"}});
  else await route.fulfill({json:{generated_at:"2026-11-29T00:00:00Z",routes:[],total_routes:0}});
 });
 await page.route("**/api/stations/*/transjakarta",route=>route.fulfill({status:503,json:{error:"Unavailable"}}));
 await page.goto(base);
 await page.getByRole("button",{name:"Transjakarta (TJ)",exact:true}).click();
 const section=page.getByRole("region",{name:"Transjakarta & Jaringan Bus Se-Jabodetabek"});
 await expect(section.getByRole("alert")).toContainText("Data koneksi bus belum dapat dimuat");
 await section.getByRole("tab",{name:/Jaringan Se-Jabodetabek/}).click();
 await expect(section.getByRole("alert")).toContainText("Direktori bus belum dapat dimuat");
 await expect(section.getByText("Tidak ada rute yang cocok",{exact:true})).toHaveCount(0);
 await section.getByRole("button",{name:"Coba lagi",exact:true}).click();
 await expect(section.getByText("Tidak ada rute yang cocok",{exact:true})).toBeVisible();
 await expect(section.getByRole("alert")).toHaveCount(0);
 expect(attempts).toBeGreaterThanOrEqual(2);
});

test("journey map exposes distinct station searches without claiming geographic geometry",async({page})=>{
 await page.goto(base);
 const planner=page.locator("form.tk-planner");
 await planner.locator("select").nth(0).selectOption("BKS");
 await planner.locator("select").nth(1).selectOption("MRT:Bundaran HI");
 await planner.getByRole("button",{name:"Cari perjalanan",exact:true}).click();
 const diagram=page.getByRole("region",{name:"Diagram jaringan perjalanan"});
 const links=diagram.locator('a[href^="https://www.openstreetmap.org/search?"]');
 await expect(links.first()).toBeVisible();
 const entries=await links.evaluateAll(nodes=>nodes.map(n=>({href:n.getAttribute("href")!,target:n.getAttribute("target"),rel:n.getAttribute("rel")})));
 expect(entries.length).toBeGreaterThanOrEqual(3);
 expect(new Set(entries.map(e=>e.href)).size).toBe(entries.length);
 const queries=entries.map(e=>new URL(e.href).searchParams.get("query")??"");
 expect(queries[0]).toContain("Bekasi");
 expect(queries.at(-1)).toContain("Bundaran HI");
 expect(queries.some(q=>q.includes("Dukuh Atas"))).toBeTruthy();
 for(const e of entries){expect(e.target).toBe("_blank");expect(e.rel).toContain("noopener");expect(e.rel).toContain("noreferrer");}
 await expect(diagram.getByText(/bukan koordinat atau jalur rel terverifikasi/)).toBeVisible();
});

test("connected schedule rejects invalid dates and short transfers and warns on stale data",async({page})=>{
 const {suggestRoute}=await import("../src/lib/network");
 const legs=suggestRoute("BKS","BOO")!;
 expect(legs.length).toBe(2);
 const now=Date.now();
 const at=(minutes:number)=>new Date(now+minutes*60000).toISOString();
 const trip=(id:string,depart:string,arrive:string)=>({train_id:id,line:"Fixture",destination_name:"Tujuan uji",color:"#333333",departs_at:depart,arrives_at:arrive,duration_min:20});
 await page.route("**/api/trips?*",async route=>{
  const q=new URL(route.request().url()).searchParams;
  const index=legs.findIndex(l=>l.from===q.get("from")&&l.to===q.get("to"));
  const trips=index===0?[trip("QA_INVALID","invalid",at(5)),trip("QA_REVERSED",at(10),at(5)),trip("QA_FIRST",at(10),at(30))]:index===1?[trip("QA_SHORT",at(35),at(45)),trip("QA_VALID",at(45),at(65))]:[];
  await route.fulfill({json:{origin:{id:q.get("from"),name:"Asal"},destination:{id:q.get("to"),name:"Tujuan"},generated_at:at(0),source:{provider:"QA fixture",stale:index===1},trips}});
 });
 await page.goto(base);
 const planner=page.locator("form.tk-planner");
 await planner.locator("select").nth(0).selectOption("BKS");
 await planner.locator("select").nth(1).selectOption("BOO");
 await planner.getByRole("button",{name:"Cari perjalanan",exact:true}).click();
 const journey=page.getByTestId("connected-journey");
 await expect(journey.getByText(/KA QA_FIRST/)).toBeVisible();
 await expect(journey.getByText(/KA QA_VALID/)).toBeVisible();
 await expect(journey.getByText(/QA_INVALID|QA_REVERSED|QA_SHORT/)).toHaveCount(0);
 await expect(journey.getByText("Waktu tunggu: 15 menit")).toBeVisible();
 await expect(journey.getByRole("status")).toContainText("mungkin kedaluwarsa");
});

test("operator schedule pages disclose data limitations and link safely to official sources",async({page})=>{
 await page.goto(base);
 await page.getByRole("button",{name:"MRT Jakarta",exact:true}).click();
 const mrt=page.locator("section").filter({has:page.getByRole("heading",{name:"Informasi perjalanan MRT",exact:true})});
 await expect(mrt.getByText(/Jadwal pertama dan terakhir ditampilkan jika snapshot operator tersedia/)).toBeVisible();
 await expect(mrt.getByText(/belum menerima jadwal setiap keberangkatan atau feed gangguan MRT/)).toBeVisible();
 await expect(mrt.getByText(/bukan jaminan layanan normal/)).toBeVisible();
 const mrtLink=mrt.getByRole("link",{name:"Buka situs resmi MRT Jakarta"});
 await expect(mrtLink).toHaveAttribute("href","https://jakartamrt.co.id/");
 await expect(mrtLink).toHaveAttribute("rel","noopener noreferrer");
 await page.getByRole("navigation",{name:"Navigasi utama"}).getByRole("button",{name:"Beranda",exact:true}).click();
 await page.getByRole("button",{name:"LRT Jabodebek",exact:true}).click();
 const lrt=page.locator("section").filter({has:page.getByRole("heading",{name:"Informasi perjalanan LRT",exact:true})});
 await expect(lrt.getByText(/bukan posisi kereta langsung/)).toBeVisible();
 await expect(lrt.getByRole("link",{name:"Lihat jadwal resmi LRT Jabodebek"})).toHaveAttribute("href","https://lrtjabodebek.kai.id/jadwal-keberangkatan");
 await expect(lrt.getByRole("link",{name:"Informasi operasional LRT"})).toHaveAttribute("rel","noopener noreferrer");
 await page.getByRole("button",{name:"Cari stasiun sekitar",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Transportasi di sekitar",exact:true})).toBeVisible();
});

test("direct bus planner searches stops, displays ordered route points and handles unavailable data",async({page})=>{
 const a={id:"QA_A",name:"Halte Asal Uji",lat:-6.2,lon:106.8},b={id:"QA_B",name:"Halte Tujuan Uji",lat:-6.3,lon:106.9};
 let fail=false;
 await page.route("**/api/gtfs/stops?*",route=>{
  const q=new URL(route.request().url()).searchParams.get("q")??"";
  return route.fulfill({json:{stops:q.includes("Asal")?[a]:[b]}});
 });
 await page.route("**/api/gtfs/direct?*",route=>fail?route.fulfill({status:503,json:{detail:"Dataset unavailable"}}):route.fulfill({json:{scope:"static topology",routes:[{route:"QA",name:"Bus Uji",headsign:b.name,points:[a,b]}]}}));
 await page.goto(base);
 await page.getByRole("button",{name:"Transjakarta (TJ)",exact:true}).click();
 const bus=page.getByRole("region",{name:"Cari perjalanan bus langsung"});
 await bus.getByLabel("Halte bus asal").fill("Asal");
 await bus.getByRole("button",{name:"Halte Asal Uji (QA_A)",exact:true}).click();
 await bus.getByLabel("Halte bus tujuan").fill("Tujuan");
 await bus.getByRole("button",{name:"Halte Tujuan Uji (QA_B)",exact:true}).click();
 await bus.getByRole("button",{name:"Cari bus langsung",exact:true}).click();
 await expect(bus.getByRole("heading",{name:"Bus Uji",exact:true})).toBeVisible();
 await expect(bus.getByRole("listitem")).toHaveCount(2);
 await expect(bus.getByRole("listitem").first()).toContainText(a.name);
 await expect(bus.getByRole("listitem").last()).toContainText(b.name);
 await expect(bus.getByRole("link",{name:"Lokasi halte"}).first()).toHaveAttribute("href",/mlat=-6.2&mlon=106.8/);
 fail=true;
 await bus.getByRole("button",{name:"Cari bus langsung",exact:true}).click();
 await expect(bus.getByText(/Rute belum dapat dimuat/)).toBeVisible();
 await expect(bus.getByRole("heading",{name:"Bus Uji",exact:true})).toHaveCount(0);
});

test("bus transfer alternative displays both directional legs and clears stale results",async({page})=>{
 const a={id:"QA_A",name:"Halte Asal Uji",lat:-6.2,lon:106.8},b={id:"QA_B",name:"Halte Transit Uji",lat:-6.25,lon:106.85},c={id:"QA_C",name:"Halte Tujuan Uji",lat:-6.3,lon:106.9};
 await page.route("**/api/gtfs/stops?*",route=>route.fulfill({json:{stops:new URL(route.request().url()).searchParams.get("q")?.includes("Asal")?[a]:[c]}}));
 await page.route("**/api/gtfs/direct?*",route=>route.fulfill({json:{routes:[]}}));
 await page.route("**/api/gtfs/transfer?*",route=>route.fulfill({json:{routes:[{transfer:b,legs:[{route:"QA1",name:"Bus Pertama",headsign:b.name,points:[a,b]},{route:"QA2",name:"Bus Kedua",headsign:c.name,points:[b,c]}]}]}}));
 await page.goto(base);
 await page.getByRole("button",{name:"Transjakarta (TJ)",exact:true}).click();
 const bus=page.getByRole("region",{name:"Cari perjalanan bus langsung"});
 await bus.getByLabel("Halte bus asal").fill("Asal");
 await bus.getByRole("button",{name:"Halte Asal Uji (QA_A)",exact:true}).click();
 await bus.getByLabel("Halte bus tujuan").fill("Tujuan");
 await bus.getByRole("button",{name:"Halte Tujuan Uji (QA_C)",exact:true}).click();
 await bus.getByRole("button",{name:"Cari bus langsung",exact:true}).click();
 await expect(bus.getByText("Belum ditemukan bus langsung dalam dataset.")).toBeVisible();
 await bus.getByRole("button",{name:"Cari alternatif satu transit"}).click();
 await expect(bus.getByRole("heading",{name:"Transit di Halte Transit Uji",exact:true})).toBeVisible();
 await expect(bus.getByRole("heading",{name:"1. Bus Pertama",exact:true})).toBeVisible();
 await expect(bus.getByRole("heading",{name:"2. Bus Kedua",exact:true})).toBeVisible();
 await expect(bus.getByRole("link",{name:"Lokasi halte"})).toHaveCount(4);
 await bus.getByLabel("Halte bus tujuan").fill("Baru");
 await expect(bus.getByRole("heading",{name:"Transit di Halte Transit Uji",exact:true})).toHaveCount(0);
});

test("LRT station timetable switches day and station and retries unavailable upstream",async({page})=>{
 let available=false;
 await page.route("**/api/lrt/schedule",route=>available?route.fulfill({json:{source:"https://lrtjabodebek.kai.id/jadwal-keberangkatan",retrieved_at:"2026-11-29T01:00:00Z",stations:{"Bekasi Barat":{biasa:["06:10"],libur:["07:20"]},"Cawang":{biasa:["06:30"],libur:["08:40"]}}}}):route.fulfill({status:503,json:{detail:"Unavailable"}}));
 await page.goto(base);
 await page.getByRole("button",{name:"LRT Jabodebek",exact:true}).click();
 const board=page.getByRole("region",{name:"Jadwal keberangkatan LRT"});
 await expect(board.getByText("Jadwal resmi belum dapat dimuat.")).toBeVisible();
 available=true;
 await board.getByRole("button",{name:"Coba lagi"}).click();
 await expect(board.getByText("06:10 WIB",{exact:true})).toBeVisible();
 await board.getByLabel("Jenis hari").selectOption("libur");
 await expect(board.getByText("07:20 WIB",{exact:true})).toBeVisible();
 await expect(board.getByText("06:10 WIB",{exact:true})).toHaveCount(0);
 await board.getByLabel("Stasiun LRT").selectOption("Cawang");
 await expect(board.getByText("08:40 WIB",{exact:true})).toBeVisible();
 await expect(board.getByText(/Arah kereta belum dipetakan/)).toBeVisible();
});


test("MRT normal interval guide follows Jakarta time and manually selected day",async({page})=>{
 await page.clock.install({time:new Date("2026-11-30T01:00:00Z")});
 await page.goto(base);
 await page.getByRole("button",{name:"MRT Jakarta",exact:true}).click();
 const guide=page.getByRole("region",{name:"Panduan interval MRT"});
 await expect(guide.getByRole("status")).toContainText("5 menit");
 await guide.getByLabel("Jenis hari MRT").selectOption("holiday");
 await expect(guide.getByRole("status")).toContainText("10 menit");
 await guide.getByLabel("Jenis hari MRT").selectOption("workday");
 await expect(guide.getByRole("status")).toContainText("5 menit");
 await expect(guide.getByText(/bukan countdown/)).toBeVisible();
 await page.clock.setSystemTime(new Date("2026-11-29T20:00:00Z"));
 await page.clock.fastForward(15000);
 await expect(guide.getByRole("status")).toContainText("Di luar jam operasional normal");
});


test("MRT first-last station board validates snapshot and switches station",async({page})=>{
 const ids=["lebak-bulus","fatmawati","cipete-raya","haji-nawi","blok-a","blok-m","asean","senayan","istora","bendungan-hilir","setiabudi","dukuh-atas","bundaran-hi"];
 const stations=ids.map((id,i)=>({id,name:"Stasiun "+id,source:"https://jakartamrt.co.id/layanan-pelanggan/stasiun/stasiun-"+(id==="bundaran-hi"?"bundaran-hi-bank-jakarta":id),status:id==="bundaran-hi"?"unavailable":"verified",directions:id==="bundaran-hi"?[]:[{toward:"Bundaran HI",first:i===0?"05:00":"05:10",last:"23:20"},{toward:"Lebak Bulus",first:"05:30",last:"23:40"}]}));
 let available=false;
 await page.route("**/mrt-schedule.json",route=>available?route.fulfill({json:{retrieved_at:"2026-11-29T01:00:00Z",stations}}):route.fulfill({status:503,body:"Unavailable"}));
 await page.goto(base);
 await page.getByRole("button",{name:"MRT Jakarta",exact:true}).click();
 const board=page.getByRole("region",{name:"Jadwal Ratangga per stasiun"});
 await expect(board.getByText("Snapshot jadwal MRT belum tersedia.")).toBeVisible();
 available=true;
 await board.getByRole("button",{name:"Coba lagi"}).click();
 await expect(board.getByText("Ratangga pertama: 05:00 WIB",{exact:true})).toBeVisible();
 await expect(board.getByRole("heading",{name:"Menuju Bundaran HI",exact:true})).toBeVisible();
 await board.getByLabel("Stasiun MRT").selectOption("1");
 await expect(board.getByText("Ratangga pertama: 05:10 WIB",{exact:true})).toBeVisible();
 await expect(board.getByText("Ratangga pertama: 05:00 WIB",{exact:true})).toHaveCount(0);
 await expect(board.getByRole("link",{name:"Sumber resmi stasiun"})).toHaveAttribute("href",stations[1].source);
 await expect(board.getByText("12 dari 13 stasiun memiliki jadwal terverifikasi.")).toBeVisible();
 await board.getByLabel("Stasiun MRT").selectOption("12");
 await expect(board.getByText(/Jadwal Bundaran HI belum tersedia dari sumber resmi/)).toBeVisible();
 await expect(board.getByText(/Ratangga pertama:/)).toHaveCount(0);
 await expect(board.getByText(/Ratangga terakhir:/)).toHaveCount(0);
 await expect(board.getByRole("link",{name:"Sumber resmi stasiun"})).toHaveAttribute("href",stations[12].source);
 await board.getByLabel("Stasiun MRT").selectOption("0");
 await expect(board.getByText("Ratangga pertama: 05:00 WIB",{exact:true})).toBeVisible();
});

test("MRT snapshot rejects unapproved missing station and fabricated fallback times",async()=>{
 const {isMrtSnapshot,mrtStationIds,unavailableMrtSource}=await import("../src/lib/mrtSnapshot");
 const baseSnapshot={retrieved_at:"2026-11-29T01:00:00Z",stations:mrtStationIds.map(id=>({id,name:id,source:id==="bundaran-hi"?unavailableMrtSource:"https://jakartamrt.co.id/layanan-pelanggan/stasiun/stasiun-"+id,status:id==="bundaran-hi"?"unavailable":"verified",directions:id==="bundaran-hi"?[]:[{toward:"Lebak Bulus",first:"05:00",last:"23:00"}]}))};
 expect(isMrtSnapshot(baseSnapshot)).toBe(true);
 const clone=()=>structuredClone(baseSnapshot);
 const unapproved=clone();unapproved.stations[0].status="unavailable";unapproved.stations[0].directions=[];expect(isMrtSnapshot(unapproved)).toBe(false);
 const fabricated=clone();fabricated.stations[12].directions=[{toward:"Lebak Bulus",first:"05:00",last:"23:00"}];expect(isMrtSnapshot(fabricated)).toBe(false);
 const duplicate=clone();duplicate.stations[1]=duplicate.stations[0];expect(isMrtSnapshot(duplicate)).toBe(false);
 const spoof=clone();spoof.stations[0].source="https://jakartamrt.co.id.evil.test/layanan-pelanggan/stasiun/stasiun-lebak-bulus";expect(isMrtSnapshot(spoof)).toBe(false);
 const badTime=clone();badTime.stations[0].directions[0].first="25:00";expect(isMrtSnapshot(badTime)).toBe(false);
});
