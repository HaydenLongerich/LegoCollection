import { useState } from 'react';
import { imageUrl } from '../api/client';

/** Lazy-loaded set thumbnail; the server downloads and caches it the first time it is seen. */
export function SetImage({ setNumber, available, alt }: { setNumber: string; available: boolean; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!available || failed) return <div className="set-card__image">IMAGE UNAVAILABLE</div>;
  return (
    <div className="set-card__image">
      <img
        src={imageUrl(setNumber)}
        alt={alt}
        loading="lazy"
        decoding="async"
        width={250}
        height={155}
        onError={() => setFailed(true)}
      />
    </div>
  );
}
