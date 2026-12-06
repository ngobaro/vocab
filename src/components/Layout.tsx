import { Link, NavLink, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../lib/auth';

export function RequireAuth() {
  const { user } = useAuth();
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

export function Layout() {
  const { user, logout } = useAuth();
  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">📚 Vocab</Link>
        <nav>
          <NavLink to="/" end>Trang chủ</NavLink>
          <NavLink to="/stats">Thống kê</NavLink>
        </nav>
        <div className="spacer" />
        <span className="muted hide-sm">{user?.phone}</span>
        <button className="btn ghost small" onClick={logout}>Đăng xuất</button>
      </header>
      <main className="container"><Outlet /></main>
    </>
  );
}
