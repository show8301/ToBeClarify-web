"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { parseCarousels } from "@/components/weekly/data";
import { phases, eventPeriod } from "@/components/weekly/presentation";
import type { HomeData, PricingRule } from "@/features/site/types";

type HomeLandingProps = { home:HomeData; pricingRules?:PricingRule[] };
type BusinessStatus = "open" | "closed" | "unknown";

function legacyPricingRules(home:HomeData):PricingRule[]{
  return home.shopInfo.pricing.map((item,index)=>({
    id:`legacy-pricing-${index}`,
    title:item.name,
    description:"",
    priceText:item.price,
  }));
}

function normalizePricingRules(value:unknown):PricingRule[]{
  if(!Array.isArray(value))return [];
  return value.flatMap((item,index)=>{
    if(!item||typeof item!=="object")return [];
    const rule=item as Partial<PricingRule>;
    if(typeof rule.title!=="string"||!rule.title.trim()||rule.policy?.showOnHome===false)return [];
    return [{
      id:typeof rule.id==="string"&&rule.id?rule.id:`live-pricing-${index}`,
      title:rule.title,
      description:typeof rule.description==="string"?rule.description:"",
      policy:rule.policy,
      priceText:typeof rule.priceText==="string"?rule.priceText:"",
    }];
  });
}

export default function HomeLanding({home,pricingRules:initialPricingRules=[]}:HomeLandingProps){
  const [slide,setSlide]=useState(0);
  const [slides,setSlides]=useState(home.slides);
  const [shopInfo,setShopInfo]=useState(home.shopInfo);
  const [businessStatus,setBusinessStatus]=useState<BusinessStatus>("unknown");
  const [livePageVisibility,setLivePageVisibility]=useState(home.pageVisibility);
  const [pricingRules,setPricingRules]=useState<PricingRule[]>(normalizePricingRules(initialPricingRules.length?initialPricingRules:legacyPricingRules(home)));
  const [pricingFresh,setPricingFresh]=useState(false);
  const [heroLoaded,setHeroLoaded]=useState(false);
  const [aboutLoaded,setAboutLoaded]=useState(false);
  const [carousels, setCarousels] = useState(home.carousels);
  const [loadedEvents,setLoadedEvents]=useState<Record<string,boolean>>({});
  const adminTriggerClicks=useRef(0);
  const router=useRouter();
  const reduceMotion=useReducedMotion();
  const images=slides.length?slides:shopInfo.heroImage?[{id:"hero",imageUrl:shopInfo.heroImage,displaySeconds:10}]:[];
  const current=images[slide%Math.max(images.length,1)];

  useEffect(()=>{
    const controller=new AbortController();
    const homeRequest=fetch("/api/public/home",{cache:"no-store",headers:{Accept:"application/json"},signal:controller.signal})
      .then((response)=>response.ok?response.json():null)
      .then((payload:unknown)=>{
        const data=payload as {success?:boolean;data?:{siteSettings?:{settingKey?:string;settingValue?:unknown}[];slides?:HomeData["slides"];pageVisibility?:Partial<HomeData["pageVisibility"]>}}|null;
        if(!data?.success)return;
        const liveShopInfo=data.data?.siteSettings?.find((item)=>item.settingKey==="shopInfo")?.settingValue;
        if(liveShopInfo&&typeof liveShopInfo==="object")setShopInfo((current)=>({...current,...liveShopInfo as HomeData["shopInfo"]}));
        if(Array.isArray(data.data?.slides))setSlides(data.data.slides);
        if(data.data?.pageVisibility)setLivePageVisibility({...home.pageVisibility,...data.data.pageVisibility});
      });
    const menuRequest=fetch("/api/public/menu",{cache:"no-store",headers:{Accept:"application/json"},signal:controller.signal})
      .then((response)=>response.ok?response.json():null)
      .then((payload:unknown)=>{
        const data=payload as {success?:boolean;data?:{pricingRules?:unknown}}|null;
        if(!data?.success||!Array.isArray(data.data?.pricingRules))return;
        setPricingRules(normalizePricingRules(data.data.pricingRules));setPricingFresh(true);
      });
    Promise.all([homeRequest,menuRequest]).catch(()=>{});
    return()=>controller.abort();
  },[home.pageVisibility]);

  useEffect(()=>{
    let active=true;
    let controller:AbortController|undefined;
    let expiry:number|undefined;
    let changeAt: number | undefined;
    async function refresh(){
      controller?.abort();
      const currentRequest = new AbortController();
      controller = currentRequest;
      window.clearTimeout(changeAt);
      try{
        const response=await fetch("/api/public/home",{cache:"no-store",headers:{Accept:"application/json"},signal:controller.signal});
        if(!response.ok)throw new Error("Status unavailable");
        const payload:unknown=await response.json();
        if(!active)return;
        const data=typeof payload==="object"&&payload!==null&&"success" in payload&&payload.success===true&&"data" in payload?payload.data:null;
        if (currentRequest.signal.aborted) return;
        try {
          const cards = parseCarousels(data && typeof data === "object" && "carousels" in data ? data.carousels : null);
          setCarousels(cards);
          const remaining = cards.flatMap(({ eventStatus: status }) => status?.nextChangeAt
            ? [Date.parse(status.nextChangeAt) - Date.parse(status.serverTime)] : []);
          const next = Math.min(...remaining);
          if (next < 60_000) changeAt = window.setTimeout(refresh, Math.max(1000, next));
        } catch {
          setCarousels([]);
        }
        const status=typeof data==="object"&&data!==null&&"businessStatus" in data?data.businessStatus:null;
        const state=typeof status==="object"&&status!==null&&"state" in status?status.state:null;
        if(state!=="open"&&state!=="closed")throw new Error("Invalid status");
        setBusinessStatus(state);
        window.clearTimeout(expiry);
        expiry=window.setTimeout(()=>setBusinessStatus("unknown"),120_000);
      }catch(error){
        if (active && !(error instanceof Error && error.name === "AbortError")) {
          setBusinessStatus("unknown");
          setCarousels([]);
        }
      }
    }
    void refresh();
    const interval=window.setInterval(()=>void refresh(),60_000);
    const onVisibility=()=>{if(document.visibilityState==="visible")void refresh();};
    document.addEventListener("visibilitychange",onVisibility);
    return()=>{active=false;controller?.abort();window.clearTimeout(changeAt);window.clearInterval(interval);window.clearTimeout(expiry);document.removeEventListener("visibilitychange",onVisibility);};
  },[]);

  useEffect(()=>{
    if(reduceMotion||images.length<2)return;
    const seconds=Math.min(60,Math.max(1,Number(current?.displaySeconds)||10));
    const timer=window.setTimeout(()=>setSlide(value=>(value+1)%images.length),seconds*1000);
    return()=>window.clearTimeout(timer);
  },[current?.displaySeconds,images.length,reduceMotion,slide]);

  function openAdminAfterFiveClicks(event:MouseEvent<HTMLAnchorElement>){
    event.preventDefault();
    adminTriggerClicks.current+=1;
    if(adminTriggerClicks.current<5)return;
    adminTriggerClicks.current=0;
    router.push("/admin/login");
  }

  function markEventLoaded(id:string){
    setLoadedEvents(value=>value[id]?value:{...value,[id]:true});
  }

  return <div className="home-page">
    {!reduceMotion&&<motion.div className="home-dream-entry" aria-hidden="true" initial={{opacity:1}} animate={{opacity:0,visibility:"hidden"}} transition={{opacity:{delay:1.15,duration:.85,ease:[.76,0,.24,1]},visibility:{delay:2}}}>
      <motion.span initial={{opacity:0,letterSpacing:".48em"}} animate={{opacity:1,letterSpacing:".28em"}} transition={{delay:.18,duration:.8}}>BETWEEN WAKING AND DREAM</motion.span>
      <motion.i initial={{scaleX:0,opacity:0}} animate={{scaleX:1,opacity:1}} transition={{delay:.1,duration:1.05,ease:[.22,1,.36,1]}}/>
      <b>清醒夢</b>
    </motion.div>}
    <section className="home-hero">
      <div className={`home-hero-visual${heroLoaded?" is-image-loaded":""}`}>
        <AnimatePresence mode="sync" initial={!reduceMotion}>{current&&<motion.img key={current.id} src={current.imageUrl} alt="清醒夢店內景象" loading="eager" decoding="async" onLoad={()=>setHeroLoaded(true)} onError={()=>setHeroLoaded(true)} initial={reduceMotion?false:{opacity:0,scale:1.075}} animate={{opacity:1,scale:1}} exit={reduceMotion?{opacity:0}:{opacity:0,scale:1.025}} transition={{duration:reduceMotion ? .2 : 1.1,ease:[.22,1,.36,1]}}/>}</AnimatePresence>
        <span className="home-dream-caustics" aria-hidden="true"/>
        <span className="home-dream-mist" aria-hidden="true"/>
        <span className="home-hero-grid"/>
        <span className="home-hero-index" aria-live="polite">{String(slide+1).padStart(2,"0")} / {String(images.length).padStart(2,"0")}</span>
        {images.length>1&&<div className="home-slide-controls" aria-label="店景輪播控制">
          <button className="home-slide-arrow" onClick={()=>setSlide(value=>(value-1+images.length)%images.length)} aria-label="上一張店景">←</button>
          <div className="home-slide-dots">{images.map((image,index)=><button key={image.id} onClick={()=>setSlide(index)} className={index===slide?"active":""} aria-label={`切換至第 ${index+1} 張店景`}/>)}</div>
          <button className="home-slide-arrow" onClick={()=>setSlide(value=>(value+1)%images.length)} aria-label="下一張店景">→</button>
        </div>}
      </div>
      <motion.div className="home-hero-copy" initial={reduceMotion?false:{opacity:0,y:28}} animate={{opacity:1,y:0}} transition={{delay:reduceMotion ? 0 : .72,duration:reduceMotion ? .2 : 1.15,ease:[.22,1,.36,1]}}>
        <span>WELCOME TO THE WAKING DREAM</span>
        <h1><i>LUCID</i><br/>DREAM</h1>
        <div className="home-hero-description"><p>{shopInfo.subtitle}</p></div>
        <div className="home-hero-actions">
          <div className={`home-business-status is-${businessStatus}`}><b role="status"><i aria-hidden="true"/><span><small>LIVE STATUS</small>{businessStatus==="open"?"營業中":businessStatus==="closed"?"店休中":"狀態更新中"}</span></b><span>{shopInfo.openHours}</span></div>
          {livePageVisibility.staff&&<Link href="/staff"><span>MEET THE DREAMERS</span><i aria-hidden="true">↗</i></Link>}
        </div>
      </motion.div>
      <div className="home-hero-ticket"><span>SERVER</span><b>{shopInfo.server}</b><span>ADDRESS</span><b>{shopInfo.address}</b><em><a className="home-admin-trigger" href="/admin/login" onClick={openAdminAfterFiveClicks} aria-label="開啟後台登入頁">LD</a> · 2026</em></div>
    </section>

    <section className="home-marquee" aria-label="店舖特色"><span>ROLE PLAY SALON</span><i>✦</i><span>DEEP NIGHT STORIES</span><i>✦</i><span>PHOTO & COMPANY</span><i>✦</i><span>EORZEA WEEKEND</span></section>

    <section className="home-about">
      <div className={`home-about-photo home-about-photo-landscape${aboutLoaded?" is-image-loaded":""}`}>
        <img src={shopInfo.heroImage||current?.imageUrl} alt="清醒夢空間" loading="lazy" decoding="async" onLoad={()=>setAboutLoaded(true)} onError={()=>setAboutLoaded(true)}/>
        <span>PLACE / 001</span>
      </div>
      <div className="home-about-content">
        <div className="home-about-title"><span>ABOUT THE DREAM</span><h2>在清醒與夢境<br/>交界的深夜沙龍</h2></div>
        <div className="home-about-copy">{shopInfo.about.map((paragraph,index)=><p key={index}>{paragraph}</p>)}</div>
      </div>
    </section>

    <section className="home-pricing">{!pricingFresh&&<p role="status">價格資訊正在更新，實際消費請以最新菜單與點餐確認為準。</p>}
      <header><div><span>FIRST VISIT GUIDE</span><h2>入夢指南</h2></div><p>{shopInfo.entryNote}</p></header>
      <div>{pricingRules.map((item,index)=><motion.article key={item.id||`${item.title}-${index}`} initial={reduceMotion?false:{opacity:0,y:24}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.25}} transition={{delay:index*.08}}><span>{String(index+1).padStart(2,"0")}</span><h3>{item.title}</h3><b>{item.priceText}</b><i>{index===0?"ENTRY":index===1?"COMPANY":"PRIVATE"}</i></motion.article>)}</div>
    </section>

    {livePageVisibility.gallery && !!carousels.length&&<section className="home-events">
      <header><div><span>EORZEA WEEKLY</span><h2>本期夢境</h2></div><Link href="/gallery">VIEW ALL REPORTS ↗</Link></header>
      <div className="home-event-track">
        {carousels.map((event, index) => (
          <Link href={`/gallery/${encodeURIComponent(event.albumId)}`}
            className={`home-event-card${loadedEvents[event.id] || !event.imageUrl ? " is-image-loaded" : ""}`} key={event.id}>
            {event.imageUrl && <img src={event.imageUrl} alt={event.title} loading="lazy" decoding="async"
              onLoad={() => markEventLoaded(event.id)} onError={() => markEventLoaded(event.id)} />}
            {event.eventTime && <span>{eventPeriod(event.eventTime)}</span>}
            <div>
              <small>REPORT / {String(index+1).padStart(2, "0")} {event.eventStatus && " · " + phases[event.eventStatus.phase]}</small>
              <h3>{event.title}</h3><p>{event.summary}</p><b>{event.ctaLabel} ↗</b>
            </div>
          </Link>
        ))}
      </div>
    </section>}

    <section className="home-rules">
      <header><span>HOUSE ETIQUETTE</span><h2>每一場夢<br/>都值得珍藏</h2><p>理解彼此的界線。<br/>互動建立於尊重、同意與舒適的節奏之上。</p></header>
      <ol>{home.shopRules.map((rule,index)=><li key={rule.id}><span>{String(index+1).padStart(2,"0")}</span><div><p>{rule.ruleText}</p>{rule.ruleNote&&<small>{rule.ruleNote}</small>}</div></li>)}</ol>
    </section>

    <section className="home-final-cta"><span>READY TO ENTER?</span><h2>今晚，想遇見<br/>哪一場夢？</h2><div>{livePageVisibility.staff&&<Link href="/staff">店員一覽</Link>}</div></section>
  </div>;
}
