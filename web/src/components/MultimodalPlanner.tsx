"use client";
import { useState, useEffect } from "react";
import { lrtFare } from "@/lib/lrtFare";
import { mrtFare } from "@/lib/mrtFare";
import { BusAlternatives } from "@/components/BusAlternatives";
import { multiStations, multiRoute, multiSources } from "@/lib/multimodal";
const colors={"KRL":"#2563eb","MRT":"#7c3aed","LRT":"#ea580c","Jalan kaki":"#64748b"};
const stations=Object.entries(multiStations).sort((a,b)=>a[1].localeCompare(b[1],"id"));
export function MultimodalPlanner({onBudget,initialRoute}:{onBudget?:(amount:number)=>void;initialRoute?:{from:string;to:string}}={}){
 const [from,setFrom]=useState(initialRoute?.from??"");const [to,setTo]=useState(initialRoute?.to??"");
 const [q1,setQ1]=useState("");const [q2,setQ2]=useState("");
 const [result,setResult]=useState<{from:string;to:string}|null>(initialRoute??null);
 const [error,setError]=useState("");
 const [manualFares,setManualFares]=useState<Record<number,string>>({});
 const [peak,setPeak]=useState(true);
 const [hydrated,setHydrated]=useState(false);
 const [guideStep,setGuideStep]=useState<number|null>(null);
 useEffect(()=>setHydrated(true),[]);
 const legs=result?multiRoute(result.from,result.to):null;
 const blocks: {mode:string;from:string;to:string}[]=[];
 for(const l of legs??[]){const last=blocks[blocks.length-1];if(last&&last.mode===l.mode&&last.to===l.from&&l.mode!=="Jalan kaki")last.to=l.to;else blocks.push({mode:l.mode,from:l.from,to:l.to});}
 const fares=blocks.filter(l=>l.mode!=="Jalan kaki").map(l=>({ ...l, price:l.mode==="MRT"?mrtFare(l.from,l.to):l.mode==="LRT"?lrtFare(l.from,l.to):null}));
 const amounts=fares.map((f,i)=>{const manual=manualFares[i];if(manual!==undefined&&manual.trim()!==""){const n=Number(manual);return Number.isSafeInteger(n)&&n>=0?n:null;}return typeof f.price==="number"?f.price:f.price?peak?f.price.peak:f.price.offPeak:null;});
 const knownTotal=amounts.reduce<number>((sum,n)=>sum+(n??0),0);
 const complete=amounts.length>0&&amounts.every(n=>n!==null)&&Number.isSafeInteger(knownTotal);
 const rupiah=(n:number)=>"Rp"+n.toLocaleString("id-ID");
 const normalize=(v:string)=>v.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g,"");
 const matches=(name:string,q:string)=>normalize(name).includes(normalize(q.replace(/^stasiun\s+/i,"")));
 const field=(label:string,q:string,setQ:(v:string)=>void,value:string,setValue:(v:string)=>void)=><label style={{display:"block",margin:"12px 0"}}>{label}<input disabled={!hydrated} aria-label={"Cari "+label} placeholder="Ketik nama atau moda stasiun" value={q} onChange={e=>setQ(e.target.value)} style={{display:"block",width:"100%",padding:10,border:"1px solid #94a3b8",borderRadius:8,background:"transparent",color:"inherit",margin:"6px 0"}}/><select disabled={!hydrated} aria-label={label} required value={value} onChange={e=>setValue(e.target.value)} style={{width:"100%"}}><option value="">Pilih stasiun</option>{stations.filter(([id,n])=>id===value||matches(n,q)).map(([id,n])=><option key={id} value={id}>{n}</option>)}</select></label>;
 return <section className="tk-card"><h2>Rute antarmoda</h2><p className="tk-muted">Gabungkan KRL, MRT Jakarta dan LRT Jabodebek. Rute berdasarkan jaringan, bukan jadwal atau waktu tempuh terkonfirmasi. Bus belum masuk algoritma ini.</p>
 <form onSubmit={e=>{e.preventDefault();if(!from||!to||from===to){setError("Pilih dua stasiun berbeda.");return;}setError("");setManualFares({});setGuideStep(null);setResult({from,to});}}>
 {field("Stasiun asal",q1,setQ1,from,setFrom)}
 <button type="button" disabled={!hydrated} onClick={()=>{setFrom(to);setTo(from);setQ1("");setQ2("");}}>Tukar asal dan tujuan</button>
 {field("Stasiun tujuan",q2,setQ2,to,setTo)}
 <button type="submit" disabled={!hydrated} className="tk-primary">Cari rute antarmoda</button></form>
 {error&&<p role="status">{error}</p>}
 {result&&<div aria-live="polite"><h3>{multiStations[result.from]} → {multiStations[result.to]}</h3>
 {!legs?<p>Rute belum tersedia dalam jaringan ini.</p>:<>
 <p>{legs.filter(l=>l.mode!=="Jalan kaki").length} segmen kereta · {legs.filter(l=>l.mode==="Jalan kaki").length} perpindahan jalan kaki</p>
 <section className="tk-card" aria-label="Panduan perjalanan interaktif">
 {guideStep===null?<button className="tk-primary" type="button" onClick={()=>setGuideStep(0)}>Mulai panduan perjalanan</button>:guideStep>=legs.length?<><h3>Tiba di stasiun tujuan</h3><p>Anda telah menandai semua langkah selesai. Pastikan lokasi Anda sesuai dengan tujuan perjalanan.</p><button type="button" onClick={()=>setGuideStep(null)}>Tutup panduan</button></>:<><p className="tk-muted">Langkah {guideStep+1} dari {legs.length} · Panduan manual</p><progress value={guideStep+1} max={legs.length}/><h3>{legs[guideStep].mode==="Jalan kaki"?"Pindah ke "+multiStations[legs[guideStep].to]:"Naik "+legs[guideStep].mode+" dari "+multiStations[legs[guideStep].from]}</h3><p>{legs[guideStep].mode==="Jalan kaki"?"Ikuti petunjuk integrasi di lokasi.":("Lin "+legs[guideStep].line+(legs[guideStep].toward?" · arah "+multiStations[legs[guideStep].toward]:"")+". Turun di "+multiStations[legs[guideStep].to]+".")}</p><p className="tk-muted">Tidak melacak posisi kereta atau kemajuan otomatis. Periksa papan petunjuk dan konfirmasi sebelum melanjutkan.</p><button type="button" className="tk-primary" onClick={()=>setGuideStep(n=>(n??0)+1)}>Langkah selesai</button><button type="button" disabled={guideStep===0} onClick={()=>setGuideStep(n=>Math.max(0,(n??0)-1))}>Langkah sebelumnya</button><button type="button" onClick={()=>setGuideStep(null)}>Akhiri panduan</button></>}
 </section>
 {legs.map((l,i)=><article key={i} className="tk-place" style={{borderLeft:"4px solid "+colors[l.mode],paddingLeft:12}}><strong>{i+1}. {l.mode} · {l.line}</strong><p>{multiStations[l.from]} → {multiStations[l.to]}</p>{l.toward&&<p>Arah jaringan: {multiStations[l.toward]}</p>}{l.mode==="Jalan kaki"?<p>Ikuti petunjuk integrasi, keluar dan masuk area berbayar bila diperlukan.</p>:<details><summary>{l.stops.length-1} pemberhentian jaringan</summary><ol>{l.stops.map(id=><li key={id}>{multiStations[id]}</li>)}</ol></details>}</article>)}
 <section className="tk-card" aria-label="Diagram jaringan perjalanan"><h3>Peta skematis perjalanan</h3><p className="tk-muted">Diagram urutan perjalanan, bukan peta geografis atau posisi GPS. Pilih pemberhentian untuk membuka rinciannya.</p><ol style={{listStyle:"none",padding:0,margin:0}}>{legs.map((l,i)=><li key={i} style={{borderLeft:"4px solid "+colors[l.mode],padding:"8px 12px",marginLeft:8}}><details><summary><strong>{multiStations[l.from]} → {multiStations[l.to]}</strong> · {l.mode}</summary><ol>{l.stops.map((id,j)=><li key={id+":"+j}>{multiStations[id]}</li>)}</ol></details></li>)}</ol><p className="tk-muted">Total pemberhentian jaringan: {legs.filter(l=>l.mode!=="Jalan kaki").reduce((sum,l)=>sum+l.stops.length-1,0)} · Segmen naik kendaraan: {legs.filter(l=>l.mode!=="Jalan kaki").length}</p></section>
 <h3>Estimasi biaya per operator</h3>{fares.some(f=>f.mode==="LRT")&&<label>Jenis tarif LRT<select value={peak?"peak":"off"} onChange={e=>setPeak(e.target.value==="peak")}><option value="peak">Jam sibuk (estimasi konservatif)</option><option value="off">Di luar jam sibuk</option></select></label>}{fares.map((f,i)=><div className="tk-place" key={i}><strong>{f.mode} · {multiStations[f.from]} → {multiStations[f.to]}</strong><p>{typeof f.price==="number"?"Rp"+f.price.toLocaleString("id-ID"):f.price?"Jam sibuk Rp"+f.price.peak.toLocaleString("id-ID")+" · Di luar jam sibuk Rp"+f.price.offPeak.toLocaleString("id-ID"):"Tarif belum tersedia otomatis; cek operator."}</p><label>{f.price===null?"Masukkan estimasi tarif (Rp)":"Koreksi estimasi tarif bila diperlukan (Rp)"}<input type="number" min="0" step="1" inputMode="numeric" value={manualFares[i]??""} onChange={e=>setManualFares(prev=>({...prev,[i]:e.target.value}))} placeholder={amounts[i]===null?"Isi dari sumber operator":String(amounts[i])}/></label></div>)}
 <div className="tk-balance-result" role="status"><small>{complete?"Estimasi total sekali jalan":"Subtotal tarif yang diketahui (belum lengkap)"}</small><strong>{rupiah(knownTotal)}</strong>{!complete&&<p>Lengkapi tarif yang belum tersedia. Subtotal bukan total perjalanan.</p>}{complete&&onBudget&&<button type="button" className="tk-primary" onClick={()=>onBudget(knownTotal)}>Cek kecukupan saldo</button>}<p>Estimasi saja; tidak termasuk saldo minimum, biaya tambahan atau tarif integrasi. Tidak ada pemotongan saldo otomatis.</p></div><p className="tk-muted">Estimasi MRT dan LRT menggunakan tabel lokal yang perlu dikonfirmasi pada kanal resmi, dengan asumsi transit dalam jaringan yang sama tidak keluar area berbayar. Pilih kategori tarif LRT berdasarkan jadwal dan ketentuan operator pada tanggal perjalanan. Tarif integrasi, promo dan perubahan kebijakan dapat berbeda. Periksa jadwal masing-masing operator.</p><a href="https://lrtjabodebek.kai.id/informasi-tarif" target="_blank" rel="noreferrer">Tabel tarif LRT resmi</a></>}
 <BusAlternatives from={result.from} to={result.to}/></div>}
 <p><a href="https://www.jakartamrt.co.id/id/tarif-mrt-jakarta" target="_blank" rel="noreferrer">Tabel tarif MRT</a> · <a href={multiSources.MRT} target="_blank" rel="noreferrer">Referensi MRT</a> · <a href={multiSources.LRT} target="_blank" rel="noreferrer">Referensi LRT</a> · <a href={multiSources.dukuh} target="_blank" rel="noreferrer">Integrasi Dukuh Atas</a> · <a href={multiSources.cikoko} target="_blank" rel="noreferrer">Integrasi Cikoko</a></p>
 </section>;
}
