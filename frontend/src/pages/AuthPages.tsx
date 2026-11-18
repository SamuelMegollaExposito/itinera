import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/useAuth';
import { Logo } from '@/components/layout/Logo';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { DEMO_CREDENTIALS } from '@/lib/constants';
import { ThemeToggle } from '@/theme/ThemeToggle';

const HERO_IMAGE =
  'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1400&q=70';

/** @returns A field-name → message map from a 400 VALIDATION_ERROR response. */
function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || !Array.isArray(error.details)) return {};
  const result: Record<string, string> = {};
  for (const item of error.details as { path?: string; message?: string }[]) {
    if (item.path && item.message && !result[item.path]) result[item.path] = item.message;
  }
  return result;
}

/** @description Split-screen layout shared by the login and register pages. */
function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden lg:block">
        <img src={HERO_IMAGE} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-brand-950/80 via-brand-950/20 to-transparent" />
        <blockquote className="absolute inset-x-12 bottom-12 text-white">
          <p className="text-3xl font-extrabold leading-tight">
            “We planned ten days in Japan in one evening — and stayed under budget.”
          </p>
          <footer className="mt-4 text-sm font-semibold text-white/80">
            The kind of trip Itinera is built for
          </footer>
        </blockquote>
      </div>
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <div className="flex items-center justify-between">
          <Logo />
          <ThemeToggle />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="text-3xl font-extrabold tracking-tight text-ink">{title}</h1>
          <p className="mb-8 mt-2 text-ink-soft">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  );
}

/** @description Login form with a one-click demo account. */
export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to={from} replace />;

  const submit = async (credentials = form) => {
    setSubmitting(true);
    setError(null);
    try {
      await login(credentials.email, credentials.password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle={
        <>
          New to Itinera?{' '}
          <Link
            to="/register"
            className="font-semibold text-brand-700 dark:text-brand-400 hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void submit();
        }}
      >
        <Field label="Email">
          <Input
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </Field>
        <Field label="Password">
          <Input
            type="password"
            autoComplete="current-password"
            required
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        </Field>
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-700 dark:text-rose-300"
          >
            {error}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" loading={submitting}>
          Log in
        </Button>
      </form>
      <div className="my-6 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-ink-muted">
        <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
      </div>
      <Button
        variant="secondary"
        size="lg"
        className="w-full"
        disabled={submitting}
        onClick={() => {
          setForm(DEMO_CREDENTIALS);
          void submit(DEMO_CREDENTIALS);
        }}
      >
        <Sparkles className="h-4 w-4 text-brand-700 dark:text-brand-400" /> Try the demo account
      </Button>
    </AuthShell>
  );
}

/** @description Registration form; shows the API's per-field validation messages. */
export function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ displayName: '', username: '', email: '', password: '' });
  const [error, setError] = useState<unknown>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;
  const errors = fieldErrors(error);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await register(form);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [key]: key === 'username' ? e.target.value.toLowerCase() : e.target.value });

  return (
    <AuthShell
      title="Start planning"
      subtitle={
        <>
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-brand-700 dark:text-brand-400 hover:underline"
          >
            Log in
          </Link>
        </>
      }
    >
      <form className="space-y-4" onSubmit={onSubmit}>
        <Field label="Name" error={errors.displayName}>
          <Input
            required
            autoComplete="name"
            value={form.displayName}
            onChange={set('displayName')}
          />
        </Field>
        <Field label="Username" hint="3–20 characters: a–z, 0–9 and _" error={errors.username}>
          <Input
            required
            autoComplete="username"
            value={form.username}
            onChange={set('username')}
          />
        </Field>
        <Field label="Email" error={errors.email}>
          <Input
            type="email"
            required
            autoComplete="email"
            value={form.email}
            onChange={set('email')}
          />
        </Field>
        <Field label="Password" hint="At least 8 characters" error={errors.password}>
          <Input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={form.password}
            onChange={set('password')}
          />
        </Field>
        {error !== null && Object.keys(errors).length === 0 && (
          <p
            role="alert"
            className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-700 dark:text-rose-300"
          >
            {error instanceof Error ? error.message : 'Registration failed'}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" loading={submitting}>
          Create account
        </Button>
      </form>
    </AuthShell>
  );
}
