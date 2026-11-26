import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Moon,
  Sun,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  expressiveDefaultSpatial,
  expressiveFastSpatial,
} from '../lib/motion';

function translateAuthError(message: string): string {
  const normalized = message.toLowerCase();
  if (normalized.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos.';
  }
  if (normalized.includes('email not confirmed')) {
    return 'E-mail ainda não confirmado no Supabase Auth.';
  }
  if (normalized.includes('network') || normalized.includes('fetch')) {
    return 'Sem conexão com o servidor. Verifique sua internet.';
  }
  return message;
}

export function LoginPage() {
  const { user, signIn } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage('Informe seu e-mail e sua senha.');
      return;
    }

    setIsSubmitting(true);
    try {
      await signIn(email, password);
    } catch (error) {
      const msg =
        error instanceof Error
          ? translateAuthError(error.message)
          : 'Não foi possível entrar.';
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-surface text-on-surface flex flex-col justify-between px-5 py-6 pt-safe pb-safe">
      {/* Top Bar minimalista com alternador rápido de tema */}
      <div className="w-full max-w-md mx-auto flex items-center justify-end">
        <motion.button
          type="button"
          onClick={toggleTheme}
          whileTap={{ scale: 0.92 }}
          transition={expressiveFastSpatial}
          aria-label={
            resolvedTheme === 'dark' ? 'Mudar para modo claro' : 'Mudar para modo escuro'
          }
          className="h-11 w-11 rounded-full bg-surface-container-high text-on-surface-variant flex items-center justify-center hover:bg-surface-container-highest transition-colors"
        >
          {resolvedTheme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
        </motion.button>
      </div>

      {/* Card principal de Login */}
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={expressiveDefaultSpatial}
        className="w-full max-w-md mx-auto my-auto"
      >
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 h-16 w-16 rounded-[22px] bg-primary text-on-primary flex items-center justify-center shadow-sm">
            <span className="m3-headline-large tracking-tight">Z</span>
          </div>
          <h1 className="m3-headline-large text-on-surface">Zelo</h1>
          <p className="m3-body-medium text-on-surface-variant mt-1">
            Acesso exclusivo para controle pessoal de pregação
          </p>
        </div>

        {!isSupabaseConfigured && (
          <div className="mb-4 rounded-2xl bg-tertiary-container text-on-tertiary-container p-4 flex items-start gap-3">
            <AlertCircle size={20} className="shrink-0 mt-0.5" />
            <p className="m3-body-small">
              Defina <code className="font-semibold">VITE_SUPABASE_URL</code> e{' '}
              <code className="font-semibold">VITE_SUPABASE_ANON_KEY</code> no arquivo{' '}
              <code className="font-semibold">.env</code> para habilitar o login.
            </p>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="rounded-[28px] bg-surface-container-low p-6 border border-outline-variant/40 space-y-4"
          noValidate
        >
          <div>
            <label
              htmlFor="zelo-email"
              className="block m3-label-medium text-on-surface-variant mb-1.5"
            >
              E-mail
            </label>
            <div className="relative">
              <Mail
                size={18}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none"
              />
              <input
                id="zelo-email"
                type="email"
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                className="w-full h-12 pl-10 pr-4 rounded-2xl bg-surface-container-lowest text-on-surface border border-outline-variant focus:border-primary focus:outline-none m3-body-large transition-colors"
                required
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="zelo-password"
              className="block m3-label-medium text-on-surface-variant mb-1.5"
            >
              Senha
            </label>
            <div className="relative">
              <Lock
                size={18}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none"
              />
              <input
                id="zelo-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-12 pl-10 pr-12 rounded-2xl bg-surface-container-lowest text-on-surface border border-outline-variant focus:border-primary focus:outline-none m3-body-large transition-colors"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high transition-colors"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl bg-error-container text-on-error-container px-3.5 py-2.5 flex items-center gap-2.5 m3-body-small"
            >
              <AlertCircle size={16} className="shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <motion.button
            type="submit"
            disabled={isSubmitting}
            whileTap={{ scale: 0.97 }}
            transition={expressiveFastSpatial}
            className="w-full h-12 rounded-full bg-primary text-on-primary m3-label-large flex items-center justify-center gap-2 disabled:opacity-60 transition-opacity cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <span className="h-4 w-4 rounded-full border-2 border-on-primary/30 border-t-on-primary animate-spin" />
                <span>Entrando...</span>
              </>
            ) : (
              <span>Entrar</span>
            )}
          </motion.button>
        </form>
      </motion.div>

      <footer className="text-center m3-body-small text-on-surface-variant/80">
        Zelo • Uso privado
      </footer>
    </div>
  );
}
