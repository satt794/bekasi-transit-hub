import {test,expect} from "@playwright/test";

const sources=[
 {mode:"MRT",url:"https://jakartamrt.co.id/layanan-pelanggan/stasiun/stasiun-lebak-bulus"},
 {mode:"LRT",url:"https://lrtjabodebek.kai.id/jadwal-keberangkatan"}
];

for(const source of sources){
 test(source.mode+" official timetable source inspection",async({page})=>{
  test.setTimeout(90000);
  const network=new Set<string>();
  page.on("response",response=>{
   const url=new URL(response.url());
   if((url.hostname==="jakartamrt.co.id"||url.hostname.endsWith(".jakartamrt.co.id"))&&["xhr","fetch"].includes(response.request().resourceType())){
    network.add(response.status()+" "+url.origin+url.pathname);
   }
  });
  const response=await page.goto(source.url,{waitUntil:"domcontentloaded",timeout:45000});
  expect(response?.ok()).toBeTruthy();
  try {
   await page.waitForFunction(()=>document.querySelectorAll("select,table,[role=combobox]").length>0,{},{timeout:30000});
  } catch(error) {
   console.log("Official source diagnostic",source.mode,JSON.stringify({url:page.url(),title:await page.title(),headings:await page.locator("h1,h2,h3,h4,h5").allTextContents(),visibleText:(await page.locator("body").innerText()).slice(0,1800),network:[...network].slice(0,80)}));
   throw error;
  }
  console.log("Official source network",source.mode,JSON.stringify([...network].slice(0,80)));
  const structure=await page.evaluate(()=>{
   const clean=(s:string|null|undefined)=>(s||"").replace(/\s+/g," ").trim().slice(0,180);
   return {
    title:document.title,
    controls:[...document.querySelectorAll("select,[role=combobox]")].slice(0,20).map(el=>({
     id:el.id,name:el.getAttribute("name"),label:el.getAttribute("aria-label"),
     options:[...el.querySelectorAll("option")].slice(0,60).map(o=>({value:o.value,label:clean(o.textContent)}))
    })),
    tables:[...document.querySelectorAll("table")].slice(0,100).map(t=>({
     id:t.id,container:t.parentElement?.id,group:t.parentElement?.parentElement?.id,
     heading:clean(t.parentElement?.querySelector("h1,h2,h3,h4,h5")?.textContent),
     caption:clean(t.caption?.textContent),
     rows:t.rows.length,firstRow:clean(t.rows[0]?.textContent),
     sampleRows:[...t.rows].slice(0,4).map(row=>[...row.cells].map(c=>({text:clean(c.textContent),colSpan:c.colSpan,rowSpan:c.rowSpan})))
    })),
    headings:[...document.querySelectorAll("h1,h2,h3,h4,h5")].slice(0,140).map(h=>({text:clean(h.textContent),container:h.parentElement?.id}))
   };
  });
  if(source.mode==="MRT"){
   const scheduleHeading=page.getByRole("heading",{name:"Jadwal Ratangga",exact:true});
   await expect(scheduleHeading).toBeVisible({timeout:20000});
   const section=await scheduleHeading.evaluate(h=>{
    let node=h.parentElement;
    for(let i=0;i<4&&node;i++,node=node.parentElement){
     const text=node.innerText.trim();
     if(text.length>h.textContent!.trim().length+30){
      return {text:text.slice(0,2500),controls:[...node.querySelectorAll("button,select,[role=combobox],a")].slice(0,30).map(el=>({tag:el.tagName,text:(el.textContent||"").trim().slice(0,100),href:el.tagName==="A"?el.getAttribute("href"):null}))};
     }
    }
    return null;
   });
   console.log("Official MRT schedule section",JSON.stringify(section));
   const links=await page.evaluate(()=>[...new Set([...document.querySelectorAll("a[href]")].map(a=>a.getAttribute("href")||"").filter(h=>h.includes("/layanan-pelanggan/stasiun/")))]);
   console.log("Official MRT station links",JSON.stringify(links));
   expect(section?.text).toMatch(/Ratangga Awal\s+\d{2}:\d{2} WIB/);
   expect(section?.text).toMatch(/Ratangga Akhir\s+\d{2}:\d{2} WIB/);
  }
  console.log("Official source structure",source.mode,JSON.stringify(structure));
  expect(structure.controls.length+structure.tables.length).toBeGreaterThan(0);
 });
}
