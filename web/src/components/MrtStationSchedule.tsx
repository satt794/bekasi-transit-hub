"use client";
import {useEffect,useState} from "react";
import {isMrtSnapshot,type MrtSnapshot} from "@/lib/mrtSnapshot";
export function MrtStationSchedule(){
 const [data,setData]=useState<MrtSnapshot|null>(null),[selected,setSelected]=useState(0),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();let active=true;
  fetch("/mrt-schedule.json",{signal:controller.signal}).then(async r=>{
   if(!r.ok)throw Error("unavailable");
   const d:unknown=await r.json();
   if(!isMrtSnapshot(d))throw Error("invalid schedule");
   if(active){setData(d);setSelected(0);setError(false);}
  }).catch(()=>{if(active)setError(true);});
  return()=>{active=false;controller.abort();};
 },[attempt]);
 const station=data?.stations[selected];
 return <section className="tk-card" aria-label="Jadwal Ratangga per stasiun"><h2>Ratangga pertama dan terakhir</h2><p className="tk-muted">Jadwal terbit dari operator, bukan jadwal setiap keberangkatan atau posisi kereta langsung.</p>
 {error?<p role="status">Snapshot jadwal MRT belum tersedia. <button type="button" onClick={()=>{setError(false);setAttempt(v=>v+1);}}>Coba lagi</button></p>:!data?<p role="status">Memuat jadwal MRT…</p>:station&&<>
 <p className="tk-muted">{data.stations.filter(s=>s.status==="verified").length} dari 13 stasiun memiliki jadwal terverifikasi.</p>
 <label>Stasiun MRT<select value={selected} onChange={e=>setSelected(Number(e.target.value))}>{data.stations.map((s,i)=><option key={s.id} value={i}>{s.name}{s.status==="unavailable"?" — jadwal belum tersedia":""}</option>)}</select></label>
 {station.status==="unavailable"?<p role="status">Jadwal Bundaran HI belum tersedia dari sumber resmi. Periksa informasi operator sebelum berangkat.</p>:station.directions.map(d=><article className="tk-place" key={d.toward}><h3>Menuju {d.toward}</h3><p>Ratangga pertama: {d.first} WIB</p><p>Ratangga terakhir: {d.last} WIB</p></article>)}
 <p className="tk-muted">Snapshot diambil {new Date(data.retrieved_at).toLocaleString("id-ID",{timeZone:"Asia/Jakarta"})} WIB. Konfirmasi perubahan jadwal dan arah pada operator.</p>
 <a href={station.source} target="_blank" rel="noopener noreferrer">Sumber resmi stasiun</a></>}
 <p><a href="https://jakartamrt.co.id/" target="_blank" rel="noopener noreferrer">Informasi resmi MRT Jakarta</a></p>
 </section>;
}
