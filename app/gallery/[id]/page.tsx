import type { Metadata } from "next";
import { notFound } from "next/navigation";
import GalleryArchive from "@/features/gallery/components/GalleryArchive";
import SiteChrome from "@/components/layout/SiteChrome";
import { getGalleryAlbum, getGalleryAlbums, getSiteHome } from "@/features/site/server/data";

export async function generateMetadata({params}:{params:Promise<{id:string}>}):Promise<Metadata>{
  const {id}=await params;
  const album=await getGalleryAlbum(id);
  if(!album)return{title:"找不到活動紀錄｜清醒夢 Lucid Dream"};
  return{title:`${album.albumTitle}｜清醒夢活動紀錄`,description:album.albumDescription,openGraph:{images:album.coverImageUrl?[album.coverImageUrl]:[]}};
}

export default async function GalleryModalPage({params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  const home=getSiteHome();
  const [selected, albums] = await Promise.all([getGalleryAlbum(id), getGalleryAlbums()]);
  if (selected === null) notFound();
  return <SiteChrome navigation={home.navigation} shopInfo={home.shopInfo} pageVisibility={home.pageVisibility}><GalleryArchive albums={albums} initialAlbum={selected} initialId={id}/></SiteChrome>;
}
