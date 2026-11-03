import { upload } from '@vercel/blob/client';
import { actions } from 'astro:actions';
import { useRef, useState } from 'react';
import { slugify } from '../../lib/slug';
import { Avatar, type AvatarPerson } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { toast } from '../ui/Toast';
import './profile.css';

const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/avif';
const MAX_BYTES = 10 * 1024 * 1024;

/** Avatar preview + upload/remove. Upload goes browser → Vercel Blob via /api/upload. */
export default function ProfilePhoto({ uid, person }: { uid: string; person: AvatarPerson }) {
  const input = useRef<HTMLInputElement>(null);
  const [photoUrl, setPhotoUrl] = useState(person.photoUrl);
  const [busy, setBusy] = useState(false);

  async function save(url: string | null) {
    const { error } = await actions.users.updatePhoto({ url });
    if (error) throw new Error(error.message);
    setPhotoUrl(url ?? undefined);
    // The header avatar is server-rendered: reload so it shows the new photo too.
    window.location.reload();
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_BYTES) return toast('That image is larger than 10 MB.', 'error');
    setBusy(true);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() ?? 'jpg';
      const name = `${slugify(file.name.replace(/\.[^.]+$/, '')) || 'photo'}.${ext}`;
      const blob = await upload(`avatars/${uid}/${name}`, file, {
        access: 'public',
        handleUploadUrl: '/api/upload',
      });
      await save(blob.url);
      toast('Profile photo updated');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Upload failed.', 'error');
      setBusy(false);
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
          accept={ACCEPT}
          className="visually-hidden"
          id="photo-input"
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
        <p className="meta">JPG, PNG, WebP, GIF or AVIF, up to 10 MB.</p>
      </div>
    </div>
  );
}
