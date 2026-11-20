import './misc.css';

/** Upload status: file name, percentage and a bar. Used by every upload control. */
export function UploadProgress({ name, percent }: { name: string; percent: number }) {
  return (
    <div className="upload-progress" role="status">
      <span className="upload-progress__label meta">
        <span className="upload-progress__name">Uploading {name}…</span> {percent}%
      </span>
      <progress max={100} value={percent} aria-label={`Uploading ${name}`} />
    </div>
  );
}
