import { NextRequest, NextResponse } from "next/server";
export const maxDuration = 35;
const providers=["https://overpass-api.de/api/interpreter","https://overpass.kumi.systems/api/interpreter"];
export async function POST(request:NextRequest){
 const headers={"Cache-Control":"no-store"};
 if(!request.headers.get("content-type")?.split(";")[0].trim().toLowerCase().match(/^application\/json$/))return NextResponse.json({error:"Gunakan JSON."},{status:415,headers});
 let lat:number,lon:number;
 try {const reader=request.body?.getReader();if(!reader)throw Error("empty");let size=0;const decoder=new TextDecoder();let raw="";while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1024){await reader.cancel();return NextResponse.json({error:"Permintaan terlalu besar."},{status:413,headers});}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();const b=JSON.parse(raw);lat=b.lat;lon=b.lon;if(typeof lat!=="number"||typeof lon!=="number"||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>85||Math.abs(lon)>180)throw Error("invalid");}catch{return NextResponse.json({error:"Koordinat tidak valid."},{status:400,headers});}
 const a="(around:500,"+lat.toFixed(6)+","+lon.toFixed(6)+")";
 const q='[out:json][timeout:12];(nwr'+a+'["railway"~"^(station|halt|tram_stop|subway_entrance)$"];nwr'+a+'["highway"="bus_stop"];nwr'+a+'["public_transport"~"^(platform|station)$"];nwr'+a+'["amenity"~"^(bus_station|taxi)$"];nwr'+a+'["shop"~"^(convenience|supermarket|mall)$"];);out center;';
 for(const provider of providers){
  if(request.signal.aborted)return NextResponse.json({error:"Permintaan dibatalkan."},{status:499,headers});
  const controller=new AbortController();const abort=()=>controller.abort();request.signal.addEventListener("abort",abort,{once:true});const timeout=setTimeout(abort,14000);
  try{
   const r=await fetch(provider,{method:"POST",body:new URLSearchParams({data:q}),signal:controller.signal,cache:"no-store",headers:{Accept:"application/json"}});
   if(!r.ok)continue;
   const reader=r.body?.getReader();if(!reader)continue;
   const decoder=new TextDecoder();let raw="",size=0,oversized=false;
   while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2*1024*1024){oversized=true;await reader.cancel();break;}raw+=decoder.decode(value,{stream:true});}
   if(oversized)continue;
   raw+=decoder.decode();const data=JSON.parse(raw);
   if(!Array.isArray(data.elements)||data.remark)continue;
   const elements=data.elements.slice(0,500).flatMap((el:unknown)=>{if(!el||typeof el!=="object")return [];const e=el as Record<string,unknown>;const p=(e.center??e) as Record<string,unknown>;if(!["node","way","relation"].includes(String(e.type))||!Number.isSafeInteger(e.id)||typeof p.lat!=="number"||typeof p.lon!=="number"||!Number.isFinite(p.lat)||!Number.isFinite(p.lon)||Math.abs(p.lat)>85||Math.abs(p.lon)>180)return [];const tags:Record<string,string>={};const source=e.tags as Record<string,unknown>|undefined;for(const key of ["name","ref","operator","network","brand","shop","amenity","railway","train","subway","light_rail"])if(typeof source?.[key]==="string")tags[key]=(source[key] as string).slice(0,200);return [{id:e.id,type:e.type,lat:p.lat,lon:p.lon,tags}];});
   return NextResponse.json({elements},{headers:{"Cache-Control":"no-store"}});
  }catch{/* Try the other provider. */}finally{clearTimeout(timeout);request.signal.removeEventListener("abort",abort);}
 }
 return NextResponse.json({error:"Penyedia data peta sedang tidak tersedia. Lokasi Anda tetap dapat ditampilkan."},{status:503,headers:{"Cache-Control":"no-store"}});
}
