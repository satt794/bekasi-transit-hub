export const mrtStationIds = ["lebak-bulus","fatmawati","cipete-raya","haji-nawi","blok-a","blok-m","asean","senayan","istora","bendungan-hilir","setiabudi","dukuh-atas","bundaran-hi"] as const;
export const unavailableMrtStationId = "bundaran-hi";
export const unavailableMrtSource = "https://jakartamrt.co.id/layanan-pelanggan/stasiun/stasiun-bundaran-hi-bank-jakarta";
type Direction={toward:string;first:string;last:string};
export type MrtStation={id:string;name:string;source:string;status:"verified"|"unavailable";directions:Direction[]};
export type MrtSnapshot={retrieved_at:string;stations:MrtStation[]};
function official(source:unknown){
 if(typeof source!=="string")return false;
 try{const u=new URL(source);return u.origin==="https://jakartamrt.co.id"&&!u.username&&!u.password&&["/layanan-pelanggan/stasiun/stasiun-","/id/stasiun/stasiun-"].some(p=>u.pathname.startsWith(p));}catch{return false;}
}
const normalize=(v:string)=>v.toLowerCase().replace(/[^a-z0-9]/g,"");
const clock=/^([01]\d|2[0-3]):[0-5]\d$/;
export function isMrtSnapshot(value:unknown):value is MrtSnapshot{
 if(!value||typeof value!=="object")return false;
 const d=value as MrtSnapshot;
 if(typeof d.retrieved_at!=="string"||!Number.isFinite(Date.parse(d.retrieved_at))||!Array.isArray(d.stations)||d.stations.length!==mrtStationIds.length)return false;
 const ids=new Set<string>(),sources=new Set<string>();
 for(const s of d.stations){
  if(!s||typeof s.id!=="string"||!mrtStationIds.some(id=>id===s.id)||ids.has(s.id)||typeof s.name!=="string"||!s.name.trim()||!official(s.source)||sources.has(s.source)||!Array.isArray(s.directions))return false;
  if(!normalize(s.name).includes(normalize(s.id))&&!(s.id==="bundaran-hi"&&normalize(s.name).includes("bundaranhotelindonesia")))return false;
  ids.add(s.id);sources.add(s.source);
  if(s.status==="unavailable"){
   if(s.id!==unavailableMrtStationId||s.source!==unavailableMrtSource||s.directions.length!==0)return false;
  }else if(s.status==="verified"){
   if(!s.directions.length||s.directions.some(x=>!x||typeof x.toward!=="string"||!x.toward.trim()||typeof x.first!=="string"||typeof x.last!=="string"||!clock.test(x.first)||!clock.test(x.last)||x.first>x.last)||new Set(s.directions.map(x=>x.toward)).size!==s.directions.length)return false;
  }else return false;
 }
 return true;
}
