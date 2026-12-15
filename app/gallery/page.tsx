import GalleryArchive from "@/features/gallery/components/GalleryArchive";
import SiteChrome from "@/components/layout/SiteChrome";
import { getGalleryAlbums, getSiteHome } from "@/features/site/server/data";

export default async function GalleryPage(){
  const home=getSiteHome();
  const albums = await getGalleryAlbums();
  return <SiteChrome navigation={home.navigation} shopInfo={home.shopInfo} pageVisibility={home.pageVisibility}><GalleryArchive albums={albums}/></SiteChrome>;
}
