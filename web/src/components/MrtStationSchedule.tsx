"use client";
import {useEffect,useState} from "react";
type Station={name:string;source:string;directions:{toward:string;first:string;last:string}[]};
type Snapshot={retrieved_at:string;stations:Station[]};
function isOfficialStation(source:string){
 try{const u=new URL(source);return u.origin==="https://jakartamrt.co.id"&&["/layanan-pelanggan/stasiun/stasiun-","/id/stasiun/stasiun-"].some(p=>u.pathname.startsWith(p));}catch{return false;}
}
export function MrtStationSchedule(){
 const [data,setData]=useState<Snapshot|null>(null),[selected,setSelected]=useState(0),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();let active=true;
  fetch("/mrt-schedule.json",{signal:controller.signal}).then(async r=>{
   if(!r.ok)throw Error("unavailable");
   const d=await r.json() as Snapshot;
   if(!Array.isArray(d.stations)||d.stations.length!==13||!Number.isFinite(Date.parse(d.retrieved_at))||d.stations.some(s=>!s.name||!isOfficialStation(s.source)||!s.directions?.length||s.directions.some(x=>!x.toward||!/^([01]\d|2[0-3]):[0-5]\d$/.test(x.first)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(x.last)||x.first>x.last)))throw Error("invalid schedule");
   if(active){setData(d);setSelected(0);setError(false);}
  }).catch(()=>{if(active)setError(true);});
  return()=>{active=false;controller.abort();};
 },[attempt]);
 const station=data?.stations[selected];
 return <section className="tk-card" aria-label="Jadwal Ratangga per stasiun"><h2>Ratangga pertama dan terakhir</h2><p className="tk-muted">Jadwal terbit dari operator, bukan jadwal setiap keberangkatan atau posisi kereta langsung.</p>
 {error?<p role="status">Snapshot jadwal MRT belum tersedia. <button type="button" onClick={()=>{setError(false);setAttempt(v=>v+1);}}>Coba lagi</button></p>:!data?<p role="status">Memuat jadwal MRT…</p>:station&&<>
 <label>Stasiun MRT<select value={selected} onChange={e=>setSelected(Number(e.target.value))}>{data.stations.map((s,i)=><option key={s.source} value={i}>{s.name}</option>)}</select></label>
 {station.directions.map(d=><article className="tk-place" key={d.toward}><h3>Menuju {d.toward}</h3><p>Ratangga pertama: {d.first} WIB</p><p>Ratangga terakhir: {d.last} WIB</p></article>)}
 <p className="tk-muted">Snapshot diambil {new Date(data.retrieved_at).toLocaleString("id-ID",{timeZone:"Asia/Jakarta"})} WIB. Konfirmasi perubahan jadwal dan arah pada operator.</p>
 <a href={station.source} target="_blank" rel="noopener noreferrer">Sumber resmi stasiun</a></>}
 <p><a href="https://jakartamrt.co.id/" target="_blank" rel="noopener noreferrer">Informasi resmi MRT Jakarta</a></p>
 </section>;
}
