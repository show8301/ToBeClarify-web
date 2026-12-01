"use client";
import {AdminNotificationsPage} from '@/features/admin/notifications/AdminNotificationCenter';
import { AdminBgmPage } from '@/features/admin/bgm/AdminBgmPage';
import {NotificationOrderPage} from '@/features/admin/notifications/NotificationOrderPage';

export function AdminNotificationOrderRoute({orderId}) {
  return <AdminProtectedRoute><NotificationOrderPage key={orderId} orderId={orderId}/></AdminProtectedRoute>;
}

import { useCallback, useEffect } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useAdminAuth } from '@/features/admin/auth/AdminAuthContext';
import { AdminGuestbookPage } from '@/features/admin/guestbook/AdminGuestbookPage';
import { AdminCustomersPage } from '@/features/admin/customers/AdminCustomersPage';
import { AdminDeliveriesPage } from '@/features/admin/deliveries/AdminDeliveriesPage';
import { AdminForgotPasswordPage } from '@/features/admin/auth/AdminForgotPasswordPage.jsx';
import { AdminLoginPage } from '@/features/admin/auth/AdminLoginPage.jsx';
import { AdminHomePage } from '@/features/admin/dashboard/AdminHomePage.jsx';
import { AdminRoleOperationsPage } from '@/features/admin/operations/AdminRoleOperationsPage.tsx';
import { AdminEventsPage } from '@/features/admin/events/AdminEventsPage.jsx';
import { AdminHomeSettingsPage } from '@/features/admin/home/AdminHomeSettingsPage.jsx';
import { AdminLayout } from '@/features/admin/layout/AdminLayout.jsx';
import { AdminOrderListPage } from '@/features/admin/media/AdminOrderListPage.jsx';
import { AdminMenuPage } from '@/features/admin/menu/AdminMenuPage.jsx';
import { AdminOrdersPage } from '@/features/admin/orders/AdminOrdersPage.jsx';
import { AdminStaffSettingsPage } from '@/features/admin/staff/AdminStaffSettingsPage.jsx';
import { AdminDutyPlanningPage } from '@/features/admin/duty-planning/AdminDutyPlanningPage.tsx';
import { AdminRoomsPage } from '@/features/admin/rooms/AdminRoomsPage.jsx';
import { AdminRoomServicePage } from '@/features/admin/rooms/AdminRoomServicePage.tsx';
import { AdminSettlementPage } from '@/features/admin/settlement/AdminSettlementPage.tsx';

const managerRoles = ['developer', 'manager'];

function useAdminNavigation() {
  const router = useRouter();
  return useCallback((route) => router.push(route), [router]);
}

function AdminDashboardLanding({ navigate }) {
  return <AdminRoleOperationsPage navigate={navigate} />;
}

function AdminProtectedRoute({ children, roles }) {
  const pathname = usePathname();
  const navigate = useAdminNavigation();
  const { loading, user, error } = useAdminAuth();
  const isAllowed = !roles || roles.includes(user?.role);

  useEffect(() => {
    if (!loading && !user) navigate('/admin/login');
    else if (!loading && user && !isAllowed) navigate('/admin/staff');
  }, [isAllowed, loading, navigate, user]);

  if (loading) return <AdminLoading />;
  if (error) return <AdminError error={error} />;
  if (!user || !isAllowed) return null;
  return <AdminLayout key={`${user.id}:${user.role}`} route={pathname} navigate={navigate}>{children}</AdminLayout>;
}

function AdminAnonymousRoute({ children, redirectAuthenticated = false }) {
  const navigate = useAdminNavigation();
  const { loading, user, error } = useAdminAuth();

  useEffect(() => {
    if (!loading && redirectAuthenticated && user) navigate('/admin');
  }, [loading, navigate, redirectAuthenticated, user]);

  if (loading) return <AdminLoading />;
  if (error) return <AdminError error={error} />;
  if (redirectAuthenticated && user) return null;
  return children;
}

export function AdminDashboardRoute() {
  const navigate = useAdminNavigation();
  return <AdminProtectedRoute><AdminDashboardLanding navigate={navigate} /></AdminProtectedRoute>;
}

export function AdminOverviewRoute() {
  const navigate = useAdminNavigation();
  return <AdminProtectedRoute><AdminHomePage navigate={navigate} /></AdminProtectedRoute>;
}

export function AdminHomeSettingsRoute() {
  return <AdminProtectedRoute roles={managerRoles}><AdminHomeSettingsPage /></AdminProtectedRoute>;
}

export function AdminStaffSettingsRoute() {
  return <AdminProtectedRoute><AdminStaffSettingsPage /></AdminProtectedRoute>;
}

export function AdminDutyPlanningRoute() {
  const navigate = useAdminNavigation();
  return <AdminProtectedRoute><AdminDutyPlanningPage navigate={navigate} /></AdminProtectedRoute>;
}

export function AdminRoomsRoute() {
  return <AdminProtectedRoute><AdminRoomsPage /></AdminProtectedRoute>;
}

export function AdminRoomServiceRoute() {
  return <AdminProtectedRoute><AdminRoomServicePage /></AdminProtectedRoute>;
}

export function AdminSettlementRoute() {
  return <AdminProtectedRoute><AdminSettlementPage /></AdminProtectedRoute>;
}

export function AdminEventsRoute() {
  return <AdminProtectedRoute roles={managerRoles}><AdminEventsPage /></AdminProtectedRoute>;
}

export function AdminMenuRoute() {
  return <AdminProtectedRoute roles={managerRoles}><AdminMenuPage /></AdminProtectedRoute>;
}

export function AdminGuestbookRoute() {
  return <AdminProtectedRoute><AdminGuestbookPage /></AdminProtectedRoute>;
}

export function AdminOrdersRoute() {
  return <AdminProtectedRoute><AdminOrdersPage /></AdminProtectedRoute>;
}

export function AdminCustomersRoute() {
  return <AdminProtectedRoute><AdminCustomersPage /></AdminProtectedRoute>;
}

export function AdminDeliveriesRoute() {
  const searchParams = useSearchParams();
  return <AdminProtectedRoute><AdminDeliveriesPage key={searchParams.toString()} /></AdminProtectedRoute>;
}

export function AdminOrderListRoute() {
  const searchParams = useSearchParams();
  return <AdminProtectedRoute><AdminOrderListPage key={searchParams.toString()} /></AdminProtectedRoute>;
}

export function AdminLoginRoute() {
  const navigate = useAdminNavigation();
  return <AdminAnonymousRoute redirectAuthenticated><AdminLoginPage navigate={navigate} /></AdminAnonymousRoute>;
}

export function AdminForgotPasswordRoute() {
  const navigate = useAdminNavigation();
  return <AdminAnonymousRoute><AdminForgotPasswordPage navigate={navigate} /></AdminAnonymousRoute>;
}

function AdminLoading() {
  return <main className="adminState" role="status"><div className="adminStateMark">LD</div><p>正在確認後台通行資格…</p></main>;
}

function AdminError({ error }) {
  return <main className="adminState adminStateError" role="alert"><div className="adminStateMark">!</div><h1>後台暫時無法連線</h1><p>{error.message}</p></main>;
}

export function AdminNotificationsRoute(){return <AdminProtectedRoute><AdminNotificationsPage/></AdminProtectedRoute>;}

export function AdminBgmRoute() {
  return <AdminProtectedRoute><AdminBgmPage /></AdminProtectedRoute>;
}
