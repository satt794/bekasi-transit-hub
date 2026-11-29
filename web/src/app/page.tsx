"use client";
import { memo, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
const CardBalance=dynamic(()=>import("@/components/CardBalance").then(m=>m.CardBalance),{loading:()=> <p role="status">Memuat fitur…</p>});
import { CrowdGuide } from "@/components/CrowdGuide";
import { multiStations } from "@/lib/multimodal";
const MultimodalPlanner=dynamic(()=>import("@/components/MultimodalPlanner").then(m=>m.MultimodalPlanner),{loading:()=> <p role="status">Memuat fitur…</p>});
const JourneyAccess=dynamic(()=>import("@/components/JourneyAccess").then(m=>m.JourneyAccess),{loading:()=> <p role="status">Memuat fitur…</p>});
const FareGuide=dynamic(()=>import("@/components/FareGuide").then(m=>m.FareGuide),{loading:()=> <p role="status">Memuat fitur…</p>});
import { JourneyShortcuts, rememberJourney } from "@/components/JourneyShortcuts";
import { networkStations, suggestRoute, stationNames, networkSources } from "@/lib/network";
const ConnectedJourney=dynamic(()=>import("@/components/ConnectedJourney").then(m=>m.ConnectedJourney),{loading:()=> <p role="status">Memuat fitur…</p>});
const NearbyTransit=dynamic(()=>import("@/components/NearbyTransit").then(m=>m.NearbyTransit),{loading:()=> <p role="status">Memuat transportasi sekitar…</p>});
import { ThemeToggle } from "@/components/ThemeToggle";
const DepartureBoard=dynamic(()=>import("@/components/DepartureBoard").then(m=>m.DepartureBoard),{loading:()=> <p role="status">Memuat fitur…</p>});
const StationSummary=dynamic(()=>import("@/components/StationSummary").then(m=>m.StationSummary),{loading:()=> <p role="status">Memuat fitur…</p>});
const TrainModal=dynamic(()=>import("@/components/TrainModal").then(m=>m.TrainModal),{loading:()=> <p role="status">Memuat fitur…</p>});
const TransjakartaModal=dynamic(()=>import("@/components/TransjakartaModal").then(m=>m.TransjakartaModal),{loading:()=> <p role="status">Memuat fitur…</p>});
const MrtStationSchedule=dynamic(()=>import("@/components/MrtStationSchedule").then(m=>m.MrtStationSchedule),{loading:()=> <p role="status">Memuat jadwal MRT…</p>});
const MrtServiceGuide=dynamic(()=>import("@/components/MrtServiceGuide").then(m=>m.MrtServiceGuide),{loading:()=> <p role="status">Memuat pola operasi MRT…</p>});
const LrtSchedule=dynamic(()=>import("@/components/LrtSchedule").then(m=>m.LrtSchedule),{loading:()=> <p role="status">Memuat jadwal LRT…</p>});
const BusJourney=dynamic(()=>import("@/components/BusJourney").then(m=>m.BusJourney),{loading:()=> <p role="status">Memuat pencarian bus…</p>});
const TransjakartaSection=dynamic(()=>import("@/components/TransjakartaSection").then(m=>m.TransjakartaSection),{loading:()=> <p role="status">Memuat fitur…</p>});
import { endpoints, type Departure, type DeparturesResponse, type StationsResponse, type TransjakartaRoute, type TripsResponse } from "@/lib/api";
import { BEKASI_STATIONS } from "@/lib/stations";
import { useApi } from "@/hooks/useApi";
import { useNow } from "@/hooks/useNow";
import { formatClock, formatClockSeconds, formatDuration } from "@/lib/time";
import type { ReactNode, ComponentProps } from "react";
type Tab="Beranda"|"Rute"|"Sekitar"|"Panduan"|"KRL"|"Bus"|"MRT"|"LRT"|"Tarif"|"Antarmoda"|"Saldo";
const Icon=memo(function Icon({name}:{name:string}){
 const paths:Record<string,ReactNode>={
 wallet:<><rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 8V6a3 3 0 0 1 3-3h11M21 11h-6a2.5 2.5 0 0 0 0 5h6M16 13.5h.01"/></>,
 train:<><rect x="5" y="3" width="14" height="16" rx="4"/><path d="M5 11h14M9 19l-3 3m9-3 3 3M9 15h.01M15 15h.01"/></>,
 bus:<><rect x="4" y="3" width="16" height="16" rx="3"/><path d="M4 11h16M7 19v3m10-3v3M8 15h.01M16 15h.01"/></>,
 home:<><path d="m3 10 9-7 9 7v11H3zM9 21v-8h6v8"/></>,
 route:<><circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M7 5h9a4 4 0 0 1 0 8H8a3 3 0 0 0 0 6h9"/></>,
 map:<><path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
 book:<><path d="M12 5v16M3 3c4-1 7 0 9 2 2-2 5-3 9-2v16c-4-1-7 0-9 2-2-2-5-3-9-2z"/></>,
 search:<><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></>,
 swap:<path d="M8 3v18m-4-4 4 4 4-4M16 21V3m-4 4 4-4 4 4"/>,
 dot:<><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/></>};
 return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]||paths.train}</svg>;
});
let wibDate:Intl.DateTimeFormat|undefined;
function formatHeaderDate(now:number){return (wibDate??=new Intl.DateTimeFormat("id-ID",{timeZone:"Asia/Jakarta",weekday:"long",day:"numeric",month:"long",year:"numeric"})).format(now);}
const guides=["Pilih stasiun asal dan tujuan pada menu Rute.","Periksa tujuan akhir kereta dan informasi keberangkatan. Siapkan metode pembayaran yang diterima operator.","Ikuti papan petunjuk dan konfirmasi peron kepada petugas. Jangan mengandalkan perkiraan peron.","Jika perlu berganti kereta, ikuti petunjuk transit dan periksa arah kereta berikutnya.","Setelah tiba, gunakan menu Sekitar untuk mencari halte atau patokan penjemputan."];

function LiveSchedule({station,summary,loading,data,error,expanded,onToggleExpanded,onSelectTrain,onRetry}:Omit<ComponentProps<typeof DepartureBoard>,"now"> & {station:ComponentProps<typeof StationSummary>["station"];summary:ComponentProps<typeof StationSummary>["summary"]}){
 const now=useNow();return <><StationSummary station={station} summary={summary} loading={loading} now={now}/><DepartureBoard data={data} loading={loading} error={error} now={now} expanded={expanded} onToggleExpanded={onToggleExpanded} onSelectTrain={onSelectTrain} onRetry={onRetry}/></>;
}
function LiveTrainModal({train,onClose}:Pick<ComponentProps<typeof TrainModal>,"train"|"onClose">){const now=useNow();return <TrainModal train={train} now={now} onClose={onClose}/>;}
function LiveCrowdGuide(){return <CrowdGuide now={useNow(60000)}/>;}
function HeaderClock(){
 const now=useNow();
 const minuteNow=now===null?null:Math.floor(now/60000)*60000;
 // WIB is UTC+7 year-round. Avoid another Intl formatter on cold startup.
 const local=useMemo(()=>minuteNow===null?null:new Date(minuteNow+7*60*60*1000),[minuteNow]);
 const dayKey=local===null?null:Math.floor(local.getTime()/86400000);
 const dateLabel=useMemo(()=>dayKey===null?"Waktu Jakarta":formatHeaderDate(dayKey*86400000),[dayKey]);
 const minute=local===null?-1:local.getUTCHours()*60+local.getUTCMinutes();const weekday=local!==null&&local.getUTCDay()>=1&&local.getUTCDay()<=5;const crowdLabel=now===null?"Memuat waktu":!weekday?"Akhir pekan":minute>=330&&minute<450?"Jam sibuk acuan (pagi)":minute>=960&&minute<1080?"Jam sibuk acuan (sore)":"Di luar jam sibuk acuan";
 return <div style={{display:"flex",alignItems:"center",gap:9,border:"1px solid #ffffff40",borderRadius:12,padding:"7px 11px",background:"#ffffff12",color:"#fff"}}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><div><div style={{fontSize:17,fontWeight:700,fontVariantNumeric:"tabular-nums",whiteSpace:"nowrap",lineHeight:1.2}}><time dateTime={now===null?undefined:new Date(now).toISOString()}>{now===null?"--:--:--":formatClockSeconds(now)}</time> <span style={{fontSize:10,fontWeight:500}}>WIB</span></div><div style={{fontSize:10,opacity:.9}}>{dateLabel}</div><div className="tk-clock-status" title="Pola hari kerja, bukan kondisi lalu lintas aktual">{crowdLabel}</div></div></div>;
}
export default function DashboardPage(){
 const [tab,setTab]=useState<Tab>("Beranda");
 const [multiSeed,setMultiSeed]=useState<{from:string;to:string}|undefined>(undefined);
 const [journeyBudget,setJourneyBudget]=useState<number|undefined>(undefined);
 const [hydrated,setHydrated]=useState(false);
 useEffect(()=>setHydrated(true),[]);
 const [selection,setSelection]=useState({origin:"",destination:""});const {origin,destination}=selection;
 const setOrigin=(origin:string)=>setSelection(prev=>({...prev,origin}));const setDestination=(destination:string)=>setSelection(prev=>({...prev,destination}));
 const [originFilter,setOriginFilter]=useState("");const [destinationFilter,setDestinationFilter]=useState("");
 const [query,setQuery]=useState<{from:string;to:string}|null>(null);
 const [stationId,setStationId]=useState("BKS");
 const [expanded,setExpanded]=useState(false);
 const [train,setTrain]=useState<Departure|null>(null);
 const [bus,setBus]=useState<TransjakartaRoute|null>(null);
 const [step,setStep]=useState(0);
 const [notice,setNotice]=useState("");
 useEffect(()=>{const p=new URLSearchParams(window.location.search);const from=p.get("from")||"",to=p.get("to")||"";if(Object.prototype.hasOwnProperty.call(multiStations,from)&&Object.prototype.hasOwnProperty.call(multiStations,to)&&from!==to){setSelection({origin:from,destination:to});const cross=[from,to].some(id=>id.startsWith("MRT:")||id.startsWith("LRT:"));if(cross){setMultiSeed({from,to});setTab("Antarmoda");}else{setQuery({from,to});setTab("Rute");}}},[]);
 const stations=useApi<StationsResponse>(tab==="KRL"||tab==="Bus"||tab==="Rute"?endpoints.stations():null);
 const all=useMemo(()=>networkStations(stations.data?.all??BEKASI_STATIONS),[stations.data]);
 const schedule=useApi<DeparturesResponse>(tab==="KRL"?endpoints.departures(stationId,expanded?16:8):null,15000);
 const trips=useApi<TripsResponse>(tab==="Rute"&&query?endpoints.trips(query.from,query.to,8):null,30000);
 const suggested=useMemo(()=>query?suggestRoute(query.from,query.to):null,[query]);
 const station=schedule.data?.station||all.find(s=>s.id===stationId)||BEKASI_STATIONS[1];
 function go(t:Tab){setTab(t);setNotice("");window.scrollTo({top:0,behavior:"instant"});}
 function openJourney(from:string,to:string){if(!from||!to||from===to||!Object.prototype.hasOwnProperty.call(multiStations,from)||!Object.prototype.hasOwnProperty.call(multiStations,to))return;setSelection({origin:from,destination:to});setOriginFilter("");setDestinationFilter("");const cross=[from,to].some(id=>id.startsWith("MRT:")||id.startsWith("LRT:"));setQuery(cross?null:{from,to});if(cross)setMultiSeed({from,to});const url=new URL(window.location.href);url.searchParams.set("from",from);url.searchParams.set("to",to);window.history.replaceState(null,"",url);rememberJourney({from,to});go(cross?"Antarmoda":"Rute");}
 function search(){if(!origin||!destination||origin===destination){setNotice("Pilih dua stasiun yang berbeda.");return;}openJourney(origin,destination);}
 const normalize=(v:string)=>v.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g,"");
 const matchStation=(s:{id:string;name:string},filter:string,selected:string)=>s.id===selected||normalize(s.name+" "+s.id).includes(normalize(filter.replace(/^stasiun\s+/i,"")));
 const plannerStations=useMemo(()=>[...all,...Object.entries(multiStations).filter(([id])=>id.startsWith("MRT:")||id.startsWith("LRT:")).map(([id,name])=>({id,name}))],[all]);
 const originMatches=useMemo(()=>originFilter.trim()?plannerStations.filter(s=>matchStation(s,originFilter,"")):plannerStations,[plannerStations,originFilter]);
 const destinationMatches=useMemo(()=>destinationFilter.trim()?plannerStations.filter(s=>matchStation(s,destinationFilter,"")):plannerStations,[plannerStations,destinationFilter]);
 const originOptions=useMemo(()=>origin&&!originMatches.some(s=>s.id===origin)?plannerStations.filter(s=>s.id===origin).concat(originMatches):originMatches,[plannerStations,originMatches,origin]);
 const destinationOptions=useMemo(()=>destination&&!destinationMatches.some(s=>s.id===destination)?plannerStations.filter(s=>s.id===destination).concat(destinationMatches):destinationMatches,[plannerStations,destinationMatches,destination]);
 const originOptionNodes=useMemo(()=>originOptions.map(s=><option value={s.id} key={s.id}>{s.name} ({s.id})</option>),[originOptions]);
 const destinationOptionNodes=useMemo(()=>destinationOptions.map(s=><option value={s.id} key={s.id}>{s.name} ({s.id})</option>),[destinationOptions]);
 const planner=<form className="tk-card tk-planner" onSubmit={e=>{e.preventDefault();search();}}>
 <h2><Icon name="route"/> Rencanakan perjalanan</h2><p className="tk-muted">Cari stasiun KRL, MRT atau LRT dalam satu pencarian. Pilihan bus tersedia sebagai informasi tambahan, belum sebagai rute otomatis.</p><button type="button" className="tk-locate-link" onClick={()=>go("Sekitar")}><Icon name="map"/> Cari stasiun dari lokasi saya</button>
 <input disabled={!hydrated} aria-label="Cari stasiun asal" placeholder="Berangkat dari? (nama stasiun)" value={originFilter} onChange={e=>{setOriginFilter(e.target.value);setOrigin("");}} style={{width:"100%",padding:10,border:"1px solid var(--border, #cbd5e1)",borderRadius:10,background:"transparent",color:"inherit"}}/>
 {originFilter.trim()&&<div className="tk-station-suggestions" aria-label="Saran stasiun asal">{originMatches.length?originMatches.slice(0,5).map(s=><button type="button" key={s.id} onClick={()=>{setOrigin(s.id);setOriginFilter("");}}>{s.name} <small>{s.id}</small></button>):<p className="tk-muted" role="status">Stasiun tidak ditemukan. Coba nama yang lebih pendek.</p>}</div>}
 <label className="tk-field"><span className="tk-origin"><Icon name="dot"/></span><span>Berangkat dari<select required disabled={!hydrated} value={origin} onChange={e=>{setOrigin(e.target.value);setOriginFilter("");}}><option value="">Pilih stasiun awal</option>{originOptionNodes}</select></span></label>
 <button type="button" className="tk-swap" disabled={!hydrated} aria-label="Tukar asal dan tujuan" onClick={()=>{setSelection(prev=>({origin:prev.destination,destination:prev.origin}));setOriginFilter("");setDestinationFilter("");}}><Icon name="swap"/></button>
 <input disabled={!hydrated} aria-label="Cari stasiun tujuan" placeholder="Mau ke mana? (nama stasiun)" value={destinationFilter} onChange={e=>{setDestinationFilter(e.target.value);setDestination("");}} style={{width:"100%",padding:10,border:"1px solid var(--border, #cbd5e1)",borderRadius:10,background:"transparent",color:"inherit"}}/>
 {destinationFilter.trim()&&<div className="tk-station-suggestions" aria-label="Saran stasiun tujuan">{destinationMatches.length?destinationMatches.slice(0,5).map(s=><button type="button" key={s.id} onClick={()=>{setDestination(s.id);setDestinationFilter("");}}>{s.name} <small>{s.id}</small></button>):<p className="tk-muted" role="status">Stasiun tidak ditemukan. Coba nama yang lebih pendek.</p>}</div>}
 <label className="tk-field"><span className="tk-dest"><Icon name="map"/></span><span>Tujuan perjalanan<select required disabled={!hydrated} value={destination} onChange={e=>{setDestination(e.target.value);setDestinationFilter("");}}><option value="">Pilih stasiun tujuan</option>{destinationOptionNodes}</select></span></label>
 {stations.error&&<p className="tk-muted">API stasiun belum tersedia. Menampilkan direktori jaringan lokal; jadwal mungkin tidak tersedia.</p>}
 <button className="tk-primary" disabled={!hydrated} type="submit"><Icon name="search"/> Cari perjalanan</button>
 {notice&&<p role="status">{notice}</p>}
 </form>;
 return <div className="tk-shell">
 <header className="tk-header"><div className="tk-headerinner"><div className="tk-brand"><Icon name="train"/><strong>TransitKita</strong><nav className="tk-nav" aria-label="Navigasi utama">{([{n:"Beranda",i:"home"},{n:"Rute",i:"route"},{n:"Sekitar",i:"map"},{n:"Panduan",i:"book"}] as const).map(t=><button key={t.n} aria-current={(tab===t.n||(t.n==="Rute"&&["Antarmoda","KRL","Bus","MRT","LRT"].includes(tab))||(t.n==="Beranda"&&["Saldo","Tarif"].includes(tab)))?"page":undefined} onClick={()=>go(t.n)}><Icon name={t.i}/>{t.n}</button>)}</nav><div className="tk-theme"><ThemeToggle/></div></div><div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap",marginTop:12}}><p style={{margin:0}}>Jelajahi Jabodetabek</p><HeaderClock/></div><h1>{tab==="Beranda"?"Mau ke mana hari ini?":tab==="Sekitar"?"Transportasi di sekitar":tab==="Panduan"?"Panduan perjalanan":tab==="KRL"?"Jadwal KRL":tab==="Bus"?"Informasi bus":tab==="MRT"?"MRT Jakarta":tab==="LRT"?"LRT Jabodebek":tab==="Tarif"?"Tarif dan pembayaran":tab==="Antarmoda"?"Rute antarmoda":tab==="Saldo"?"Cek saldo terakhir":"Cari rute perjalanan"}</h1><small>Temukan perjalananmu tanpa ribet.</small></div></header>
 <main className="tk-main" data-view={tab}>
 {tab==="Beranda"&&<div className="tk-home-layout"><div className="tk-home-left">{planner}<section className="tk-quick"><div className="tk-quick-heading"><h2>Akses cepat</h2><small>Siapkan perjalananmu</small></div><div className="tk-quick-grid">{([{tab:"Saldo",icon:"wallet",title:"Cek saldo terakhir",desc:"Hitung sisa saldo"},{tab:"Antarmoda",icon:"route",title:"Rute antarmoda",desc:"KRL, MRT & LRT"},{tab:"Tarif",icon:"book",title:"Tarif perjalanan",desc:"Cek biaya & pembayaran"},{tab:"Sekitar",icon:"map",title:"Transportasi sekitar",desc:"Cari halte & stasiun"}] as const).map(a=><button type="button" key={a.tab} onClick={()=>go(a.tab)}><span className="tk-quick-icon"><Icon name={a.icon}/></span><span><strong>{a.title}</strong><small>{a.desc}</small></span><span aria-hidden="true" className="tk-quick-chevron">›</span></button>)}</div></section><section className="tk-mode-section"><div className="tk-sectionhead"><h2>Pilih transportasi</h2><button onClick={()=>go("KRL")}>Lihat jadwal</button></div><div className="tk-modes">{([{n:"KRL",i:"train",c:"rail",logo:"/operators/krl.svg"},{n:"Bus",i:"bus",c:"bus",logo:"/operators/tj.svg"},{n:"MRT",i:"train",c:"mrt",logo:"/operators/mrt.svg"},{n:"LRT",i:"train",c:"lrt",logo:"/operators/lrt.svg"}]).map(m=><button className="tk-mode-brand" data-mode={m.n} aria-label={m.n==="Bus"?"Transjakarta (TJ)":m.n==="LRT"?"LRT Jabodebek":m.n==="MRT"?"MRT Jakarta":"KRL Commuter Line"} key={m.n} onClick={()=>{go(m.n as Tab);}}><span className={m.c}><img alt="" src={m.logo} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={e=>{e.currentTarget.style.display="none";e.currentTarget.nextElementSibling?.removeAttribute("hidden");}}/><span className="tk-mode-fallback" hidden>{m.n==="Bus"?"TJ":m.n}</span></span><strong>{m.n==="Bus"?"TJ":m.n}</strong></button>)}</div><p className="tk-muted">Pilih moda untuk informasi perjalanan dan tarif.</p></section><button className="tk-guide tk-beginner" onClick={()=>go("Panduan")}><Icon name="book"/><span><strong>Pertama kali naik transportasi umum?</strong><small>Pelajari cara naik, transit, dan sampai tujuan dengan mudah.</small><b>Lihat Panduan →</b></span></button><JourneyShortcuts from={origin} to={destination} onOpen={openJourney}/></div><aside className="tk-home-right" aria-label="Informasi transportasi sekitar"><NearbyTransit compact onOpen={()=>go("Sekitar")}/><LiveCrowdGuide/></aside></div>}
 {tab==="Rute"&&planner}
 {tab==="Rute"&&<JourneyShortcuts from={origin} to={destination} onOpen={openJourney}/>}

 {tab==="Sekitar"&&<NearbyTransit/>}
 
 {tab==="Tarif"&&<FareGuide/>}
 {tab==="Saldo"&&<CardBalance initialBudget={journeyBudget}/>}
 {(tab==="KRL"||tab==="Rute")&&<LiveCrowdGuide/>}
 {(tab==="Tarif"||tab==="Rute")&&<button className="tk-guide" onClick={()=>go("Saldo")}><Icon name="wallet"/><span><strong>Cek saldo terakhir</strong><small>Masukkan saldo awal, hitung biaya perjalanan, dan lihat estimasi sisa saldo.</small></span></button>}
 {tab==="Antarmoda"&&<MultimodalPlanner initialRoute={multiSeed} onBudget={amount=>{setJourneyBudget(amount);go("Saldo");}}/>}
 {(tab==="Rute"||tab==="MRT"||tab==="LRT")&&<button className="tk-guide" onClick={()=>go("Antarmoda")}><Icon name="route"/><span><strong>Rute antarmoda KRL, MRT &amp; LRT</strong><small>Cari perjalanan lintas jaringan kereta.</small></span></button>}
 {tab==="MRT"&&<><FareGuide mode="MRT Jakarta"/><MrtServiceGuide/><MrtStationSchedule/><section className="tk-card"><h2>Informasi perjalanan MRT</h2><p>Periksa jadwal keberangkatan, arah perjalanan dan perubahan layanan pada kanal resmi MRT Jakarta sebelum berangkat.</p><p className="tk-muted">Jadwal pertama dan terakhir ditampilkan jika snapshot operator tersedia. TransitKita belum menerima jadwal setiap keberangkatan atau feed gangguan MRT. Tidak adanya pemberitahuan bukan jaminan layanan normal.</p><a href="https://jakartamrt.co.id/" target="_blank" rel="noopener noreferrer">Buka situs resmi MRT Jakarta</a></section><button className="tk-primary" onClick={()=>go("Sekitar")}>Cari stasiun sekitar</button></>}
 {tab==="LRT"&&<><FareGuide mode="LRT Jabodebek"/><LrtSchedule/><section className="tk-card"><h2>Informasi perjalanan LRT</h2><p>Lin Bekasi dan Lin Cibubur. Pilih stasiun, arah dan jenis hari perjalanan pada jadwal resmi operator. Periksa perubahan layanan sebelum berangkat.</p><p className="tk-muted">Jadwal terbit, bukan posisi kereta langsung. TransitKita belum menerima feed gangguan LRT.</p><a href="https://lrtjabodebek.kai.id/jadwal-keberangkatan" target="_blank" rel="noopener noreferrer">Lihat jadwal resmi LRT Jabodebek</a><p><a href="https://lrtjabodebek.kai.id/" target="_blank" rel="noopener noreferrer">Informasi operasional LRT</a></p></section><button className="tk-primary" onClick={()=>go("Sekitar")}>Cari stasiun sekitar</button></>}
 {tab==="Rute"&&query&&<section className="tk-card"><h2>Hasil perjalanan</h2><p className="tk-muted">Jadwal kereta langsung berdasarkan penyedia data, bukan posisi kereta langsung.</p>{trips.loading?<p>Memuat jadwal…</p>:trips.error?<p>Jadwal tidak dapat dimuat. Coba lagi. <button onClick={trips.reload}>Muat ulang</button></p>:!trips.data?.trips.length?<p>Belum ditemukan jadwal kereta langsung. Lihat panduan jaringan di bawah.</p>:trips.data.trips.map(t=><article className="tk-place" key={t.train_id+t.departs_at}><strong>{t.destination_name} · KA {t.train_id}</strong><p>{formatClock(t.departs_at)} → {formatClock(t.arrives_at)} WIB · {formatDuration(t.duration_min)}</p><button onClick={()=>setTrain({train_id:t.train_id,line:t.line,origin_id:query.from,origin_name:trips.data!.origin.name,destination_id:query.to,destination_name:t.destination_name,departs_at:t.departs_at,arrives_at:t.arrives_at,direction:"jakarta",color:t.color,is_passenger:true})}>Detail kereta</button></article>)}{suggested&&suggested.length>1&&<ConnectedJourney key={query.from+":"+query.to} from={query.from} to={query.to}/>}{suggested&&<div className="tk-network"><h3>Panduan rute jaringan · {suggested.length-1} transit</h3><p className="tk-muted">Rute berdasarkan konektivitas, bukan jadwal terkonfirmasi. Periksa tujuan kereta, pola berhenti, dan jam operasi sebelum naik.</p>{suggested.map((leg,i)=><article className="tk-place" key={i}><strong>{i? "Transit di ":"Berangkat dari "}{stationNames[leg.from]}</strong><p>Lin {leg.line} · arah {stationNames[leg.toward]}</p><p>Turun di {stationNames[leg.to]}</p><details><summary>{leg.stops.length-1} pemberhentian jaringan</summary><ol>{leg.stops.map(s=><li key={s}>{stationNames[s]}</li>)}</ol></details></article>)}<a href={networkSources[0]} target="_blank" rel="noreferrer">Peta dan panduan operator</a></div>}{trips.data&&<p className="tk-muted">Sumber: {trips.data.source.provider} · {trips.data.source.stale?"Data cadangan / mungkin kedaluwarsa":"Data jadwal"} · {formatClock(trips.data.source.fetched_at)} WIB</p>}</section>}
 {tab==="Rute"&&query&&<JourneyAccess key={query.from+":"+query.to} from={query.from} to={query.to} onBus={setBus}/>}
 {(tab==="KRL"||tab==="Bus")&&<><div className="tk-card"><label>Stasiun<select value={stationId} onChange={e=>setStationId(e.target.value)}>{all.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label></div>{tab==="KRL"?<><p className="tk-muted">Jadwal terbit, bukan pelacakan GPS kereta. Konfirmasi peron di stasiun.</p><LiveSchedule station={station} summary={schedule.data?.summary||null} data={schedule.data?{...schedule.data,departures:{jakarta:schedule.data.departures.jakarta.map(d=>({...d,platform:null})),cikarang:schedule.data.departures.cikarang.map(d=>({...d,platform:null}))}}:null} loading={schedule.loading} error={schedule.error} expanded={expanded} onToggleExpanded={()=>setExpanded(v=>!v)} onSelectTrain={setTrain} onRetry={schedule.reload}/></>:<><BusJourney/><TransjakartaSection currentStation={station} onSelectRoute={setBus}/></>}</>}
 {tab==="Panduan"&&<section className="tk-card tk-steps"><h2>Panduan pengguna pemula</h2><p>Langkah {step+1} dari {guides.length}</p><progress value={step+1} max={guides.length}/><ol>{guides.map((g,i)=><li key={g} aria-current={i===step?"step":undefined}>{g}</li>)}</ol><button className="tk-primary" onClick={()=>step===guides.length-1?go("Sekitar"):setStep(s=>s+1)}>{step===guides.length-1?"Cari transportasi sekitar":"Langkah berikutnya"}</button><button onClick={()=>setStep(s=>Math.max(0,s-1))} disabled={step===0}>Kembali</button></section>}
 <footer className="tk-footer">TransitKita · Perjalanan lebih mudah, ke mana saja.</footer>
 </main>

 {train&&<LiveTrainModal train={train} onClose={()=>setTrain(null)}/>}
 {bus&&<TransjakartaModal route={bus} onClose={()=>setBus(null)}/>}
 </div>;
}
