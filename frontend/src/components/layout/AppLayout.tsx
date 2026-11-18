import { Compass, LogOut, Map, Plus, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/useAuth';
import { CreateTripModal } from '@/components/trips/CreateTripModal';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { ThemeToggle } from '@/theme/ThemeToggle';
import { Logo } from './Logo';

const navItems = [
  { to: '/', label: 'Explore', icon: Compass, end: true, auth: false },
  { to: '/following', label: 'Following', icon: Users, end: false, auth: true },
  { to: '/trips', label: 'My trips', icon: Map, end: false, auth: true },
];

/**
 * @description Shell of every page: sticky translucent top bar on desktop,
 * bottom tab bar on mobile, and the routed page in between (`<Outlet />`).
 */
export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const items = navItems.filter((item) => !item.auth || user);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition',
      isActive
        ? 'bg-brand-50 text-brand-800 dark:text-brand-400'
        : 'text-ink-soft hover:bg-subtle hover:text-ink',
    );

  return (
    <div className="min-h-screen pb-20 md:pb-0">
      <header className="sticky top-0 z-[500] border-b border-line/70 bg-surface/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {items.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
                <item.icon className="h-4 w-4" aria-hidden />
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            {user ? (
              <>
                <Button
                  size="sm"
                  onClick={() => setCreating(true)}
                  className="hidden sm:inline-flex"
                >
                  <Plus className="h-4 w-4" /> New trip
                </Button>
                <Link
                  to={`/u/${user.username}`}
                  className="rounded-full transition hover:opacity-90"
                  title="Your profile"
                >
                  <Avatar name={user.displayName} src={user.avatarUrl} size="sm" />
                </Link>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    logout();
                    navigate('/');
                  }}
                  aria-label="Log out"
                  title="Log out"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => navigate('/login')}>
                  Log in
                </Button>
                <Button size="sm" onClick={() => navigate('/register')}>
                  Sign up
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <Outlet />
      </main>

      <footer className="mx-auto mt-16 hidden max-w-7xl border-t border-line px-6 py-8 text-sm text-ink-muted md:block">
        <div className="flex items-center justify-between">
          <span>© {new Date().getFullYear()} Itinera · Plan trips together.</span>
          <span>Maps © OpenStreetMap contributors · Photos from Unsplash</span>
        </div>
      </footer>

      {/* Mobile bottom navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-[500] flex items-center justify-around border-t border-line bg-card/90 px-2 py-2 backdrop-blur-xl md:hidden"
        aria-label="Mobile"
      >
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-semibold',
                isActive ? 'text-brand-700 dark:text-brand-400' : 'text-ink-muted',
              )
            }
          >
            <item.icon className="h-5 w-5" aria-hidden />
            {item.label}
          </NavLink>
        ))}
        {user && (
          <button
            onClick={() => setCreating(true)}
            className="flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-semibold text-ink-muted"
          >
            <Plus className="h-5 w-5" aria-hidden />
            New
          </button>
        )}
      </nav>

      <CreateTripModal open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
