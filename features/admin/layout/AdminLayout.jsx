import {AdminNotificationBell} from '@/features/admin/notifications/AdminNotificationCenter';
import { useEffect, useMemo, useState } from 'react';
import { useAdminAuth } from '@/features/admin/auth/AdminAuthContext';
import { AdminButton } from '@/features/admin/shared/AdminShared.jsx';
import { AdminToolbarRefreshSlot } from '@/features/admin/shared/AdminToolbar';
import { AdminBackToTop } from '@/features/admin/shared/AdminBackToTop';
import { BgmControls } from '@/components/bgm/BgmControls';

const allGroups = [
  { label: '營運', items: [
    { route: '/admin', label: '營業工作台', index: '01', roles: ['developer', 'manager', 'clerk'] },
    { route: '/admin/order-list', label: '訂單查詢', index: '02', roles: ['developer', 'manager', 'clerk'] },
    { route: '/admin/rooms/service', label: '包廂訂購', index: '03', roles: ['developer', 'manager', 'clerk'] },
    { route: '/admin/notifications', label: '通知中心', index: '04', roles: ['developer','manager','clerk'] },
    { route: '/admin/bgm', label: '音樂播放', index: '05', roles: ['developer', 'manager', 'clerk'] },
  ] },
  { label: '營運管理', items: [
    { route: '/admin/overview', label: '營運總覽', index: '11', roles: ['developer', 'manager', 'clerk'] },
    { route: '/admin/duty-planning', label: '值班規劃', index: '12', roles: ['developer', 'manager', 'clerk'] },
    { route: '/admin/settlement', label: '結算工作臺', index: '14', roles: ['developer', 'manager', 'clerk'] },
  ] },
  { label: '顧客與互動', items: [
    { route: '/admin/customers', label: '歷史顧客', index: '21', roles: ['developer', 'manager', 'clerk'] },
    { route: '/admin/deliveries', label: '作品交付', index: '22', roles: ['developer', 'manager', 'clerk'] },
    { route: '/admin/guestbook', label: '留言板管理', index: '23', roles: ['developer', 'manager', 'clerk'] },
  ] },
  { label: '公開網站內容', items: [
    { route: '/admin/home', label: '首頁設定', index: '31', roles: ['developer', 'manager'] },
    { route: '/admin/staff', label: '店員設定', index: '32', roles: ['developer', 'manager', 'clerk'] },
    { route: '/admin/events', label: '活動頁設定', index: '33', roles: ['developer', 'manager'] },
    { route: '/admin/menu', label: '菜單設定', index: '34', roles: ['developer', 'manager'] },
    { route: '/admin/rooms', label: '包廂設定', index: '35', roles: ['developer', 'manager', 'clerk'] },
  ] },
  { label: '進階工具', items: [
    { route: '/admin/orders', label: '完整點單管理', index: '99', roles: ['developer', 'manager', 'clerk'] },
  ] },
];

export function AdminLayout({ route, navigate, children }) {
  const { user, logout } = useAdminAuth();
  const groups = useMemo(() => allGroups.map((group) => ({ ...group, items: group.items.filter((item) => item.roles.includes(user.role)) })).filter((group) => group.items.length), [user.role]);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [themeReady, setThemeReady] = useState(false);

  useEffect(() => {
    try {
      setIsDarkMode(window.localStorage.getItem('lucid-dream-admin-theme') === 'dark');
    } catch {
      setIsDarkMode(false);
    }
    setThemeReady(true);
  }, []);

  useEffect(() => {
    if (!themeReady) return;
    document.documentElement.dataset.adminTheme = isDarkMode ? 'dark' : 'light';
    try {
      window.localStorage.setItem('lucid-dream-admin-theme', isDarkMode ? 'dark' : 'light');
    } catch {
      // The current session still follows the selected theme without persistence.
    }
  }, [isDarkMode, themeReady]);

  const handleNavigate = (nextRoute) => {
    navigate(nextRoute);
    setIsMenuOpen(false);
  };

  const handleLogout = async () => {
    await logout();
    handleNavigate('/admin/login');
  };

  return (
    <main className="adminShell">
      <header className={`adminTopbar ${isMenuOpen ? 'isMenuOpen' : ''}`.trim()}>
        <div className="adminTopbarScroll">
          <div className="adminTopbarBrand">
            <span className="adminTopbarMark"><img src="/favicon.ico" alt="" /></span>
            <span className="adminTopbarBrandCopy"><strong>清醒夢</strong><small>LUCID DREAM</small></span>
            <button className="adminBackToSite adminBrandSiteLink" type="button" onClick={() => handleNavigate('/home')}>↗ 公開網站</button>
          </div>
          <button
            className="adminMenuButton"
            type="button"
            aria-label="切換後台導覽選單"
            aria-expanded={isMenuOpen}
            onClick={() => setIsMenuOpen((current) => !current)}
          >
            <span />
            <span />
            <span />
          </button>
          <div className="adminSidebarBgm"><BgmControls /></div>
          <nav className={`adminNav ${isMenuOpen ? 'isOpen' : ''}`} aria-label="後台功能選單">
            {groups.map((group) => <section className="adminNavGroup" key={group.label}>
              <p className="adminNavLabel">{group.label}</p>
              {group.items.map((item) => <button key={item.route} className={route === item.route ? 'isActive' : ''} aria-current={route === item.route ? 'page' : undefined} type="button" onClick={() => handleNavigate(item.route)}><span className="adminNavIndex">{item.index}</span><span className="adminNavText">{item.label}</span></button>)}
            </section>)}
          </nav>
          <div className="adminTopbarUtilities">
            <div className="adminToolbarActions">
              <AdminToolbarRefreshSlot/>
              <AdminNotificationBell/>
            </div>
            <div className="adminAccount">
              <div className="adminAccountIdentity"><small>目前登入</small><strong>{user.displayName}</strong><span>{user.roleLabel}</span></div>
              <AdminButton
                variant="ghost"
                className="adminThemeToggle"
                aria-pressed={isDarkMode}
                aria-label={isDarkMode ? '切換為淺色模式' : '切換為暗色模式'}
                title={isDarkMode ? '切換為淺色模式' : '切換為暗色模式'}
                disabled={!themeReady}
                onClick={() => setIsDarkMode((current) => !current)}
              >
                {isDarkMode ? '☀' : '☾'}
              </AdminButton>
              <AdminButton variant="ghost" onClick={handleLogout}>登出</AdminButton>
            </div>
          </div>
        </div>
      </header>

      <div className="adminWorkspace">
        <div className="adminContent">{children}</div>
      </div>
      <AdminBackToTop />
    </main>
  );
}
