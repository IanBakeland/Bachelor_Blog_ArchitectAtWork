import { actions } from 'astro:actions';
import { useRef, useState } from 'react';
import { IMAGE_ACCEPT, IMAGE_HINT, uploadError, uploadImage } from '../../lib/client/upload';
import { Avatar, type AvatarPerson } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { toast } from '../ui/Toast';
import { UploadProgress } from '../ui/UploadProgress';
import './profile.css';

/** Avatar preview + upload/remove. Upload goes browser → Vercel Blob via /api/upload. */
export default function ProfilePhoto({ uid, person }: { uid: string; person: AvatarPerson }) {
  const input = useRef<HTMLInputElement>(null);
  const [photoUrl, setPhotoUrl] = useState(person.photoUrl);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ name: string; percent: number } | null>(null);

  async function save(url: string | null) {
    const { error } = await actions.users.updatePhoto({ url });
    if (error) throw new Error(error.message);
    setPhotoUrl(url ?? undefined);
    // The header avatar is server-rendered: reload so it shows the new photo too.
    window.location.reload();
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      setProgress({ name: file.name, percent: 0 });
      const blob = await uploadImage(file, `avatars/${uid}`, (percent) =>
        setProgress({ name: file.name, percent }),
      );
      await save(blob.url);
      toast('Profile photo updated');
    } catch (err) {
      const [message, link] = uploadError(err);
      toast(message, 'error', link);
      setBusy(false);
      setProgress(null);
    } finally {
      if (input.current) input.current.value = '';
    }
  }

  async function onRemove() {
    setBusy(true);
    try {
      await save(null);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not remove the photo.', 'error');
      setBusy(false);
    }
  }

  return (
    <div className="profile-photo">
      <Avatar person={{ ...person, photoUrl }} size="lg" />
      <div className="profile-photo__actions">
        <input
          ref={input}
          type="file"
          accept={IMAGE_ACCEPT}
          className="visually-hidden"
          id="photo-input"
          aria-label="Choose a profile photo"
          onChange={(e) => void onFile(e.currentTarget.files?.[0])}
        />
        <Button onClick={() => input.current?.click()} loading={busy}>
          {photoUrl ? 'Change photo' : 'Upload photo'}
        </Button>
        {photoUrl && (
          <Button variant="ghost" onClick={onRemove} disabled={busy}>
            Remove
          </Button>
        )}
        {progress && <UploadProgress {...progress} />}
        <p className="meta">{IMAGE_HINT}</p>
      </div>
    </div>
  );
}
