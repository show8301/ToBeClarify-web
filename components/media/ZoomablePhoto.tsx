"use client";

import { Maximize2, Minus, Plus, RotateCcw, Scan } from "lucide-react";
import { AnimatePresence, animate as animateValue, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";

import type { PhotoSource } from "./photoSources";
import { usePhotoSource } from "./usePhotoSource";

const ZOOM_STEPS = [1, 1.6, 2.4, 3.2] as const;
const MIN_SCALE=ZOOM_STEPS[0];
const MAX_SCALE=ZOOM_STEPS[ZOOM_STEPS.length-1];

type ZoomablePhotoProps = {
  src:string;
  alt:string;
  sources?: PhotoSource[];
  placeholderSrc?:string;
  onSwipe?:(direction:-1|1)=>void;
};
type ZoomFocus = {x:number;y:number};
type PinchGesture = {startDistance:number;startScale:number;contentX:number;contentY:number};

const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));
const distance=(a:ZoomFocus,b:ZoomFocus)=>Math.hypot(a.x-b.x,a.y-b.y);

export default function ZoomablePhoto({src,alt,sources,placeholderSrc,onSwipe}:ZoomablePhotoProps){
  const [scale,setScale]=useState<number>(MIN_SCALE);
  const [loadedUrl,setLoadedUrl]=useState<string>();
  const loaded = Boolean(loadedUrl);
  const [zooming,setZooming]=useState(false);
  const [pinching,setPinching]=useState(false);
  const [viewportSize,setViewportSize]=useState({width:0,height:0});
  const zoomed=scale>MIN_SCALE+.01;
  const photo = usePhotoSource(src, sources, viewportSize, scale);
  const nativeScale = photo.nativeScale ?? 0;
  const maxScale = Math.max(MAX_SCALE, Math.min(nativeScale, 12));
  const atNative = scale === nativeScale;
  const hint = photo.degraded ? "高畫質版載入失敗，已保留可用圖片"
    : pinching ? "雙指縮放中"
    : atNative && (!loaded || loadedUrl !== photo.nativeUrl) ? "高畫質版載入中"
    : zooming ? "縮放中"
    : nativeScale && scale > nativeScale ? "已超過原圖解析度"
    : atNative ? "原像素顯示"
    : zoomed ? "拖曳移動 · 雙指開闔" : "雙指開闔 · 雙擊或滾輪放大";
  const viewportRef=useRef<HTMLDivElement|null>(null);
  const swipeStart=useRef<{x:number;y:number;pointerId:number}|null>(null);
  const activeTouches=useRef(new Map<number,ZoomFocus>());
  const pinchGesture=useRef<PinchGesture|null>(null);
  const x=useMotionValue(0);
  const y=useMotionValue(0);
  const scaleValue=useMotionValue<number>(MIN_SCALE);
  // Animate relative to the last painted size. On settle, resize the box and
  // remove the scale in the same frame so the browser repaints from the image.
  const paintedScale = useMotionValue<number>(MIN_SCALE);
  const canvasSize = useTransform(paintedScale, value => `${value * 100}%`);
  const transformScale = useTransform(() => scaleValue.get() / paintedScale.get());
  const willChange = useTransform(transformScale, value => value === 1 ? "auto" : "transform");
  const reduceMotion=useReducedMotion();
  const dragBounds={
    left:-viewportSize.width*(scale-1)/2,
    right:viewportSize.width*(scale-1)/2,
    top:-viewportSize.height*(scale-1)/2,
    bottom:viewportSize.height*(scale-1)/2,
  };

  const settleZoom = useCallback(() => {
    paintedScale.set(scaleValue.get());
    setZooming(false);
  }, [paintedScale, scaleValue]);
  const snapPixel = useCallback((value: number) => Math.round(value * photo.density) / photo.density, [photo.density]);
  const snapPosition = () => {
    if (!atNative || pinching) return;
    x.set(snapPixel(x.get()));
    y.set(snapPixel(y.get()));
  };
  const movePosition=useCallback((nextX:number,nextY:number)=>{
    x.stop();y.stop();
    if(reduceMotion){x.set(nextX);y.set(nextY);return}
    animateValue(x,nextX,{type:"spring",stiffness:260,damping:28,mass:.8});
    animateValue(y,nextY,{type:"spring",stiffness:260,damping:28,mass:.8});
  },[reduceMotion,x,y]);
  const resetPosition=useCallback(()=>movePosition(0,0),[movePosition]);
  const setZoom=useCallback((requestedScale:number,focus?:ZoomFocus,animate=true)=>{
    const nextScale=clamp(requestedScale,MIN_SCALE,maxScale);
    const currentScale=scaleValue.get();
    const maxX=viewportSize.width*(nextScale-1)/2;
    const maxY=viewportSize.height*(nextScale-1)/2;
    let nextX=x.get();
    let nextY=y.get();
    if(focus&&nextScale>MIN_SCALE){
      const contentX=(focus.x-nextX)/currentScale;
      const contentY=(focus.y-nextY)/currentScale;
      nextX=focus.x-contentX*nextScale;
      nextY=focus.y-contentY*nextScale;
    }
    nextX=clamp(nextX,-maxX,maxX);
    nextY=clamp(nextY,-maxY,maxY);
    if (nextScale === nativeScale) {
      nextX = snapPixel(nextX);
      nextY = snapPixel(nextY);
    }
    setScale(nextScale);
    scaleValue.stop();
    if(nextScale===MIN_SCALE)resetPosition();else if(animate)movePosition(nextX,nextY);else{x.stop();y.stop();x.set(nextX);y.set(nextY)}
    if (reduceMotion || !animate) {
      scaleValue.set(nextScale);
      settleZoom();
    } else {
      setZooming(true);
      animateValue(scaleValue,nextScale,{type:"spring",stiffness:260,damping:28,mass:.8,onComplete:settleZoom});
    }
  },[maxScale,movePosition,nativeScale,reduceMotion,resetPosition,scaleValue,settleZoom,snapPixel,viewportSize.height,viewportSize.width,x,y]);

  const stepZoom=useCallback((direction:-1|1,focus?:ZoomFocus)=>{
    const current=scaleValue.get();
    const next=direction>0
      ? ZOOM_STEPS.find(step=>step>current+.05)??maxScale
      : [...ZOOM_STEPS].reverse().find(step=>step<current-.05)??MIN_SCALE;
    setZoom(next,focus);
  },[maxScale,scaleValue,setZoom]);

  const focusFromPointer=useCallback((clientX:number,clientY:number):ZoomFocus=>{
    const rect=viewportRef.current?.getBoundingClientRect();
    if(!rect)return{x:0,y:0};
    return{x:clientX-rect.left-rect.width/2,y:clientY-rect.top-rect.height/2};
  },[]);

  useEffect(()=>{
    const viewport=viewportRef.current;
    if(!viewport)return;
    const observer=new ResizeObserver(([entry])=>{
      if(!entry)return;
      setViewportSize({width:entry.contentRect.width,height:entry.contentRect.height});
    });
    observer.observe(viewport);
    return()=>observer.disconnect();
  },[]);

  useEffect(() => () => {
    scaleValue.stop();
    x.stop();
    y.stop();
  }, [scaleValue, x, y]);

  const handleWheel=(event:React.WheelEvent<HTMLDivElement>)=>{
    event.preventDefault();
    if(Math.abs(event.deltaY)<3)return;
    stepZoom(event.deltaY<0?1:-1,focusFromPointer(event.clientX,event.clientY));
  };
  const handlePointerDown=(event:React.PointerEvent<HTMLDivElement>)=>{
    if(event.pointerType==="touch"){
      event.currentTarget.setPointerCapture(event.pointerId);
      activeTouches.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
      if(activeTouches.current.size===2){
        const [a,b]=[...activeTouches.current.values()];
        const midpoint=focusFromPointer((a.x+b.x)/2,(a.y+b.y)/2);
        const currentScale=scaleValue.get();
        x.stop();y.stop();scaleValue.stop();
        setScale(currentScale);
        pinchGesture.current={
          startDistance:Math.max(distance(a,b),1),
          startScale:currentScale,
          contentX:(midpoint.x-x.get())/currentScale,
          contentY:(midpoint.y-y.get())/currentScale,
        };
        swipeStart.current=null;
        setPinching(true);
        return;
      }
    }
    if(zoomed||!onSwipe||!event.isPrimary)return;
    swipeStart.current={x:event.clientX,y:event.clientY,pointerId:event.pointerId};
  };
  const handlePointerMove=(event:React.PointerEvent<HTMLDivElement>)=>{
    if(event.pointerType!=="touch"||!activeTouches.current.has(event.pointerId))return;
    activeTouches.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
    const gesture=pinchGesture.current;
    if(!gesture||activeTouches.current.size<2)return;
    const [a,b]=[...activeTouches.current.values()];
    const midpoint=focusFromPointer((a.x+b.x)/2,(a.y+b.y)/2);
    const nextScale=clamp(gesture.startScale*distance(a,b)/gesture.startDistance,MIN_SCALE,maxScale);
    const maxX=viewportSize.width*(nextScale-1)/2;
    const maxY=viewportSize.height*(nextScale-1)/2;
    const nextX=clamp(midpoint.x-gesture.contentX*nextScale,-maxX,maxX);
    const nextY=clamp(midpoint.y-gesture.contentY*nextScale,-maxY,maxY);
    x.set(nextX);y.set(nextY);scaleValue.set(nextScale);setScale(nextScale);
  };
  const finishPinch = () => {
    pinchGesture.current = null;
    setPinching(false);
    const current = scaleValue.get();
    if (current < MIN_SCALE + .02) setZoom(MIN_SCALE);
    else if (Math.abs(current - nativeScale) < .01) setZoom(nativeScale, undefined, false);
    else settleZoom();
  };
  const handlePointerEnd=(event:React.PointerEvent<HTMLDivElement>)=>{
    if(event.pointerType==="touch")activeTouches.current.delete(event.pointerId);
    if(pinchGesture.current){
      swipeStart.current=null;
      finishPinch();
      return;
    }
    const start=swipeStart.current;
    swipeStart.current=null;
    if(zoomed||!onSwipe||!start||start.pointerId!==event.pointerId)return;
    const offsetX=event.clientX-start.x;
    const offsetY=event.clientY-start.y;
    if(Math.abs(offsetX)>70&&Math.abs(offsetX)>Math.abs(offsetY)*1.25)onSwipe(offsetX<0?1:-1);
  };
  const cancelPointers=()=>{
    activeTouches.current.clear();swipeStart.current=null;
    if (pinchGesture.current) finishPinch();
  };

  return <div ref={viewportRef} className={`zoom-photo${zoomed?" is-zoomed":""}${pinching?" is-pinching":""}`} onWheel={handleWheel} onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerEnd} onPointerCancel={cancelPointers}>
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={src}
        className="zoom-photo-canvas"
        drag={zoomed&&!pinching}
        dragConstraints={dragBounds}
        dragElastic={.04}
        dragMomentum={false}
        onDragTransitionEnd={snapPosition}
        style={{x,y,width:canvasSize,height:canvasSize,scale:transformScale,willChange}}
        initial={reduceMotion?false:{opacity:0}}
        animate={{opacity:1}}
        exit={{opacity:0}}
        transition={{opacity:{duration:.22},filter:{duration:.26}}}
        onDoubleClick={(event)=>setZoom(zoomed?MIN_SCALE:2.4,focusFromPointer(event.clientX,event.clientY))}
      >
        {placeholderSrc&&placeholderSrc!==src&&<img className={`zoom-photo-placeholder${loaded?" is-hidden":""}`} src={placeholderSrc} alt="" aria-hidden="true"/>}
        <img className={loaded?"is-loaded":""} src={photo.url} alt={alt} draggable={false} decoding="async" onLoad={()=>setLoadedUrl(photo.url)} onError={photo.onError}/>
      </motion.div>
    </AnimatePresence>
    <div className="zoom-photo-hint" aria-live="polite"><Maximize2 aria-hidden="true"/><span>{hint}</span></div>
    <div className="zoom-photo-controls" role="group" aria-label="照片縮放控制" onPointerDown={event=>event.stopPropagation()}>
      <button onClick={()=>stepZoom(-1)} disabled={!zoomed} aria-label="縮小照片"><Minus aria-hidden="true"/></button>
      <output aria-label={zoomed ? `目前縮放 ${Math.round(scale*100)}%` : "符合視窗"}>
        {zoomed ? `${Math.round(scale*100)}%` : "符合視窗"}
      </output>
      <button onClick={()=>stepZoom(1)} disabled={scale>=maxScale-.01} aria-label="放大照片"><Plus aria-hidden="true"/></button>
      {nativeScale > 1 && nativeScale <= maxScale && (
        <button onClick={() => setZoom(nativeScale)} disabled={atNative} aria-label="原像素顯示" title="原像素顯示">
          <Scan aria-hidden="true"/>
        </button>
      )}
      <button className="zoom-photo-reset" onClick={()=>setZoom(MIN_SCALE)} disabled={!zoomed} aria-label="還原照片大小"><RotateCcw aria-hidden="true"/></button>
    </div>
  </div>;
}
