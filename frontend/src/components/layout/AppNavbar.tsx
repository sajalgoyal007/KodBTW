import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { Code2, LogOut, LayoutDashboard, BarChart2, Trophy, Terminal, UserCircle, Medal, Menu, X, ChevronDown, CalendarDays, BookOpenCheck } from 'lucide-react';
import { ThemeToggle } from '../common/ThemeToggle';

const navItems = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { label: 'Practice log', path: '/dashboard?view=practice', icon: BookOpenCheck },
  { label: 'Analytics', path: '/analytics', icon: BarChart2 },
  { label: 'Contests', path: '/contests', icon: Trophy },
  { label: 'Calendar', path: '/contest-calendar', icon: CalendarDays },
  { label: 'Leaderboard', path: '/leaderboard', icon: Medal },
  { label: 'My profile', path: '/profile', icon: UserCircle },
  { label: 'Coding profiles', path: '/coding-profiles', icon: Terminal },
];

export const AppNavbar: React.FC = () => {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const location = useLocation();

  const current = location.pathname === '/dashboard' && new URLSearchParams(location.search).get('view') === 'practice'
    ? '/dashboard?view=practice' : location.pathname;
  React.useEffect(() => { setMobileOpen(false); setProfileOpen(false); }, [current]);
  React.useEffect(() => {
    if (!mobileOpen && !profileOpen) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') { setMobileOpen(false); setProfileOpen(false); } };
    const dismiss = (event: PointerEvent) => {
      if (!(event.target instanceof Element)) return;
      if (!event.target.closest('.profile-menu-wrap')) setProfileOpen(false);
      if (!event.target.closest('.primary-nav, .mobile-menu-toggle')) setMobileOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    window.addEventListener('keydown', close);
    return () => { window.removeEventListener('keydown', close); document.removeEventListener('pointerdown', dismiss); };
  }, [mobileOpen, profileOpen]);

  return <header className="app-header">
    <div className="app-header-inner">
      <Link to="/dashboard" className="brand" aria-label="KodBTW dashboard">
        <span className="brand-mark"><Code2 size={19} /></span><span>Kod<span className="brand-accent">BTW</span></span>
      </Link>
      <nav id="primary-navigation" className={`primary-nav ${mobileOpen ? 'is-open' : ''}`} aria-label="Primary navigation">
        {navItems.map(({ label, path, icon: Icon }) => <Link key={path} to={path} aria-current={current===path ? 'page' : undefined} className={`nav-link${current===path ? ' active' : ''}`}>
          <Icon size={16} aria-hidden="true" /><span>{label}</span>
        </Link>)}
      </nav>
      <div className="header-actions">
        <ThemeToggle />
        <div className="profile-menu-wrap">
          <button className="profile-menu-trigger" onClick={() => setProfileOpen((open) => !open)} aria-label={`${profileOpen ? 'Close' : 'Open'} profile menu for ${user?.name || 'account'}`} aria-expanded={profileOpen} aria-haspopup="menu">
            <span className="avatar">{(user?.name || 'U').slice(0, 1).toUpperCase()}</span>
            <span className="profile-name">{user?.name}</span><ChevronDown size={14} />
          </button>
          {profileOpen && <div className="profile-menu" role="menu">
            <Link to="/profile" role="menuitem"><UserCircle size={16} /> Developer Profile</Link>
            <button role="menuitem" onClick={logout}><LogOut size={16} /> Sign out</button>
          </div>}
        </div>
        <button className="icon-button mobile-menu-toggle" aria-label={mobileOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={mobileOpen} aria-controls="primary-navigation" onClick={() => setMobileOpen((open) => !open)}>
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
    </div>
  </header>;
};
