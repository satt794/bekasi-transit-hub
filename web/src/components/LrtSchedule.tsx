"use client";
import {useEffect,useState} from "react";
import {getJSON} from "@/lib/api";
type Schedule={source:string;retrieved_at:string;stations:Record<string,{biasa:string[];libur:string[]}>};
export function LrtSchedule(){
 const [data,setData]=useState<Schedule|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 const [station,setStation]=useState(""),[day,setDay]=useState<"biasa"|"libur">("biasa");
 useEffect(()=>{
  const c=new AbortController();let active=true;
  getJSON<Schedule>("/api/lrt/schedule",c.signal).then(r=>{if(active){setData(r);setError(false);setStation(Object.keys(r.stations)[0]||"");}}).catch(()=>{if(active)setError(true);});
  return()=>{active=false;c.abort();};
 },[attempt]);
 return <section className="tk-card" aria-label="Jadwal keberangkatan LRT"><h2>Jadwal keberangkatan LRT</h2>
 <p className="tk-muted">Jadwal terbit dari operator, bukan posisi kereta langsung. Jam dapat mencakup beberapa arah; pastikan tujuan kereta di stasiun.</p>
 {error?<p role="status">Jadwal resmi belum dapat dimuat. <button type="button" onClick={()=>{setError(false);setData(null);setAttempt(v=>v+1);}}>Coba lagi</button></p>:!data?<p role="status">Memuat jadwal resmi…</p>:<>
 <label>Stasiun LRT<select value={station} onChange={e=>setStation(e.target.value)}>{Object.keys(data.stations).sort((a,b)=>a.localeCompare(b,"id")).map(s=><option key={s}>{s}</option>)}</select></label>
 <label>Jenis hari<select value={day} onChange={e=>setDay(e.target.value as "biasa"|"libur")}><option value="biasa">Hari biasa</option><option value="libur">Hari libur</option></select></label>
 <p className="tk-muted">Pilih jenis hari sesuai jadwal resmi, termasuk hari libur nasional. Arah kereta belum dipetakan.</p>
 <ul aria-label="Jam keberangkatan" style={{display:"flex",flexWrap:"wrap",gap:8,listStyle:"none",padding:0}}>{(data.stations[station]?.[day]||[]).map(t=><li key={t} className="tk-place" style={{padding:"6px 10px"}}>{t} WIB</li>)}</ul>
 <p className="tk-muted">Data diambil: {new Date(data.retrieved_at).toLocaleString("id-ID",{timeZone:"Asia/Jakarta"})} WIB.</p>
 </>}
 <a href="https://lrtjabodebek.kai.id/jadwal-keberangkatan" target="_blank" rel="noopener noreferrer">Konfirmasi jadwal dan arah di situs resmi LRT</a>
 </section>;
}
