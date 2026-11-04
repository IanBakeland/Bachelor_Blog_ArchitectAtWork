import { actions } from 'astro:actions';
import { useState } from 'react';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/Dialog';
import { Icon } from '../ui/Icon';
import { toast } from '../ui/Toast';

/** Editor-only buttons on the post page. */
export default function PostActions({ id, title }: { id: string; title: string }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="post-actions">
      <Button href={`/blog/${id}/edit`} size="sm" variant="primary">
        <Icon name="pencil" /> Edit
      </Button>
      <Button href={`/api/export/${id}.md`} size="sm">
        Export .md
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setConfirm(true)}>
        <Icon name="trash" /> Delete
      </Button>
      <ConfirmDialog
        open={confirm}
        title="Delete this post?"
        message={`“${title}” will be removed for everyone. This can't be undone. Time logged on it and linked tasks are kept and unlinked, never deleted.`}
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          const { error } = await actions.posts.delete({ id });
          if (error) return toast(error.message, 'error');
          window.location.assign('/blog');
        }}
      />
    </div>
  );
}
