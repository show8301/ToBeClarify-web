"use client";

import { AnimatePresence, motion, useDragControls, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useGallery } from "../useGallery";
import { ReportStory } from "@/components/weekly/ReportStory";
import { phases, eventPeriod } from "@/components/weekly/presentation";
import type { GalleryAlbum, GalleryAlbumSummary } from "@/features/site/types";
import { thumbnailSet } from "@/components/media/photoSources";
import ZoomablePhoto from "@/components/media/ZoomablePhoto";

type GalleryPhoto = GalleryAlbum["items"][number];
const PHOTO_BATCH_SIZE = 4;
const emptyPhotos: GalleryPhoto[] = [];

function GalleryImage({src,srcSet,alt,loading="lazy"}:{src:string;srcSet?:string;alt:string;loading?:"eager"|"lazy"}){
  const [imageState,setImageState]=useState<{src:string;status:"loading"|"loaded"|"error"}>({src,status:"loading"});
  const status=imageState.src===src?imageState.status:"loading";
  const syncCompletedImage=useCallback((image:HTMLImageElement|null)=>{
    if(!image?.complete)return;
    setImageState({src,status:image.naturalWidth>0?"loaded":"error"});
  },[src]);

  return <img ref={syncCompletedImage} className={status==="loaded"?"is-loaded":status==="error"?"is-error":""} src={src} srcSet={srcSet} alt={alt} loading={loading} decoding="async" onLoad={()=>setImageState({src,status:"loaded"})} onError={()=>setImageState({src,status:"error"})}/>;
}

function LightboxImage({photo,onSwipe}:{photo:GalleryPhoto;onSwipe:(direction:-1|1)=>void}){
  return <ZoomablePhoto src={photo.imageUrl} sources={photo.sources} placeholderSrc={photo.thumbnailUrl||photo.imageUrl} alt={photo.title} onSwipe={onSwipe}/>;
}

function GalleryCollage({photos,onSelect}:{photos:GalleryPhoto[];onSelect:(index:number)=>void}){
  const [visibleCount,setVisibleCount]=useState(()=>Math.min(PHOTO_BATCH_SIZE,photos.length));
  const loadMoreRef=useRef<HTMLSpanElement|null>(null);

  useEffect(()=>{
    const target=loadMoreRef.current;
    if(!target||visibleCount>=photos.length)return;
    const scrollRoot=target.closest(".weekly-modal-sheet");
    const observer=new IntersectionObserver(([entry])=>{
      if(!entry?.isIntersecting)return;
      setVisibleCount(count=>Math.min(count+PHOTO_BATCH_SIZE,photos.length));
    },{root:scrollRoot,rootMargin:"280px 0px"});
    observer.observe(target);
    return()=>observer.disconnect();
  },[photos.length,visibleCount]);

  return <>
    <div className="weekly-collage">{photos.slice(0,visibleCount).map((photo,index)=><button key={photo.id} onClick={()=>onSelect(index)} className={`photo-${index%5}`}><GalleryImage src={photo.thumbnailUrl||photo.imageUrl} srcSet={thumbnailSet(photo)} alt={photo.title}/><span>{String(index+1).padStart(2,"0")}</span></button>)}</div>
    {visibleCount<photos.length&&<span ref={loadMoreRef} className="weekly-collage-sentinel" aria-hidden="true"><i/>LOADING MORE PHOTOS</span>}
  </>;
}

type ArchiveProps = { albums: GalleryAlbumSummary[] | null; initialAlbum?: GalleryAlbum | null; initialId?: string };

export default function GalleryArchive({ albums: initial, initialAlbum = null, initialId }: ArchiveProps) {
  const { albums, unavailable, selected, requested, select, error } = useGallery(initial, initialAlbum, initialId);
  const [photoIndex,setPhotoIndex]=useState<number|null>(null);
  const reduceMotion=useReducedMotion();
  const dragControls=useDragControls();
  const sheetRef=useRef<HTMLDivElement|null>(null);
  const activeId = selected?.id;
  useEffect(() => {
    const dialog = sheetRef.current;
    if (!dialog || !activeId) return;
    const trigger = document.activeElement;
    dialog.querySelector<HTMLButtonElement>("header button")?.focus({ preventScroll: true });
    return () => {
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [activeId]);
  const dragStartY=useRef<number|null>(null);
  const sheetTouchStartY=useRef<number|null>(null);
  const openedFromGallery=useRef(false);
  const photos=selected?.items ?? emptyPhotos;
  const syncAlbumFromPath=useCallback(()=>{
    const match=window.location.pathname.match(/^\/gallery\/([^/]+)\/?$/);
    setPhotoIndex(null);
    select(match && /^[a-zA-Z0-9_-]{1,40}$/.test(match[1]) ? match[1] : null);
  }, [select]);
  const openAlbum = useCallback((album: GalleryAlbumSummary) => {
    openedFromGallery.current = true;
    window.history.pushState({galleryModal:true}, "", `/gallery/${encodeURIComponent(album.id)}`);
    select(album.id);
  }, [select]);
  const closeAlbum=useCallback(()=>{
    if (photoIndex !== null) {
      setPhotoIndex(null);
      if (photos[photoIndex]) return;
    }
    if(window.location.pathname.startsWith("/gallery/")&&openedFromGallery.current){
      openedFromGallery.current=false;
      window.history.back();
      return;
    }
    window.history.replaceState({},"","/gallery");
    select(null);
  },[photoIndex, select, photos]);
  const close=useCallback(()=>closeAlbum(),[closeAlbum]);
  const step=useCallback((amount:number)=>setPhotoIndex(index=>index===null||!photos.length?null:(index+amount+photos.length)%photos.length),[photos.length]);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("album");
    if (id && /^[a-zA-Z0-9_-]{1,40}$/.test(id)) {
      window.history.replaceState({}, "", `/gallery/${encodeURIComponent(id)}`);
      select(id);
    }
    window.addEventListener("popstate", syncAlbumFromPath);
    return () => window.removeEventListener("popstate", syncAlbumFromPath);
  }, [select, syncAlbumFromPath]);
  useEffect(()=>{
    if(!requested)return;
    document.body.classList.add("modal-open");
    const onKey=(event:KeyboardEvent)=>{if(event.key==="Escape")close();if(photoIndex!==null&&event.key==="ArrowRight")step(1);if(photoIndex!==null&&event.key==="ArrowLeft")step(-1)};
    window.addEventListener("keydown",onKey);
    return()=>{document.body.classList.remove("modal-open");window.removeEventListener("keydown",onKey)};
  },[close,photoIndex,requested,step]);

  return <div className="weekly-page">
    <section className="weekly-hero">
      <span>FIELD NOTES FROM THE WAKING DREAM</span>
      <h1>EORZEA<br/><i>WEEKLY</i></h1>
      <div><b>{String(albums.length).padStart(2,"0")}</b><p>場夢境活動<br/>已收錄成冊</p></div>
      <p>以活動照片與短述保存清醒夢的每一個夜晚。翻開一期週報，重返當時的燭光、座席與相遇。</p>
    </section>

    {unavailable && <p role="alert">週報暫時無法載入。<button onClick={() => select(requested)}>重試</button></p>}
    {!unavailable && !albums.length && <p>目前還沒有公開的週報。</p>}
    {requested && !selected && (
      <div className="weekly-modal" role="dialog" aria-modal="true" aria-label="讀取活動">
        <div className="report-loading">
          <p role="status">{error || "正在翻開週報…"}</p>
          {error && <button onClick={() => select(requested)}>重試</button>}
          <button onClick={closeAlbum}>返回週報</button>
        </div>
      </div>
    )}
    <section className="weekly-grid" aria-label="活動相簿">
      {albums.map((album,index)=><motion.a href={`/gallery/${album.id}`} key={album.id} className={`weekly-card weekly-card-${index%4}`} onClick={(event)=>{if(!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey){event.preventDefault();openAlbum(album)}}} initial={reduceMotion?false:{opacity:0,y:35}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.15}} transition={{duration:.5,delay:Math.min(index*.08,.24),ease:[.22,1,.36,1]}}>
        <span className="weekly-card-photo">{album.coverImageUrl && <GalleryImage src={album.coverImageUrl} alt={album.albumTitle}/>}<i>OPEN REPORT ↗</i></span>
        <span className="weekly-card-copy">
          <small>ISSUE / {String(index+1).padStart(2,"0")} {album.eventStatus && " · " + phases[album.eventStatus.phase]}</small>
          <em>{eventPeriod(album.periodText)}</em>
          <strong>{album.albumTitle}</strong>
          <p>{album.albumDescription}</p>
          {!!album.photoCount && <b>{String(album.photoCount).padStart(2,"0")} PHOTOS</b>}
        </span>
      </motion.a>)}
    </section>

    <AnimatePresence>{selected&&<motion.div className="weekly-modal" role="dialog" aria-modal="true" aria-label={`${selected.albumTitle} 活動相簿`} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:.22}} onPointerDown={(event)=>{if(event.target===event.currentTarget)closeAlbum()}}>
      <motion.div ref={sheetRef} className="weekly-modal-sheet" drag="y" dragListener={false} dragControls={dragControls} dragConstraints={{top:0,bottom:0}} dragElastic={{top:0,bottom:.72}} onDragEnd={(_,info)=>{if(info.offset.y>95||info.velocity.y>650)closeAlbum()}} onTouchStart={(event)=>{sheetTouchStartY.current=(sheetRef.current?.scrollTop??0)<=0?event.touches[0]?.clientY??null:null}} onTouchEnd={(event)=>{const endY=event.changedTouches[0]?.clientY;const distance=sheetTouchStartY.current===null||endY===undefined?0:endY-sheetTouchStartY.current;sheetTouchStartY.current=null;if(distance>110)closeAlbum()}} onTouchCancel={()=>{sheetTouchStartY.current=null}} initial={false}>
        <button className="weekly-sheet-grabber" aria-label="向下拖曳關閉相簿" onPointerDown={(event)=>{if((sheetRef.current?.scrollTop??0)<=0){dragStartY.current=event.clientY;dragControls.start(event);event.currentTarget.setPointerCapture(event.pointerId)}}} onPointerUp={(event)=>{const distance=dragStartY.current===null?0:event.clientY-dragStartY.current;dragStartY.current=null;if(distance>85)closeAlbum()}} onPointerCancel={()=>{dragStartY.current=null}}><i/></button>
        <header><div><span>EORZEA WEEKLY · PHOTO REPORT</span></div><button onClick={closeAlbum} aria-label="關閉相簿"><i>×</i></button></header>
        <ReportStory title={selected.albumTitle} summary={selected.albumDescription}
          period={selected.periodText} end={selected.endsAt} details={selected.details}
          content={selected.eventContent} phase={selected.eventStatus?.phase}
          photos={photos.length} cover={selected.coverImageUrl} />
        {photos.length > 0 && <div id="weekly-photos">
          <GalleryCollage key={selected.id} photos={photos} onSelect={setPhotoIndex}/>
        </div>}
      </motion.div>
    </motion.div>}</AnimatePresence>

    <AnimatePresence>{selected&&photoIndex!==null&&photos[photoIndex]&&<motion.div className="weekly-photo-stage" role="dialog" aria-modal="true" aria-label={photos[photoIndex].title} initial={reduceMotion?false:{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:.28}} onPointerDown={(event)=>{if(event.target===event.currentTarget)setPhotoIndex(null)}}>
      <header><span>{selected.albumTitle}</span><button onClick={()=>setPhotoIndex(null)}>BACK TO REPORT <i>×</i></button></header>
      <button className="weekly-photo-arrow prev" onClick={()=>step(-1)} aria-label="上一張">←</button>
      <motion.figure key={photos[photoIndex].id} initial={reduceMotion?false:{opacity:0,y:28,scale:.9,rotate:-.8}} animate={{opacity:1,y:0,scale:1,rotate:0}} exit={reduceMotion?{opacity:0}:{opacity:0,y:16,scale:.96}} transition={{type:"spring",stiffness:210,damping:24,mass:.85}}><LightboxImage photo={photos[photoIndex]} onSwipe={step}/><figcaption><span>{photos[photoIndex].title}</span><b>{String(photoIndex+1).padStart(2,"0")} / {String(photos.length).padStart(2,"0")}</b></figcaption></motion.figure>
      <button className="weekly-photo-arrow next" onClick={()=>step(1)} aria-label="下一張">→</button>
    </motion.div>}</AnimatePresence>
  </div>;
}
