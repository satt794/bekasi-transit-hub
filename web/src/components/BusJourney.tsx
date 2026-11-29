"use client";
import {useState,useEffect} from "react";
import {getJSON} from "@/lib/api";
type Stop={id:string;name:string;lat:number;lon:number};
type Route={route:string;name:string;headsign:string;points:Stop[]};
type TransferRoute={transfer:Stop;legs:Route[]};
function StopSearch({label,value,onSelect}:{label:string;value:Stop|null;onSelect:(s:Stop|null)=>void}){
 const [query,setQuery]=useState("");
 const [options,setOptions]=useState<Stop[]>([]);
 const [status,setStatus]=useState("");
 useEffect(()=>{
  if(query.trim().length<2||value)return;
  const c=new AbortController();let active=true;
  const timer=setTimeout(()=>{
   setStatus("Mencari halte…");
   getJSON<{stops:Stop[]}>("/api/gtfs/stops?q="+encodeURIComponent(query.trim()),c.signal).then(r=>{if(active){setOptions(r.stops);setStatus(r.stops.length?"":"Halte tidak ditemukan.");}}).catch(()=>{if(active){setOptions([]);setStatus("Dataset halte belum tersedia atau koneksi gagal.");}});
  },300);
  return()=>{active=false;clearTimeout(timer);c.abort();};
 },[query,value]);
 return <div><label>{label}<input value={value?value.name:query} onChange={e=>{onSelect(null);setQuery(e.target.value);setOptions([]);setStatus("");}} placeholder="Ketik minimal 2 huruf" maxLength={100}/></label>{!value&&<><p role="status">{status}</p>{options.map(s=><button type="button" key={s.id} onClick={()=>{onSelect(s);setOptions([]);setStatus("");}}>{s.name} ({s.id})</button>)}</>}</div>;
}
export function BusJourney(){
 const [from,setFrom]=useState<Stop|null>(null),[to,setTo]=useState<Stop|null>(null);
 const [routes,setRoutes]=useState<Route[]|null>(null),[status,setStatus]=useState("");
 const [transfers,setTransfers]=useState<TransferRoute[]|null>(null),[transferStatus,setTransferStatus]=useState("");
 const [transferRequest,setTransferRequest]=useState<{from:string;to:string}|null>(null);
 const [submitted,setSubmitted]=useState<{from:string;to:string}|null>(null);
 useEffect(()=>{
  if(!submitted)return;
  const c=new AbortController();let active=true;
  getJSON<{routes:Route[]}>("/api/gtfs/direct?origin="+encodeURIComponent(submitted.from)+"&destination="+encodeURIComponent(submitted.to),c.signal).then(r=>{if(active){setRoutes(r.routes);setStatus(r.routes.length?"":"Belum ditemukan bus langsung dalam dataset.");}}).catch(()=>{if(active)setStatus("Rute belum dapat dimuat. Coba lagi setelah dataset tersedia.");});
  return()=>{active=false;c.abort();};
 },[submitted]);
 useEffect(()=>{
  if(!transferRequest)return;
  const c=new AbortController();let active=true;
  getJSON<{routes:TransferRoute[]}>("/api/gtfs/transfer?origin="+encodeURIComponent(transferRequest.from)+"&destination="+encodeURIComponent(transferRequest.to),c.signal).then(r=>{if(active){setTransfers(r.routes);setTransferStatus(r.routes.length?"":"Belum ditemukan rute satu transit.");}}).catch(()=>{if(active)setTransferStatus("Rute transit belum dapat dimuat.");});
  return()=>{active=false;c.abort();};
 },[transferRequest]);
 const reset=()=>{setSubmitted(null);setRoutes(null);setStatus("");setTransferRequest(null);setTransfers(null);setTransferStatus("");};
 return <section className="tk-card" aria-label="Cari perjalanan bus langsung"><h2>Cari bus langsung</h2><p className="tk-muted">Berdasarkan topologi GTFS operator jika tersedia. Pilihan langsung atau maksimal satu transit pada halte yang sama. Belum mencakup jadwal, tarif atau kondisi layanan aktual.</p><form onSubmit={e=>{e.preventDefault();if(!from||!to||from.id===to.id)return;setRoutes(null);setTransfers(null);setTransferRequest(null);setTransferStatus("");setStatus("Mencari rute…");setSubmitted({from:from.id,to:to.id});}}>
 <StopSearch label="Halte bus asal" value={from} onSelect={s=>{reset();setFrom(s);}}/><StopSearch label="Halte bus tujuan" value={to} onSelect={s=>{reset();setTo(s);}}/>
 <button className="tk-primary" disabled={!from||!to||from.id===to.id}>Cari bus langsung</button></form><p role="status">{status}</p>
 {routes?.map((r,i)=><article className="tk-place" key={r.route+":"+i}><h3>{r.name}</h3><p>{r.headsign?"Arah: "+r.headsign:"Arah belum tersedia; periksa papan bus."}</p><ol>{r.points.map((p,j)=><li key={p.id+":"+j}>{p.name} · <a href={"https://www.openstreetmap.org/?mlat="+encodeURIComponent(p.lat)+"&mlon="+encodeURIComponent(p.lon)+"#map=17/"+encodeURIComponent(p.lat)+"/"+encodeURIComponent(p.lon)} target="_blank" rel="noopener noreferrer">Lokasi halte</a></li>)}</ol><p className="tk-muted">Koordinat halte dari snapshot GTFS, bukan jalur geografis bus.</p></article>)}
 {submitted&&<div><button type="button" onClick={()=>{setTransfers(null);setTransferStatus("Mencari rute transit…");setTransferRequest({...submitted});}}>Cari alternatif satu transit</button><p role="status">{transferStatus}</p>{transfers?.map((r,i)=><article className="tk-place" key={r.transfer.id+":"+i}><h3>Transit di {r.transfer.name}</h3>{r.legs.map((l,j)=><div key={j}><h4>{j+1}. {l.name}</h4><p>{l.headsign?"Arah: "+l.headsign:"Konfirmasi arah pada operator."}</p><ol>{l.points.map((p,k)=><li key={p.id+":"+k}>{p.name} · <a href={"https://www.openstreetmap.org/?mlat="+encodeURIComponent(p.lat)+"&mlon="+encodeURIComponent(p.lon)+"#map=17/"+encodeURIComponent(p.lat)+"/"+encodeURIComponent(p.lon)} target="_blank" rel="noopener noreferrer">Lokasi halte</a></li>)}</ol></div>)}<p>Transit berdasarkan ID halte yang sama; konfirmasi koneksi dan waktu tunggu pada operator.</p></article>)}</div>}
 </section>;
}
