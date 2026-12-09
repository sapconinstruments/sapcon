import { PlayCircle } from 'lucide-react';
import { getEmbedVideoUrl } from '../lib/video';

export function ProductVideoPlayer({
  src,
  title,
  bare = false,
}: {
  src: string;
  title: string;
  bare?: boolean;
}) {
  const embedUrl = getEmbedVideoUrl(src);
  const player = embedUrl ? (
    <div className={bare ? 'w-full h-[320px] sm:h-[390px] bg-black' : 'aspect-video w-full overflow-hidden rounded-xl bg-black'}>
      <iframe
        src={embedUrl}
        title={`${title} video`}
        className="h-full w-full"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
      />
    </div>
  ) : (
    <video
      src={src}
      controls
      playsInline
      preload="metadata"
      className={bare ? 'w-full h-[320px] sm:h-[390px] bg-black object-contain' : 'aspect-video w-full rounded-xl bg-black object-contain'}
    />
  );

  if (bare) {
    return player;
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-[#0A0F2C] p-3 sm:p-4">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[#06B6D4] font-semibold mb-2.5">
        <PlayCircle size={15} />
        <span>Product Video</span>
      </div>
      {player}
    </div>
  );
}
