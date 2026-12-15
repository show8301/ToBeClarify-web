import HomeLanding from "@/features/home/components/HomeLanding";
import SiteChrome from "@/components/layout/SiteChrome";
import { getMenuData, getSiteHome, getHomeCarousels } from "@/features/site/server/data";

export default async function Home() {
  const home = { ...getSiteHome(), carousels: await getHomeCarousels() };
  const menu=getMenuData();
  return <SiteChrome navigation={home.navigation} shopInfo={home.shopInfo} pageVisibility={home.pageVisibility}><HomeLanding home={home} pricingRules={menu.pricingRules}/></SiteChrome>;
}
