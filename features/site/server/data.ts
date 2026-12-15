import { parseAlbum, parseSummary, parseCarousels } from "@/components/weekly/data";
import { cache } from "react";
import snapshotJson from "../../../data/snapshots/site.json";
import type { GalleryAlbum, GalleryAlbumSummary, HomeData, HomePageVisibility, MenuData, RankingItem, SiteSnapshot } from "../types";
import { publicClientApiUrl } from "@/lib/server/upstream-config";

const CACHE_TTL=10*60*1000;
const REQUEST_TIMEOUT=3500;
const snapshot=snapshotJson as unknown as SiteSnapshot;

type CacheEntry<T>={value:T;expiresAt:number;refresh:Promise<void>|null};
const homeCache:CacheEntry<HomeData>={value:snapshot.home,expiresAt:0,refresh:null};
const menuCache:CacheEntry<MenuData>={value:snapshot.menu,expiresAt:0,refresh:null};
const staffRankingCache:CacheEntry<RankingItem[]>={value:snapshot.staffRanking,expiresAt:0,refresh:null};
const monetaryRankingCache:CacheEntry<RankingItem[]>={value:snapshot.monetaryRanking,expiresAt:0,refresh:null};

class PublicApiError extends Error {
  constructor(public status:number,path:string){super(`${path} returned ${status}`)}
}

async function request<T>(path:string):Promise<T>{
  const response=await fetch(publicClientApiUrl(path),{cache:"no-store",headers:{Accept:"application/json"},signal:AbortSignal.timeout(REQUEST_TIMEOUT)});
  if(!response.ok)throw new PublicApiError(response.status,path);
  const payload=await response.json() as {success:boolean;data:T;message?:string};
  if(!payload.success)throw new Error(payload.message||`${path} failed`);
  return payload.data;
}

function readCache<T>(entry:CacheEntry<T>,loader:()=>Promise<T>):T{
  if(Date.now()>=entry.expiresAt&&!entry.refresh){
    entry.refresh=loader().then((value)=>{entry.value=value}).catch(()=>{}).finally(()=>{
      entry.expiresAt=Date.now()+CACHE_TTL;
      entry.refresh=null;
    });
  }
  return entry.value;
}

const defaultPageVisibility:HomePageVisibility={home:true,staff:true,gallery:true,menu:true,rooms:true,guestbook:true,liveUpdate:true,staffRanking:true,monetaryRanking:true};

function normalizePageVisibility(value:unknown):HomePageVisibility{
  if(!value||typeof value!=="object")return defaultPageVisibility;
  const source=value as Record<string,unknown>;
  const legacyMenuHidden=source.menuHidden===true;
  return{
    home:source.home!==false,
    staff:source.staff!==false,
    gallery:source.gallery!==false,
    menu:typeof source.menu==="boolean"?source.menu:!legacyMenuHidden,
    rooms:source.rooms!==false,
    guestbook:source.guestbook!==false,
    liveUpdate:source.liveUpdate!==false,
    staffRanking:source.staffRanking!==false,
    monetaryRanking:source.monetaryRanking!==false,
  };
}

function normalizeHome(raw:{siteSettings:{settingKey:string;settingValue:unknown}[];pageVisibility?:unknown;navigation:HomeData["navigation"];shopRules:HomeData["shopRules"];slides:HomeData["slides"];carousels:HomeData["carousels"]}):HomeData{
  const settings=Object.fromEntries(raw.siteSettings.map((item)=>[item.settingKey,item.settingValue]));
  const siteVisibility=settings.siteVisibility && typeof settings.siteVisibility === "object" ? settings.siteVisibility as {menuHidden?:unknown} : {};
  const pageVisibility=normalizePageVisibility(raw.pageVisibility??siteVisibility);
  return{shopInfo:settings.shopInfo as HomeData["shopInfo"],liveUpdateConfig:settings.liveUpdateConfig as HomeData["liveUpdateConfig"],pageVisibility,menuHidden:pageVisibility.menu===false,navigation:raw.navigation??[],shopRules:raw.shopRules??[],slides:raw.slides??[],carousels:raw.carousels??[]};
}

export function getSiteHome():HomeData{
  return readCache(homeCache,()=>request<Parameters<typeof normalizeHome>[0]>("/home").then(normalizeHome));
}
export function getMenuData():MenuData{return readCache(menuCache,()=>request<MenuData>("/menu"))}
export async function getHomeCarousels(): Promise<HomeData["carousels"]> {
  try {
    return parseCarousels(await request<unknown>("/home-event-carousels"));
  } catch {
    return [];
  }
}

// The report list and detail are public only while published. Never restore
// them from the site snapshot after an unpublish or an upstream outage.
export async function getGalleryAlbums(): Promise<GalleryAlbumSummary[] | null> {
  try {
    const data = await request<unknown>("/gallery-albums");
    if (!Array.isArray(data)) return null;
    return data.map(parseSummary);
  } catch {
    return null;
  }
}

export const getGalleryAlbum = cache(async (id: string): Promise<GalleryAlbum | null | undefined> => {
  if (!/^[a-zA-Z0-9_-]{1,40}$/.test(id)) return null;
  try {
    return parseAlbum(await request<unknown>(`/gallery-albums/${encodeURIComponent(id)}`));
  } catch (error) {
    if (error instanceof PublicApiError && error.status === 404) return null;
    return undefined;
  }
});

export function getRankings(type:"staffRanking"|"monetaryRanking"):RankingItem[]{
  const entry=type==="staffRanking"?staffRankingCache:monetaryRankingCache;
  return readCache(entry,()=>request<RankingItem[]>(`/rankings?type=${type}`));
}
export const siteSnapshotGeneratedAt=snapshot.generatedAt;
