import { FirebaseError } from 'firebase/app';
import { sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { useState, type FormEvent } from 'react';
import { getClientAuth } from '../../lib/client/firebase';
import { Button } from '../ui/Button';
import { Field, Input } from '../ui/Field';
import './login.css';

/** Firebase error codes → plain language. */
function message(error: unknown): string {
  const code = error instanceof FirebaseError ? error.code : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return 'Email or password is incorrect.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a few minutes, or reset your password.';
    case 'auth/network-request-failed':
      return 'No connection. Check your internet and try again.';
    case 'auth/user-disabled':
      return 'This account is disabled. Ask the team.';
    default:
      return 'Something went wrong. Please try again.';
  }
}

export default function LoginForm({ next }: { next: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    const auth = getClientAuth();
    try {
      const { user } = await signInWithEmailAndPassword(auth, email.trim(), password);
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: await user.getIdToken() }),
      });
      await signOut(auth); // the server cookie is the session from here on
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? 'Login failed.');
      }
      window.location.assign(next);
    } catch (err) {
      setError(
        err instanceof FirebaseError
          ? message(err)
          : err instanceof Error
            ? err.message
            : message(err),
      );
      setBusy(false);
    }
  }

  async function onForgot() {
    setError(null);
    setNotice(null);
    if (!email.trim()) {
      setError('Enter your email first, then click "Forgot password".');
      return;
    }
    try {
      await sendPasswordResetEmail(getClientAuth(), email.trim());
    } catch (err) {
      // Don't reveal whether the account exists; only surface real connection problems.
      if (err instanceof FirebaseError && err.code === 'auth/network-request-failed') {
        setError(message(err));
        return;
      }
    }
    setNotice(`If ${email.trim()} has an account, a reset link is on its way.`);
  }

  return (
    <form className="login-form" onSubmit={onSubmit} noValidate>
      <Field label="Email">
        <Input
          type="email"
          name="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.currentTarget.value)}
        />
      </Field>
      <Field label="Password">
        <Input
          type="password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.currentTarget.value)}
        />
      </Field>
      {error && (
        <p className="login-form__error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="login-form__notice" role="status">
          {notice}
        </p>
      )}
      <div className="login-form__actions">
        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={busy}
          disabled={!email || !password}
        >
          Log in
        </Button>
        <Button variant="ghost" size="sm" onClick={onForgot} disabled={busy}>
          Forgot password?
        </Button>
      </div>
    </form>
  );
}
