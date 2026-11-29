"use client";
import {useEffect,useState} from "react";

export function MrtServiceGuide(){
 const [now,setNow]=useState<Date|null>(null);
 const [day,setDay]=useState<"auto"|"workday"|"holiday">("auto");
 useEffect(()=>{
  const tick=()=>setNow(new Date());
  tick();const timer=setInterval(tick,15000);return()=>clearInterval(timer);
 },[]);
 const parts=now?new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Jakarta",weekday:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(now):[];
 const part=(name:string)=>parts.find(p=>p.type===name)?.value;
 const minute=Number(part("hour"))*60+Number(part("minute"));
 const weekend=["Sat","Sun"].includes(part("weekday")||"");
 const holiday=day==="holiday"||(day==="auto"&&weekend);
 const peak=!holiday&&((minute>=420&&minute<540)||(minute>=1020&&minute<1140));
 return <section className="tk-card" aria-label="Panduan interval MRT">
 <h2>Pola operasional MRT</h2>
 <p>Jam operasional normal: 05.00–24.00 WIB.</p>
 <label>Jenis hari MRT<select value={day} onChange={e=>setDay(e.target.value as typeof day)}><option value="auto">Otomatis (hari dalam minggu)</option><option value="workday">Hari kerja</option><option value="holiday">Akhir pekan / hari libur</option></select></label>
 <p className="tk-muted">Pilih hari libur secara manual jika bertepatan dengan hari kerja.</p>
 {now&&<p role="status">{minute<300?"Di luar jam operasional normal.":"Interval normal berdasarkan waktu WIB: "+(peak?"5":"10")+" menit."}</p>}
 <p>Hari kerja: 5 menit pada 07.00–09.00 dan 17.00–19.00 WIB; 10 menit di luar jam sibuk. Akhir pekan: 10 menit.</p>
 <p className="tk-muted">Ini panduan interval terbit, bukan countdown, jadwal per stasiun, atau status layanan aktual. Perubahan operasi khusus dapat berlaku.</p>
 <a href="https://jakartamrt.co.id/id/siaran-pers/kebijakan-jadwal-operasional-mrt-jakarta-saat-malam-tahun-baru-2026-dan-tarif-rp100" target="_blank" rel="noopener noreferrer">Sumber pola operasi normal MRT Jakarta (pengumuman akhir 2025)</a>
 </section>;
}
