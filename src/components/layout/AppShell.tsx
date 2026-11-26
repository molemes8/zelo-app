import { useMemo } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  CalendarDays,
  HeartHandshake,
  Home,
  LogOut,
  Moon,
  Sun,
  Users,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { expressiveFastSpatial } from '../../lib/motion';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Home;
}

export function AppShell() {
  const { profile, user, signOut } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const location = useLocation();

  const isElder = profile?.role === 'elder';

  const navItems = useMemo<NavItem[]>(() => {
    const base: NavItem[] = [
      { to: '/', label: 'Início', icon: Home },
      { to: '/programacao', label: 'Programação', icon: CalendarDays },
      { to: '/estudantes', label: 'Estudantes', icon: Users },
    ];

    if (isElder) {
      base.push({
        to: '/pastoreio',
        label: 'Pastoreio',
        icon: HeartHandshake,
      });
    }

    return base;
  }, [isElder]);

  const displayName =
    profile?.display_name?.trim() ||
    user?.email?.split('@')[0] ||
    'Publicador';

  return (
    <div className="min-h-dvh bg-surface text-on-surface flex flex-col">
      {/* Top App Bar */}
      <header className="sticky top-0 z-30 bg-surface/90 backdrop-blur-md border-b border-outline-variant/30 pt-safe">
        <div className="max-w-lg mx-auto h-16 px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-primary text-on-primary flex items-center justify-center shrink-0">
              <span className="m3-title-large">Z</span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="m3-title-medium text-on-surface truncate">
                  Zelo
                </span>
                {isElder && (
                  <span className="px-2 py-0.5 rounded-full bg-tertiary-container text-on-tertiary-container m3-label-small">
                    Ancião
                  </span>
                )}
              </div>
              <p className="m3-body-small text-on-surface-variant truncate">
                Olá, {displayName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <motion.button
              type="button"
              onClick={toggleTheme}
              whileTap={{ scale: 0.9 }}
              transition={expressiveFastSpatial}
              aria-label={
                resolvedTheme === 'dark'
                  ? 'Alternar para modo claro'
                  : 'Alternar para modo escuro'
              }
              title={resolvedTheme === 'dark' ? 'Modo claro' : 'Modo escuro'}
              className="h-10 w-10 rounded-full bg-surface-container-high text-on-surface-variant flex items-center justify-center hover:bg-surface-container-highest transition-colors cursor-pointer"
            >
              {resolvedTheme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
            </motion.button>

            <motion.button
              type="button"
              onClick={() => void signOut()}
              whileTap={{ scale: 0.9 }}
              transition={expressiveFastSpatial}
              aria-label="Sair da conta"
              title="Sair"
              className="h-10 w-10 rounded-full bg-surface-container-high text-on-surface-variant flex items-center justify-center hover:bg-error-container hover:text-on-error-container transition-colors cursor-pointer"
            >
              <LogOut size={19} />
            </motion.button>
          </div>
        </div>
      </header>

      {/* Conteúdo Principal com folga para a M3 Navigation Bar inferior */}
      <main className="flex-1 w-full max-w-lg mx-auto px-4 pt-4 pb-28">
        <Outlet />
      </main>

      {/* M3 Bottom Navigation Bar fixa */}
      <nav
        aria-label="Navegação principal"
        className="fixed bottom-0 inset-x-0 z-40 bg-surface-container border-t border-outline-variant/30 nav-pb-safe"
      >
        <div className="max-w-lg mx-auto px-2 pt-2 flex items-center justify-around">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.to === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(item.to);

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className="flex-1 flex flex-col items-center justify-center gap-1 py-1 select-none"
              >
                <div className="relative w-16 h-8 flex items-center justify-center">
                  {isActive && (
                    <motion.span
                      layoutId="m3-nav-pill"
                      transition={expressiveFastSpatial}
                      className="absolute inset-0 rounded-full bg-secondary-container"
                    />
                  )}
                  <Icon
                    size={21}
                    strokeWidth={isActive ? 2.4 : 2}
                    className={`relative z-10 transition-colors ${
                      isActive
                        ? 'text-on-secondary-container'
                        : 'text-on-surface-variant'
                    }`}
                  />
                </div>
                <span
                  className={`m3-label-medium transition-colors ${
                    isActive
                      ? 'text-on-surface font-semibold'
                      : 'text-on-surface-variant'
                  }`}
                >
                  {item.label}
                </span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
