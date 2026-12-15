import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const readStyles = async (...paths) => (await Promise.all(
  paths.map((path) => readFile(new URL(path, import.meta.url), 'utf8')),
)).join('\n');
const publicStyles = () => readStyles(
  '../styles/public/site.css',
  '../styles/public/layers/00-foundation.css',
  '../styles/public/layers/10-page-layouts.css',
  '../styles/public/layers/20-theme-history.css',
  '../styles/public/layers/30-pearl-theme.css',
  '../styles/public/layers/40-refinements.css',
);
const adminStyles = () => readStyles(
  '../styles/admin/site.css',
  '../styles/admin/layers/00-foundation.css',
  '../styles/admin/layers/10-management.css',
  '../styles/admin/layers/20-ordering.css',
  '../styles/admin/layers/30-public-previews.css',
  '../styles/admin/layers/40-dark-and-operational.css',
);

test('staff avatar editor keeps separate upload, crop, and delete actions', async () => {
  const source = await readFile(new URL('../features/admin/media/AdminAvatarPicker.jsx', import.meta.url), 'utf8');
  const processor = await readFile(new URL('../features/admin/media/AdminImageProcessingProvider.jsx', import.meta.url), 'utf8');
  const providers = await readFile(new URL('../features/admin/shell/AdminProviders.tsx', import.meta.url), 'utf8');
  const shared = await readFile(new URL('../features/admin/shared/AdminShared.jsx', import.meta.url), 'utf8');
  const imageProcessing = await readFile(new URL('../features/admin/media/adminImageProcessing.ts', import.meta.url), 'utf8');
  const preparation = await readFile(new URL('../lib/image-preparation.ts', import.meta.url), 'utf8');
  const proxy = await readFile(new URL('../app/api/admin-media/[id]/route.ts', import.meta.url), 'utf8');

  assert.match(source, /上傳圖片/);
  assert.match(source, /調整圖片/);
  assert.match(source, />刪除</);
  assert.match(processor, /react-easy-crop/);
  assert.match(imageProcessing, /prepareImage/);
  assert.match(preparation, /context\.drawImage\(image, crop\.x, crop\.y/);
  assert.match(source, /\/api\/admin-media\//);
  assert.match(proxy, /variant=original/);
  assert.match(source, /const AVATAR_WIDTH = 1200/);
  assert.match(source, /const AVATAR_HEIGHT = 1500/);
  assert.match(source, /cropOnUpload = true/);
  assert.match(source, /artwork: true/);
  assert.match(imageProcessing, /lossless: Boolean\(crop \|\| options\.artwork\)/);
  assert.match(preparation, /Math\.min\(1, policy\.width \/ crop\.width, policy\.height \/ crop\.height\)/);
  assert.match(processor, /crop: shouldCrop = false/);
  assert.match(providers, /<AdminImageProcessingProvider>/);
  assert.match(source, /useAdminImageProcessing/);
  assert.match(shared, /crop: Boolean\(cropConfig\), cropConfig, output: imageOptions/);
  assert.match(shared, /processImage\(request\)/);
});

test('homepage slides expose an editable playback duration', async () => {
  const source = await readFile(new URL('../features/admin/home/AdminHomeSettingsPage.jsx', import.meta.url), 'utf8');
  const landing = await readFile(new URL('../features/home/components/HomeLanding.tsx', import.meta.url), 'utf8');

  assert.match(source, /label="播放秒數"><input type="number"/);
  assert.match(source, /displaySeconds: Math\.min\(60, Math\.max\(1/);
  assert.match(source, /播放 \{Number\(item\.displaySeconds\) \|\| 10\} 秒/);
  assert.match(landing, /const seconds=Math\.min\(60,Math\.max\(1,Number\(current\?\.displaySeconds\)\|\|10\)\)/);
  assert.match(landing, /fetch\("\/api\/public\/home"/);
  assert.match(landing, /const \[shopInfo,setShopInfo\]=useState\(home\.shopInfo\)/);
  assert.match(landing, /item\.settingKey==="shopInfo"/);
  assert.match(landing, /setShopInfo/);
});

test('homepage and menu settings control the intended public content', async () => {
  const homeSettings = await readFile(new URL('../features/admin/home/AdminHomeSettingsPage.jsx', import.meta.url), 'utf8');
  const menuSettings = await readFile(new URL('../features/admin/menu/AdminMenuPage.jsx', import.meta.url), 'utf8');
  const menuCatalog = await readFile(new URL('../features/menu/components/MenuCatalog.tsx', import.meta.url), 'utf8');
  const ordering = await readFile(new URL('../features/ordering/components/OrderClient.jsx', import.meta.url), 'utf8');

  assert.match(homeSettings, /label="關於區塊圖片"/);
  assert.match(homeSettings, /value=\{site\.heroImage\}/);
  assert.match(homeSettings, /pendingFile=\{site\.heroFile\}/);
  assert.doesNotMatch(homeSettings, /label="價格備註"/);
  assert.match(homeSettings, /delete settingValue\.pricingNote/);
  assert.match(menuSettings, /settingKey === 'menuSettings'/);
  assert.match(menuSettings, /label="客戶端顯示套餐區塊"/);
  assert.match(menuSettings, /saveSiteSetting\('menuSettings'/);
  assert.match(menuCatalog, /menu\.showSets!==false/);
  assert.match(ordering, /menu\.showSets !== false/);
  assert.match(ordering, /showSets \? <button/);
});

test('developer can control each public menu page from the admin home', async () => {
  const dashboard = await readFile(new URL('../features/admin/dashboard/AdminHomePage.jsx', import.meta.url), 'utf8');
  const api = await readFile(new URL('../features/admin/api/client.js', import.meta.url), 'utf8');
  const styles = await adminStyles();
  const data = await readFile(new URL('../features/site/server/data.ts', import.meta.url), 'utf8');
  const chrome = await readFile(new URL('../components/layout/SiteChrome.tsx', import.meta.url), 'utf8');
  const menu = await readFile(new URL('../app/menu/page.tsx', import.meta.url), 'utf8');

  assert.match(dashboard, /user\.role === 'developer'/);
  assert.match(dashboard, /siteVisibility/);
  assert.match(dashboard, /PUBLIC_PAGES/);
  assert.match(dashboard, /DeveloperDisclosure/);
  assert.match(dashboard, /getAllStaffList/);
  assert.match(dashboard, /STAFF_PAGE_SIZE = 20/);
  assert.match(dashboard, /adminStaffDirectoryPagination/);
  assert.match(api, /getAllStaffList: \(signal\) => request\('\/all-staff-list'/);
  assert.match(styles, /\.adminDeveloperDisclosure/);
  assert.match(styles, /\.adminStaffDirectoryTable/);
  assert.match(dashboard, /number: '00'/);
  assert.match(dashboard, /number: '07'/);
  assert.match(dashboard, /key: 'rooms'/);
  assert.match(dashboard, /number: '03·1'/);
  assert.match(dashboard, /rooms: value\.rooms !== false/);
  assert.match(dashboard, /label=\{visibility\.pages\[page\.key\] \? '顯示' : '隱藏'\}/);
  assert.doesNotMatch(dashboard, /label="隱藏 MENU 功能"/);
  assert.match(data, /pageVisibility/);
  assert.match(chrome, /pageVisibility/);
  assert.match(chrome, /pageNumbers/);
  assert.match(chrome, /"\/menu\/rooms": "rooms"/);
  assert.match(menu, /if\(!home\.pageVisibility\.menu\|\|!home\.pageVisibility\.rooms\)notFound\(\)/);
  assert.match(menu, /roomsVisible=\{home\.pageVisibility\.rooms\}/);
});

test('staff ordering settings expose buffer, staff nomination, and public service prices', async () => {
  const source = await readFile(new URL('../features/admin/staff/AdminStaffSettingsPage.jsx', import.meta.url), 'utf8');
  const archive = await readFile(new URL('../features/staff/components/StaffArchive.tsx', import.meta.url), 'utf8');
  const profile = await readFile(new URL('../features/staff/components/StaffProfile.tsx', import.meta.url), 'utf8');

  assert.match(source, /label="中間休息時間"><input type="number"/);
  assert.match(source, /label="開放指名"/);
  assert.match(source, /中間休息 \{item\.bufferMinutes\} 分鐘/);
  assert.match(source, /label="價格"><input type="number"/);
  assert.match(source, /label="價格文字（選填）"/);
  assert.match(source, /優先取代數值價格顯示/);
  assert.match(source, /label="時間"><input type="number"/);
  assert.match(source, /label="每位額外人數價格"><input type="number"/);
  assert.doesNotMatch(source, /label="可指名"/);
  assert.match(source, /isNominatable/);
  assert.match(source, /durationMinutes/);
  assert.match(source, /additionalPersonPrice/);
  assert.match(archive, /person\.isNominatable === true/);
  assert.match(profile, /service\.priceText\?\.trim\(\)/);
  assert.match(profile, /每位額外 \+\$\{gil\(service\.additionalPersonPrice\)\}/);
  assert.doesNotMatch(archive, /Temporary availability override/);
});

test('staff detail falls back to the live API when a character is absent from the snapshot', async () => {
  const source = await readFile(new URL('../features/staff/server/data.ts', import.meta.url), 'utf8');
  const page = await readFile(new URL('../app/staff/[id]/page.tsx', import.meta.url), 'utf8');
  const route = await readFile(new URL('../app/api/staff/[id]/route.ts', import.meta.url), 'utf8');

  assert.match(source, /export async function getStaffDetail/);
  assert.match(source, /snapshot\.details\[id\] \?\? null/);
  assert.match(source, /await request<\{data:StaffDetail\|null\}>/);
  assert.match(source, /error\.status === 404/);
  assert.match(page, /await getStaffDetail\(id\)/);
  assert.match(page, /if\(!staff\)notFound\(\)/);
  assert.match(route, /await getStaffDetail\(id\)/);
});

test('the detached public action returns to the top on desktop and mobile', async () => {
  const source = await readFile(new URL('../components/layout/SiteChrome.tsx', import.meta.url), 'utf8');
  const styles = await publicStyles();

  assert.match(source, /aria-label="回到頁面頂端"/);
  assert.match(source, />TOP<\/b>/);
  assert.match(source, /window\.scrollTo\(\{top:0/);
  assert.match(styles, /\.site-floating-top/);
  assert.match(styles, /position:fixed;z-index:82;top:auto;right:[^;]+;bottom:/);
  assert.match(styles, /\.site-floating-top b\{[^}]*font:900/);
  assert.match(styles, /\.site-floating-top span\{[^}]*display:inline-flex;align-items:center/);
  assert.doesNotMatch(styles, /\.site-floating-menu/);
});

test('the LD signature opens admin login only after five clicks', async () => {
  const source = await readFile(new URL('../features/home/components/HomeLanding.tsx', import.meta.url), 'utf8');
  const styles = await publicStyles();

  assert.match(source, /adminTriggerClicks\.current\+=1/);
  assert.match(source, /adminTriggerClicks\.current<5/);
  assert.match(source, /window\.location\.assign\("\/admin\/login"\)/);
  assert.match(source, /className="home-admin-trigger"[^>]+>LD<\/a> · 2026/);
  assert.match(styles, /\.home-admin-trigger\{[^}]*text-decoration:none/);
});

test('password recovery is linked from login and reset keys are permission-gated', async () => {
  const login = await readFile(new URL('../features/admin/auth/AdminLoginPage.jsx', import.meta.url), 'utf8');
  const recovery = await readFile(new URL('../features/admin/auth/AdminForgotPasswordPage.jsx', import.meta.url), 'utf8');
  const credentials = await readFile(new URL('../features/admin/dashboard/AdminCredentialTools.jsx', import.meta.url), 'utf8');
  const dashboard = await readFile(new URL('../features/admin/dashboard/AdminHomePage.jsx', import.meta.url), 'utf8');
  const routes = await readFile(new URL('../features/admin/shell/AdminRoutes.jsx', import.meta.url), 'utf8');
  const api = await readFile(new URL('../features/admin/api/client.js', import.meta.url), 'utf8');

  assert.match(login, /href="\/admin\/forgot-password"/);
  assert.match(login, /忘記密碼/);
  for (const field of ['帳號', '新密碼', '確認密碼', '驗證碼']) assert.match(recovery, new RegExp(`>${field}<`));
  assert.match(recovery, /adminApi\.resetPassword/);
  assert.match(recovery, /newPassword\.length < 8/);
  assert.match(recovery, /form\.newPassword !== form\.confirmPassword/);
  assert.match(credentials, /user\.role === 'developer' \|\| user\.role === 'manager'/);
  assert.match(credentials, /取得重設驗證碼/);
  assert.match(credentials, /adminApi\.getPasswordResetKey/);
  assert.match(credentials, /經理只能協助店員/);
  assert.match(dashboard, /canManageAll \? <AdminCredentialTools \/>/);
  assert.match(routes, /AdminForgotPasswordRoute/);
  assert.match(routes, /<AdminAnonymousRoute><AdminForgotPasswordPage/);
  assert.match(api, /\/auth\/password-reset-key/);
  assert.match(api, /\/auth\/forgot-password\/reset/);
});

test('admin login and shared controls stay readable in both themes', async () => {
  const login = await readFile(new URL('../features/admin/auth/AdminLoginPage.jsx', import.meta.url), 'utf8');
  const dashboard = await readFile(new URL('../features/admin/dashboard/AdminHomePage.jsx', import.meta.url), 'utf8');
  const preview = await readFile(new URL('../app/admin/preview/home/page.tsx', import.meta.url), 'utf8');
  const controls = await readFile(new URL('../styles/admin/layers/80-controls.css', import.meta.url), 'utf8');
  const modern = await readFile(new URL('../styles/admin/layers/50-modern.css', import.meta.url), 'utf8');
  const site = await readFile(new URL('../styles/admin/site.css', import.meta.url), 'utf8');

  assert.doesNotMatch(login, /請輸入後台人員帳號，進入管理者專屬區域/);
  assert.match(modern, /\.adminLoginShell \.adminLoginBrand\s*\{[\s\S]*transform:scale/);
  assert.match(modern, /\.adminLoginShell \.adminLoginForm label > span\s*\{[\s\S]*font-size:14px/);
  assert.match(controls, /\.adminTheme select option,[\s\S]*background-color:#fff/);
  assert.match(controls, /:root\[data-admin-theme="dark"\] \.adminTheme select option,[\s\S]*background-color:#172332/);
  assert.match(controls, /details:not\(\.adminDeveloperDisclosure\) > summary::after[\s\S]*content:"⌄"/);
  assert.match(controls, /details:not\(\.adminDeveloperDisclosure\)\[open\] > summary::after[\s\S]*content:"⌃"/);
  assert.match(controls, /adminDeveloperDisclosure\[open\][\s\S]*content:"⌃"/);
  assert.match(dashboard, /<i aria-hidden="true" \/>/);
  assert.match(preview, /<i aria-hidden="true" \/>/);
  assert.match(site, /@import "\.\/layers\/80-controls\.css"/);
});

test('developer can preview every operational dashboard from the admin landing page', async () => {
  const page = await readFile(new URL('../features/admin/operations/AdminRoleOperationsPage.tsx', import.meta.url), 'utf8');
  const routes = await readFile(new URL('../features/admin/shell/AdminRoutes.jsx', import.meta.url), 'utf8');
  const layout = await readFile(new URL('../features/admin/layout/AdminLayout.jsx', import.meta.url), 'utf8');

  assert.match(page, /const developerPreviewRoles: OperationalDashboardRole\[\] = \["service", "designated", "manager"\]/);
  assert.match(page, /if \(accountRole === "developer"\) return developerPreviewRoles/);
  assert.match(page, /開發者工作台預覽切換/);
  assert.match(page, /完整點單管理/);
  assert.doesNotMatch(routes, /user\?\.role === 'developer'\) navigate\('\/admin\/orders'\)/);
  assert.match(layout, /route: '\/admin', label: '營業工作台', index: '00', roles: \['developer', 'manager', 'clerk'\]/);
});

test('issued order pass URLs use the current web origin for display and copy', async () => {
  const source = await readFile(new URL('../features/admin/orders/AdminOrdersPage.jsx', import.meta.url), 'utf8');

  assert.match(source, /function publicOrderUrl\(value\)/);
  assert.match(source, /url\.protocol = window\.location\.protocol/);
  assert.match(source, /url\.host = window\.location\.host/);
  assert.match(source, /const orderUrl = publicOrderUrl\(issued\.orderUrl\)/);
  assert.match(source, /<code title=\{orderUrl\}>\{compactUrl\}<\/code>/);
  assert.match(source, /copy\(orderUrl, 'url'\)/);
});

test('issued order pass presents the API short URL as a shareable link', async () => {
  const source = await readFile(new URL('../features/admin/orders/AdminOrdersPage.jsx', import.meta.url), 'utf8');

  assert.match(source, /複製可直接分享給顧客/);
  assert.match(source, /code\.length > 10/);
  assert.match(source, /copy\(orderUrl, 'url'\)/);
});
