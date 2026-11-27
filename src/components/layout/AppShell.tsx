import { useEffect, useMemo } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  BookOpenText,
  CalendarDays,
  HeartHandshake,
  Home,
  LogOut,
  Moon,
  Sun,
  Users,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { ZeloLogo } from '../common/ZeloLogo';
import { useTheme } from '../../contexts/ThemeContext';
import { resetBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { expressiveFastSpatial } from '../../lib/motion';

interface NavItem {
  to: string;
  /** Rótulo curto exibido na pílula inferior e no Navigation Rail */
  label: string;
  /** Rótulo completo para acessibilidade / tooltip */
  fullLabel: string;
  icon: typeof Home;
  elderOnly?: boolean;
  enabled?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Início', fullLabel: 'Início', icon: Home },
  {
    to: '/programacao',
    label: 'Metas',
    fullLabel: 'Programação e metas',
    icon: CalendarDays,
  },
  {
    to: '/estudantes',
    label: 'Estudos',
    fullLabel: 'Estudantes da Bíblia',
    icon: Users,
  },
  {
    to: '/pastoreio',
    label: 'Grupo',
    fullLabel: 'Pastoreio do grupo',
    icon: HeartHandshake,
    elderOnly: true,
  },
  {
    to: '/discursos',
    label: 'Discursos',
    fullLabel: 'Discursos',
    icon: BookOpenText,
    elderOnly: true,
  },
];

const todayFormatter = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

function isNavItemActive(to: string, pathname: string): boolean {
  return to === '/' ? pathname === '/' : pathname.startsWith(to);
}

export function AppShell() {
  const { profile, user, signOut } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const location = useLocation();

  useEffect(() => {
    resetBodyScrollLock();
  }, [location.pathname]);

  const isElder = profile?.role === 'elder';

  const navItems = useMemo(
    () =>
      NAV_ITEMS.filter(
        (item) => item.enabled !== false && (!item.elderOnly || isElder),
      ),
    [isElder],
  );

  const displayName =
    profile?.display_name?.trim() ||
    user?.email?.split('@')[0] ||
    'Publicador';

  const todayLabel = todayFormatter.format(new Date());
  const themeLabel =
    resolvedTheme === 'dark'
      ? 'Alternar para modo claro'
      : 'Alternar para modo escuro';

  return (
    <div className="min-h-dvh bg-surface text-on-surface flex flex-col">
      {/* M3 Navigation Rail (tablet / desktop) */}
      <nav
        aria-label="Navegação principal"
        className="hidden md:flex fixed inset-y-0 left-0 z-40 w-[84px] h-dvh flex-col items-center bg-surface-container-low/90 backdrop-blur-xl border-r border-outline-variant/60 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1rem,env(safe-area-inset-bottom,0px))]"
      >
        <div className="shrink-0 pt-1">
          <ZeloLogo size="sm" />
        </div>

        <div className="flex-1 w-full flex flex-col items-center justify-center gap-3 py-6">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = isNavItemActive(item.to, location.pathname);

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                aria-label={item.fullLabel}
                title={item.fullLabel}
                className="group w-full flex flex-col items-center gap-1 py-0.5 select-none rounded-2xl focus-visible:outline-2 focus-visible:outline-primary"
              >
                <span className="relative h-8 w-14 rounded-full flex items-center justify-center">
                  {isActive ? (
                    <motion.span
                      layoutId="active-rail-pill"
                      transition={expressiveFastSpatial}
                      className="absolute inset-0 rounded-full bg-secondary-container"
                    />
                  ) : (
                    <span className="absolute inset-0 rounded-full transition-colors group-hover:bg-surface-container-highest" />
                  )}
                  <Icon
                    size={22}
                    strokeWidth={isActive ? 2.4 : 2}
                    className={`relative z-10 transition-colors ${
                      isActive
                        ? 'text-on-secondary-container'
                        : 'text-on-surface-variant group-hover:text-on-surface'
                    }`}
                  />
                </span>
                <span
                  className={`m3-label-medium leading-none truncate max-w-full px-1 transition-colors ${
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

        <div className="shrink-0 flex flex-col items-center gap-1">
          <motion.button
            type="button"
            onClick={toggleTheme}
            whileTap={{ scale: 0.9 }}
            transition={expressiveFastSpatial}
            aria-label={themeLabel}
            title={resolvedTheme === 'dark' ? 'Modo claro' : 'Modo escuro'}
            className="h-11 w-11 rounded-full text-on-surface-variant flex items-center justify-center hover:bg-surface-container-highest hover:text-on-surface transition-colors cursor-pointer"
          >
            {resolvedTheme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
          </motion.button>

          <motion.button
            type="button"
            onClick={() => void signOut()}
            whileTap={{ scale: 0.9 }}
            transition={expressiveFastSpatial}
            aria-label="Sair da conta"
            title="Sair"
            className="h-11 w-11 rounded-full text-on-surface-variant flex items-center justify-center hover:bg-error-container hover:text-on-error-container transition-colors cursor-pointer"
          >
            <LogOut size={20} />
          </motion.button>
        </div>
      </nav>

      {/* Top App Bar (mobile completo / tablet enxuto) */}
      <header
        className="sticky top-0 z-30 backdrop-blur-xl border-b pt-safe md:pl-[84px]"
        style={{
          background: 'var(--liquid-glass-bg)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="max-w-lg md:max-w-4xl lg:max-w-5xl mx-auto h-16 px-4 md:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <ZeloLogo size="sm" className="md:hidden" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="m3-title-medium text-on-surface truncate md:hidden">
                  Zelo
                </span>
                <span className="hidden md:inline m3-title-large text-on-surface truncate">
                  Olá, {displayName}
                </span>
                {isElder && (
                  <span className="px-2 py-0.5 rounded-full bg-tertiary-container text-on-tertiary-container m3-label-small shrink-0">
                    Ancião
                  </span>
                )}
              </div>
              <p className="m3-body-small text-on-surface-variant truncate md:hidden">
                Olá, {displayName}
              </p>
              <p className="hidden md:block m3-body-small text-on-surface-variant truncate first-letter:uppercase">
                {todayLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 md:hidden">
            <motion.button
              type="button"
              onClick={toggleTheme}
              whileTap={{ scale: 0.9 }}
              transition={expressiveFastSpatial}
              aria-label={themeLabel}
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

      {/* Conteúdo Principal: folga para a pílula inferior (mobile) ou para o Rail (tablet) */}
      <main className="flex-1 w-full md:pl-[84px] pb-[calc(env(safe-area-inset-bottom,0px)+108px)] md:pb-8">
        <div className="w-full max-w-lg md:max-w-4xl lg:max-w-5xl mx-auto px-4 md:px-8 pt-4 md:pt-6">
          <Outlet />
        </div>
      </main>

      {/* M3 Expressive Floating Navigation Dock (somente mobile) */}
      <nav
        aria-label="Navegação principal"
        className="md:hidden fixed left-1/2 -translate-x-1/2 z-30 w-[calc(100%-24px)] max-w-[420px] bottom-[calc(env(safe-area-inset-bottom,0px)+12px)] rounded-full backdrop-blur-xl border shadow-[0_8px_28px_rgba(0,0,0,0.16)] p-1.5"
        style={{
          background: 'var(--liquid-glass-bg)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="flex items-center justify-between gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = isNavItemActive(item.to, location.pathname);

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                aria-label={item.fullLabel}
                className="relative flex-1 min-w-0 h-[52px] rounded-full flex flex-col items-center justify-center gap-0.5 select-none"
              >
                {isActive && (
                  <motion.span
                    layoutId="active-nav-pill"
                    transition={expressiveFastSpatial}
                    className="absolute inset-0 rounded-full bg-secondary-container"
                  />
                )}
                <Icon
                  size={20}
                  strokeWidth={isActive ? 2.4 : 2}
                  className={`relative z-10 transition-colors ${
                    isActive
                      ? 'text-on-secondary-container'
                      : 'text-on-surface-variant'
                  }`}
                />
                <span
                  className={`relative z-10 m3-label-small leading-none truncate max-w-full px-1 transition-colors ${
                    isActive
                      ? 'text-on-secondary-container'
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
