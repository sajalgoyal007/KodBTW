import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import {
  Search,
  Code2,
  LogOut,
  LayoutDashboard,
  BarChart2,
  Trophy,
  Terminal,
  UserCircle,
  Medal,
  Menu,
  X,
  ChevronDown,
  CalendarDays,
  BookOpenCheck,
} from 'lucide-react';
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

  const current =
    location.pathname === '/dashboard' && new URLSearchParams(location.search).get('view') === 'practice'
      ? '/dashboard?view=practice'
      : location.pathname;
  React.useEffect(() => {
    setMobileOpen(false);
    setProfileOpen(false);
  }, [location.key]);
  React.useEffect(() => {
    if (!mobileOpen && !profileOpen) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        setProfileOpen(false);
      }
    };
    const dismiss = (event: PointerEvent) => {
      if (!(event.target instanceof Element)) return;
      if (!event.target.closest('.profile-menu-wrap')) setProfileOpen(false);
      if (!event.target.closest('.primary-nav, .mobile-menu-toggle')) setMobileOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('keydown', close);
      document.removeEventListener('pointerdown', dismiss);
    };
  }, [mobileOpen, profileOpen]);

  const dialog = React.useRef<HTMLDialogElement>(null);
  const input = React.useRef<HTMLInputElement>(null);
  const [query, search] = useState('');
  const [cursor, move] = useState(0);
  const matches = navItems.filter((item) => item.label.toLowerCase().includes(query.trim().toLowerCase()));
  const jump = React.useCallback(() => {
    setProfileOpen(false);
    setMobileOpen(false);
    search('');
    move(0);
    dialog.current?.showModal();
    input.current?.focus();
  }, []);
  React.useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if (
        !(e.ctrlKey || e.metaKey) ||
        e.key.toLowerCase() !== 'k' ||
        document.querySelector('dialog[open], [aria-modal="true"]')
      )
        return;
      e.preventDefault();
      jump();
    };
    const desktop = matchMedia('(min-width:960px)');
    const close = () => setMobileOpen(false);
    desktop.addEventListener('change', close);
    window.addEventListener('keydown', shortcut);
    return () => {
      desktop.removeEventListener('change', close);
      window.removeEventListener('keydown', shortcut);
    };
  }, [jump]);
  return (
    <header className="app-header">
      <div className="app-header-inner">
        <Link to="/dashboard" className="brand" aria-label="KodBTW dashboard">
          <span className="brand-mark">
            <Code2 size={19} />
          </span>
          <span>
            Kod<span className="brand-accent">BTW</span>
          </span>
        </Link>
        <button
          type="button"
          className="ws-jump"
          onClick={jump}
          aria-haspopup="dialog"
          aria-keyshortcuts="Control+k Meta+k"
        >
          <Search size={15} />
          Jump to<kbd>⌘ / Ctrl K</kbd>
        </button>
        <dialog
          className="ws-switch"
          ref={dialog}
          aria-label="Jump to a page"
          onClick={(e) => {
            if (e.target === dialog.current) dialog.current.close();
          }}
        >
          <div className="kb-row">
            <Search size={18} />
            <input
              ref={input}
              aria-label="Find a page"
              placeholder="Find a page"
              value={query}
              onChange={(e) => {
                search(e.target.value);
                move(0);
              }}
              onKeyDown={(e) => {
                if (!matches.length) return;
                const links = dialog.current?.querySelectorAll('a');
                if (e.key === 'Enter') links?.[cursor]?.click();
                if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                  e.preventDefault();
                  const next = (cursor + matches.length + (e.key === 'ArrowDown' ? 1 : -1)) % matches.length;
                  move(next);
                  links?.[next]?.scrollIntoView({ block: 'nearest' });
                }
              }}
            />
            <button className="icon-button" aria-label="Close search" onClick={() => dialog.current?.close()}>
              <X size={18} />
            </button>
          </div>
          <div aria-live="polite">
            {matches.map(({ path, icon: Icon, label }, index) => (
              <Link
                key={path}
                to={path}
                aria-current={cursor === index ? 'true' : undefined}
                onClick={() => dialog.current?.close()}
              >
                <Icon size={16} />
                {label}
              </Link>
            ))}
            {!matches.length && <p>No matching pages</p>}
          </div>
        </dialog>
        <nav
          id="primary-navigation"
          className={`primary-nav ${mobileOpen ? 'is-open' : ''}`}
          aria-label="Primary navigation"
        >
          {navItems.map(({ label, path, icon: Icon }) => (
            <Link
              key={path}
              to={path}
              aria-current={current === path ? 'page' : undefined}
              className={`nav-link${current === path ? ' active' : ''}`}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          <ThemeToggle />
          <div className="profile-menu-wrap">
            <button
              className="profile-menu-trigger"
              onClick={() => setProfileOpen((open) => !open)}
              aria-label={`${profileOpen ? 'Close' : 'Open'} profile menu for ${user?.name || 'account'}`}
              aria-expanded={profileOpen}
              aria-haspopup="menu"
            >
              <span className="avatar">{(user?.name || 'U').slice(0, 1).toUpperCase()}</span>
              <span className="profile-name">{user?.name}</span>
              <ChevronDown size={14} />
            </button>
            {profileOpen && (
              <div className="profile-menu" role="menu">
                <Link to="/profile" role="menuitem">
                  <UserCircle size={16} /> Developer Profile
                </Link>
                <button role="menuitem" onClick={logout}>
                  <LogOut size={16} /> Sign out
                </button>
              </div>
            )}
          </div>
          <button
            className="icon-button mobile-menu-toggle"
            aria-label={mobileOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={mobileOpen}
            aria-controls="primary-navigation"
            onClick={() => setMobileOpen((open) => !open)}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
    </header>
  );
};
