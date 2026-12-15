"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { useStaffDutyStatus } from "../useStaffDutyStatus";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { GalleryImage, StaffDetail, StaffSummary } from "@/features/staff/types";
import { thumbnailSet } from "@/components/media/photoSources";
import ZoomablePhoto from "@/components/media/ZoomablePhoto";
import { StaffProfileName } from "@/components/staff/StaffProfileName";

const fallbackPortrait = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='800' height='1000'%3E%3Crect width='100%25' height='100%25' fill='%23d9d2c5'/%3E%3Ccircle cx='400' cy='390' r='150' fill='%23eee9df'/%3E%3Cpath d='M150 950c30-240 150-350 250-350s220 110 250 350' fill='%23eee9df'/%3E%3C/svg%3E";

type ProfileNavigation = { previous:StaffSummary|null; next:StaffSummary|null; total:number; list:StaffSummary[] };
type ProfileSource = "liveupdate"|null;
type ClientCacheEntry = { data:StaffDetail; expiresAt:number };
type StaffSwitchDirection = "previous"|"next";
type StaffSwitchState =
  | { phase:"idle" }
  | { phase:"loading"; direction:StaffSwitchDirection; requestId:number; targetId:string }
  | { phase:"transitioning"; direction:StaffSwitchDirection; requestId:number; targetId:string };

const clientStaffCache = new Map<string,ClientCacheEntry>();
const clientStaffRequests = new Map<string,Promise<StaffDetail>>();
const clientImageRequests = new Map<string,Promise<void>>();
const CLIENT_CACHE_TTL = 10*60*1000;
const idleStaffSwitch:StaffSwitchState={phase:"idle"};

function gil(value:number) {
  return `${value.toLocaleString("en-US")} Gil`;
}

function serviceDisplayPrice(service:StaffDetail["commonServices"][number]) {
  const override = service.priceText?.trim();
  if (override) return override;
  return service.price === null || service.price === undefined ? null : gil(service.price);
}

async function loadStaffDetail(id:string) {
  const cached=clientStaffCache.get(id);
  if(cached&&cached.expiresAt>Date.now())return cached.data;
  const pending=clientStaffRequests.get(id);
  if(pending)return pending;
  const request=(async()=>{
    const controller=new AbortController();
    const timeout=window.setTimeout(()=>controller.abort(),3000);
    try{
      const response=await fetch(`/api/staff/${id}`,{headers:{Accept:"application/json"},signal:controller.signal});
      if(!response.ok)throw new Error(`Staff request failed: ${response.status}`);
      const data=await response.json() as StaffDetail;
      clientStaffCache.set(id,{data,expiresAt:Date.now()+CLIENT_CACHE_TTL});
      return data;
    }finally{window.clearTimeout(timeout)}
  })();
  clientStaffRequests.set(id,request);
  try{return await request}finally{clientStaffRequests.delete(id)}
}

function preloadImage(src:string|null|undefined) {
  if(!src||typeof window==="undefined")return Promise.resolve();
  const pending=clientImageRequests.get(src);
  if(pending)return pending;
  const request=new Promise<void>(resolve=>{
    const image=new Image();
    let settled=false;
    const finish=()=>{
      if(settled)return;
      settled=true;
      window.clearTimeout(timeout);
      resolve();
    };
    const timeout=window.setTimeout(finish,1500);
    image.onload=finish;
    image.onerror=finish;
    image.src=src;
    if(image.complete)void image.decode().catch(()=>{}).finally(finish);
  });
  clientImageRequests.set(src,request);
  return request;
}

export default function StaffProfile({ staff, index, navigation, source=null, embedded=false }:{ staff:StaffDetail; index:number; navigation:ProfileNavigation; source?:ProfileSource; embedded?:boolean }) {
  const [currentStaff, setCurrentStaff] = useState(staff);
  const getDutyStatus = useStaffDutyStatus();
  const duty = getDutyStatus(currentStaff.id);
  const profileLink = duty.profileLink ?? currentStaff;
  const [lightboxIndex, setLightboxIndex] = useState<number|null>(null);
  const [leaving, setLeaving] = useState(false);
  const [staffSwitch, setStaffSwitch] = useState<StaffSwitchState>(idleStaffSwitch);
  const switchRequestId = useRef(0);
  const staffSwitchTimer = useRef<number|null>(null);
  const navigationTimer = useRef<number|null>(null);
  const navigationWatchdog = useRef<number|null>(null);
  const swipeStart = useRef<{x:number;y:number;pointerId:number}|null>(null);
  const suppressPhotoClick = useRef(false);
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const listedIndex=navigation.list.findIndex(person=>person.id===currentStaff.id);
  const currentIndex=listedIndex>=0?listedIndex:Math.max(index,0);
  const previous=navigation.total>1?navigation.list[(currentIndex-1+navigation.total)%navigation.total]:null;
  const next=navigation.total>1?navigation.list[(currentIndex+1)%navigation.total]:null;
  const services = [...(currentStaff.commonServices ?? []), ...(currentStaff.specialServices ?? [])];
  const images: GalleryImage[] = currentStaff.gallery?.length ? currentStaff.gallery : currentStaff.avatarUrl ? [{id:"avatar",imageUrl:currentStaff.avatarUrl,thumbnailUrl:currentStaff.avatarUrl}] : [];
  const sourceQuery=source==="liveupdate"?"?from=liveupdate":"";
  const returnPath=source==="liveupdate"?"/liveupdate":"/staff#roster";
  const returnLabel=source==="liveupdate"?"BACK TO LIVE":"BACK TO STAFF";
  const isSwitching=staffSwitch.phase!=="idle";
  const isProfileTransition=staffSwitch.phase==="transitioning";
  const closeLightbox = useCallback(()=>setLightboxIndex(null),[]);
  const step = useCallback((amount:number)=>setLightboxIndex(current=>current===null||!images.length?null:(current+amount+images.length)%images.length),[images.length]);
  const replaceWithFallback = useCallback((href:string, hasArrived:()=>boolean) => {
    const navigate = () => {
      router.replace(href);
      navigationTimer.current = window.setTimeout(() => {
        if (!hasArrived()) window.location.replace(href);
      }, 1800);
    };
    if (reduceMotion) navigate();
    else window.requestAnimationFrame(navigate);
  }, [reduceMotion, router]);

  const clearNavigationState = useCallback(() => {
    if (navigationTimer.current) window.clearTimeout(navigationTimer.current);
    if (navigationWatchdog.current) window.clearTimeout(navigationWatchdog.current);
    if (staffSwitchTimer.current) window.clearTimeout(staffSwitchTimer.current);
    navigationTimer.current = null;
    navigationWatchdog.current = null;
    staffSwitchTimer.current = null;
    switchRequestId.current+=1;
    setStaffSwitch(idleStaffSwitch);
    setLeaving(false);
    document.documentElement.classList.remove("route-returning");
  }, []);

  const returnFromProfile = useCallback(() => {
    if (isSwitching || leaving) return;
    const navigate = () => {
      history.scrollRestoration = "manual";
      document.documentElement.classList.add("route-returning");
      const target=new URL(returnPath,window.location.href);
      replaceWithFallback(returnPath,()=>window.location.pathname===target.pathname&&window.location.hash===target.hash);
    };
    if (reduceMotion) return navigate();
    setLeaving(true);
    navigate();
    navigationWatchdog.current = window.setTimeout(clearNavigationState, 3500);
  }, [clearNavigationState, isSwitching, leaving, reduceMotion, replaceWithFallback, returnPath]);

  const applyStaffSwitch = useCallback((data:StaffDetail,href:string) => {
    window.history.replaceState(window.history.state,"",href);
    document.title=`${data.displayName}｜清醒夢 Lucid Dream`;
    setLightboxIndex(null);
    setCurrentStaff(data);
  }, []);

  const switchStaff = useCallback(async (target:StaffSummary|null, direction:StaffSwitchDirection) => {
    if (!target || target.id===currentStaff.id || isSwitching || leaving) return;
    const requestId=++switchRequestId.current;
    const href=`/staff/${target.id}${sourceQuery}`;
    setStaffSwitch({phase:"loading",direction,requestId,targetId:target.id});
    try{
      const data=await loadStaffDetail(target.id);
      await preloadImage(data.avatarUrl);
      if(requestId!==switchRequestId.current)return;
      if(reduceMotion){
        applyStaffSwitch(data,href);
        setStaffSwitch(idleStaffSwitch);
        return;
      }
      setStaffSwitch({phase:"transitioning",direction,requestId,targetId:target.id});
      applyStaffSwitch(data,href);
      staffSwitchTimer.current=window.setTimeout(()=>{
        if(requestId===switchRequestId.current)setStaffSwitch(idleStaffSwitch);
        staffSwitchTimer.current=null;
      },1100);
    }catch{
      if(requestId===switchRequestId.current)setStaffSwitch(idleStaffSwitch);
    }
  }, [applyStaffSwitch, currentStaff.id, isSwitching, leaving, reduceMotion, sourceQuery]);

  const startSwipe = useCallback((event:React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" || !event.isPrimary) return;
    swipeStart.current = { x:event.clientX, y:event.clientY, pointerId:event.pointerId };
    suppressPhotoClick.current = false;
  }, []);

  const finishSwipe = useCallback((event:React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start || start.pointerId !== event.pointerId) return;
    const offsetX = event.clientX-start.x;
    const offsetY = event.clientY-start.y;
    if (Math.abs(offsetX)<64 || Math.abs(offsetX)<Math.abs(offsetY)*1.15) return;
    suppressPhotoClick.current = true;
    switchStaff(offsetX>0?previous:next,offsetX>0?"previous":"next");
  }, [next, previous, switchStaff]);

  useLayoutEffect(() => {
    const root = document.documentElement;
    const previousBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    requestAnimationFrame(() => { root.style.scrollBehavior = previousBehavior; });
  }, [clearNavigationState, currentStaff.id]);

  useEffect(() => {
    const restore = () => clearNavigationState();
    window.addEventListener("pageshow", restore);
    window.addEventListener("popstate", restore);
    return () => {
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("popstate", restore);
      clearNavigationState();
    };
  }, [clearNavigationState]);

  useLayoutEffect(() => {
    if (window.location.pathname===`/staff/${staff.id}`&&currentStaff.id!==staff.id) setCurrentStaff(staff);
  }, [currentStaff.id, staff]);

  useEffect(() => {
    clientStaffCache.set(currentStaff.id,{data:currentStaff,expiresAt:Date.now()+CLIENT_CACHE_TTL});
    if(previous)void loadStaffDetail(previous.id).then(data=>preloadImage(data.avatarUrl)).catch(()=>{});
    if(next)void loadStaffDetail(next.id).then(data=>preloadImage(data.avatarUrl)).catch(()=>{});
  }, [currentStaff, next, previous]);

  useEffect(()=>{
    if(lightboxIndex===null)return;
    const onKey=(event:KeyboardEvent)=>{if(event.key==="Escape")closeLightbox();if(event.key==="ArrowRight")step(1);if(event.key==="ArrowLeft")step(-1)};
    document.body.classList.add("modal-open");window.addEventListener("keydown",onKey);
    return()=>{document.body.classList.remove("modal-open");window.removeEventListener("keydown",onKey)};
  },[closeLightbox,lightboxIndex,step]);

  return <main className="profile-page">
    <div className="profile-dream-atmosphere" aria-hidden="true">
      <span className="profile-pearl pearl-one"/><span className="profile-pearl pearl-two"/><span className="profile-pearl pearl-three"/>
    </div>
    <motion.article key={currentStaff.id} className={`profile-spread${embedded?" is-order-embedded":""}`} initial={reduceMotion||isProfileTransition?false:{opacity:0,y:24}} animate={{opacity:1,y:0}} transition={{duration:.5,ease:[.22,1,.36,1]}}>
      {!embedded?<header className="profile-modal-head"><div><span>清醒夢 · PERSONNEL FILE</span><b>{currentStaff.displayName}</b></div><nav className="profile-switcher" aria-label="切換店員" aria-busy={staffSwitch.phase==="loading"}><button onClick={()=>switchStaff(previous,"previous")} disabled={!previous||isSwitching||leaving} aria-label={`上一位${previous?`：${previous.displayName}`:""}`}><i>←</i><span>{staffSwitch.phase==="loading"&&staffSwitch.direction==="previous"?"LOADING":"PREV"}</span><b>{previous?.displayName}</b></button><em>{String(currentIndex+1).padStart(2,"0")} / {String(navigation.total).padStart(2,"0")}</em><button onClick={()=>switchStaff(next,"next")} disabled={!next||isSwitching||leaving} aria-label={`下一位${next?`：${next.displayName}`:""}`}><span>{staffSwitch.phase==="loading"&&staffSwitch.direction==="next"?"LOADING":"NEXT"}</span><b>{next?.displayName}</b><i>→</i></button></nav><button className="back-to-staff" onClick={returnFromProfile} disabled={isSwitching||leaving} aria-label={source==="liveupdate"?"返回即時動態":"返回店員列表"}><span className="back-label-wide">{returnLabel}</span><span className="back-label-short">{source==="liveupdate"?"LIVE":"LIST"}</span><i>←</i></button></header>:null}
      <motion.div className="portrait-zone" onPointerDown={embedded?undefined:startSwipe} onPointerUp={embedded?undefined:finishSwipe} onPointerCancel={embedded?undefined:()=>{swipeStart.current=null}}>
        <motion.button className="main-polaroid" onClick={(event)=>{if(suppressPhotoClick.current){suppressPhotoClick.current=false;event.preventDefault();return}if(images.length)setLightboxIndex(0)}} aria-label="放大查看店員照片" initial={reduceMotion?false:{opacity:0,y:-56,scale:1.025}} animate={{opacity:1,y:0,rotate:0,scale:1}} transition={{type:"spring",stiffness:125,damping:16,mass:.9,delay:.12}}><motion.span className="clip" initial={reduceMotion?false:{opacity:0,y:-25,rotate:-8}} animate={{opacity:1,y:0,rotate:0}} transition={{type:"spring",stiffness:240,damping:15,delay:.52}}>Ⅱ</motion.span><span className="main-photo"><img src={currentStaff.avatarUrl||fallbackPortrait} alt={`${currentStaff.displayName} 店員照片`}/></span><motion.span className="photo-caption" initial={reduceMotion?false:{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{delay:.48,duration:.28}}><b>{currentStaff.displayName}</b><i>PORTRAIT / 01</i></motion.span></motion.button>
        <motion.div className="status-stamp" initial={reduceMotion?false:{opacity:0,x:55,rotate:5}} animate={{opacity:1,x:0,rotate:-2}} transition={{type:"spring",stiffness:170,damping:17,delay:.58}}><i/><div><small>{duty.label} · TODAY</small><b>{duty.statusText}</b></div><em>LD</em></motion.div>
        {!embedded?<span className="portrait-swipe-hint">SWIPE TO SWITCH STAFF ↔</span>:null}
      </motion.div>
      <motion.div className="dossier" initial={reduceMotion?false:{opacity:0,x:92,y:16,rotate:1.4,scale:.975}} animate={{opacity:1,x:0,y:0,rotate:0,scale:1}} transition={{type:"spring",stiffness:105,damping:18,mass:.9,delay:.2}}>
        <motion.div className="dossier-head" initial={reduceMotion?false:{opacity:0,clipPath:"inset(0 100% 0 0)"}} animate={{opacity:1,clipPath:"inset(0 0% 0 0)"}} transition={{duration:.52,ease:[.22,1,.36,1],delay:.42}}>
          <div>
            <span>DISPLAY NAME</span>
            <StaffProfileName
              heading="h1"
              name={currentStaff.displayName}
              url={profileLink.profileLinkUrl}
              text={profileLink.profileLinkText}
            />
          </div>
          <motion.b className="file-number" initial={reduceMotion?false:{scale:0,rotate:-18}} animate={{scale:1,rotate:0}} transition={{type:"spring",stiffness:260,damping:16,delay:.72}}>{String(currentIndex+1).padStart(2,"0")}</motion.b>
        </motion.div>
        <motion.div className="role-row" initial={reduceMotion?false:{scaleX:0}} animate={{scaleX:1}} style={{transformOrigin:"left center"}} transition={{duration:.42,ease:[.22,1,.36,1],delay:.58}}><motion.span initial={reduceMotion?false:{opacity:0,x:-14}} animate={{opacity:1,x:0}} transition={{delay:.78,duration:.25}}>{currentStaff.roleTitle||"DREAM STAFF"}</motion.span>{currentStaff.nickname&&<motion.i initial={reduceMotion?false:{opacity:0,x:14}} animate={{opacity:1,x:0}} transition={{delay:.84,duration:.25}}>AKA. {currentStaff.nickname}</motion.i>}</motion.div>
        <motion.div className="dossier-scroll" initial={reduceMotion?"visible":"hidden"} animate="visible" variants={{hidden:{},visible:{transition:{delayChildren:.68,staggerChildren:.1}}}}>
          <motion.section className="gallery-block" variants={{hidden:reduceMotion?{opacity:1}:{opacity:0,y:20},visible:{opacity:1,y:0}}} transition={{duration:.36,ease:[.22,1,.36,1]}}><header><b>影像紀錄</b><button onClick={()=>images.length&&setLightboxIndex(0)} disabled={!images.length}>OPEN LIGHTBOX ↗</button></header><div className="filmstrip">{images.slice(0,6).map((image,i)=><button key={image.id} onClick={()=>setLightboxIndex(i)} aria-label={`查看第 ${i+1} 張照片`}><img src={image.thumbnailUrl||image.imageUrl} srcSet={thumbnailSet(image)} alt="" loading="lazy" decoding="async"/><span>{String(i+1).padStart(2,"0")}</span></button>)}</div></motion.section>
          <motion.section className="bio-block" variants={{hidden:reduceMotion?{opacity:1}:{opacity:0,y:20},visible:{opacity:1,y:0}}} transition={{duration:.36,ease:[.22,1,.36,1]}}><header><b>人物誌</b><span>PROFILE NOTE</span></header><p>{currentStaff.profileBio||currentStaff.shortBio||"這位夢境成員正在準備自己的介紹。"}</p></motion.section>
          {!!services.length&&<motion.section className="service-block" variants={{hidden:reduceMotion?{opacity:1}:{opacity:0,y:20},visible:{opacity:1,y:0}}} transition={{duration:.36,ease:[.22,1,.36,1]}}><header><b>服務項目</b><span>{services.length} SERVICES</span></header><div className="service-grid">{services.map((service,i)=>{
            const displayPrice=serviceDisplayPrice(service);
            const duration=service.durationMinutes === null || service.durationMinutes === undefined ? null : `${service.durationMinutes} 分鐘`;
            const additionalPrice=service.additionalPersonPrice === null || service.additionalPersonPrice === undefined ? null : `每位額外 +${gil(service.additionalPersonPrice)}`;
            return <article key={service.id}><span>{String(i+1).padStart(2,"0")}</span><div><h3>{service.serviceName}</h3><p>{service.serviceDescription}</p></div>{displayPrice||duration||additionalPrice?<div className="service-price-meta">{displayPrice&&<b>{displayPrice}</b>}{duration&&<small>{duration}</small>}{additionalPrice&&<small>{additionalPrice}</small>}</div>:null}</article>;
          })}</div></motion.section>}
        </motion.div>
        <motion.div className="dossier-foot" initial={reduceMotion?false:{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{delay:1,duration:.28}}><span>RECORD ID · {currentStaff.id.slice(0,13)}</span><b>LUCID DREAM ✦</b></motion.div>
      </motion.div>
    </motion.article>

    <AnimatePresence>{leaving&&<motion.div className="route-transition route-transition-back" initial={{opacity:0,clipPath:"inset(0 0 100% 0)"}} animate={{opacity:1,clipPath:"inset(0 0 0% 0)"}} exit={{opacity:0}} transition={{duration:.26,ease:[.76,0,.24,1]}} aria-hidden="true"><motion.span initial={{opacity:0,y:-12}} animate={{opacity:1,y:0}} transition={{delay:.08,duration:.18}}>RETURNING TO STAFF <i>←</i></motion.span></motion.div>}</AnimatePresence>
    <AnimatePresence>{lightboxIndex!==null&&images[lightboxIndex]&&<motion.div className="lightbox" role="dialog" aria-modal="true" aria-label={`${currentStaff.displayName} 照片瀏覽器`} initial={reduceMotion?false:{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:.28}} onPointerDown={(event)=>{if(event.target===event.currentTarget)closeLightbox()}}>
      <div className="lightbox-top"><div><span>清醒夢 · PHOTO ARCHIVE</span><b>{currentStaff.displayName}</b></div><button onClick={closeLightbox}>CLOSE <i>×</i></button></div>
      <button className="lightbox-arrow prev" onClick={()=>step(-1)} aria-label="上一張">←</button>
      <motion.figure key={images[lightboxIndex].id} initial={reduceMotion?false:{opacity:0,y:28,scale:.9,rotate:.8}} animate={{opacity:1,y:0,scale:1,rotate:0}} exit={reduceMotion?{opacity:0}:{opacity:0,y:16,scale:.96}} transition={{type:"spring",stiffness:210,damping:24,mass:.85}}><ZoomablePhoto src={images[lightboxIndex].imageUrl} sources={images[lightboxIndex].sources} placeholderSrc={images[lightboxIndex].thumbnailUrl||images[lightboxIndex].imageUrl} alt={`${currentStaff.displayName} 的第 ${lightboxIndex+1} 張照片`} onSwipe={step}/><figcaption><span>LUCID DREAM / VISUAL RECORD</span><b>{String(lightboxIndex+1).padStart(2,"0")} — {String(images.length).padStart(2,"0")}</b></figcaption></motion.figure>
      <button className="lightbox-arrow next" onClick={()=>step(1)} aria-label="下一張">→</button><div className="lightbox-thumbs">{images.map((image,i)=><button key={image.id} className={i===lightboxIndex?"active":""} onClick={()=>setLightboxIndex(i)}><img src={image.thumbnailUrl||image.imageUrl} alt="" loading="lazy" decoding="async"/></button>)}</div>
    </motion.div>}</AnimatePresence>
  </main>;
}
