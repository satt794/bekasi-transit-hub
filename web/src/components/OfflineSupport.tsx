"use client";
import {useEffect,useState} from "react";
export function OfflineSupport(){
 const [offline,setOffline]=useState(false);
 useEffect(()=>{
  const update=()=>setOffline(!navigator.onLine);
  update();window.addEventListener("online",update);window.addEventListener("offline",update);
  let cancelled=false;
  let idle:number|undefined;
  let timer:ReturnType<typeof setTimeout>|undefined;
  const register=()=>{if(!cancelled&&"serviceWorker" in navigator&&window.isSecureContext)navigator.serviceWorker.register("/sw.js").catch(()=>{});};
  const schedule=()=>{if(cancelled)return;if(typeof window.requestIdleCallback==="function")idle=window.requestIdleCallback(register,{timeout:3000});else timer=setTimeout(register,100);};
  if(document.readyState==="complete")schedule();else window.addEventListener("load",schedule,{once:true});
  return()=>{cancelled=true;window.removeEventListener("load",schedule);if(idle!==undefined)window.cancelIdleCallback(idle);clearTimeout(timer);window.removeEventListener("online",update);window.removeEventListener("offline",update);};
 },[]);
 return offline?<div role="status" style={{padding:12,background:"#fef3c7",color:"#78350f",textAlign:"center"}}>Anda sedang offline. Jadwal dan peta mungkin tidak tersedia. <a href="/offline.html">Buka panduan offline</a></div>:null;
}
