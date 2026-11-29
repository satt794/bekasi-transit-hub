import {test,expect} from "@playwright/test";

const sources=[
 {mode:"MRT",url:"https://jakartamrt.co.id/id/jadwal-keberangkatan-mrt"},
 {mode:"LRT",url:"https://lrtjabodebek.kai.id/jadwal-keberangkatan"}
];

for(const source of sources){
 test(source.mode+" official timetable source inspection",async({page})=>{
  test.setTimeout(90000);
  const response=await page.goto(source.url,{waitUntil:"domcontentloaded",timeout:45000});
  expect(response?.ok()).toBeTruthy();
  await page.waitForFunction(()=>document.querySelectorAll("select,table,[role=combobox]").length>0,{},{timeout:30000});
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
  console.log("Official source structure",source.mode,JSON.stringify(structure));
  expect(structure.controls.length+structure.tables.length).toBeGreaterThan(0);
 });
}
