import { sendPasswordResetEmail } from 'firebase/auth';
import { useState } from 'react';
import { getClientAuth } from '../../lib/client/firebase';
import { Button } from '../ui/Button';
import { toast } from '../ui/Toast';

export default function PasswordReset({ email }: { email: string }) {
  const [busy, setBusy] = useState(false);
  async function send() {
    setBusy(true);
    try {
      await sendPasswordResetEmail(getClientAuth(), email);
      toast(`Reset link sent to ${email}`);
    } catch {
      toast('Could not send the reset email. Try again later.', 'error');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Button onClick={send} loading={busy}>
      Send password reset email
    </Button>
  );
}
