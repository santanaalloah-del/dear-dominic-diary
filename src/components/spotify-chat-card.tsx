import { useEffect, useState } from "react";
import { Disc3, ExternalLink, Music2 } from "lucide-react";

type SpotifyEmbedMetadata = {
  title?: string;
  author_name?: string;
  thumbnail_url?: string;
};

function safeSpotifyUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname !== "open.spotify.com") return null;
    if (!/^\/(album|track|playlist|episode|show)\/[A-Za-z0-9]+\/?$/.test(url.pathname)) return null;
    return url;
  } catch {
    return null;
  }
}

export function extractSpotifyLink(value: string): string | null {
  const match = value.match(/https?:\/\/open\.spotify\.com\/(?:album|track|playlist|episode|show)\/[A-Za-z0-9]+(?:\?[^\s]*)?/i);
  if (!match) return null;
  const safe = safeSpotifyUrl(match[0]);
  return safe?.toString() ?? null;
}

export function SpotifyLinkCard({ url }: { url: string }) {
  const [metadata, setMetadata] = useState<SpotifyEmbedMetadata | null>(null);
  const [loaded, setLoaded] = useState(false);
  const safeUrl = safeSpotifyUrl(url);

  useEffect(() => {
    if (!safeUrl) return;
    const controller = new AbortController();
    const endpoint = `https://open.spotify.com/oembed?url=${encodeURIComponent(safeUrl.toString())}`;
    fetch(endpoint, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (data && !controller.signal.aborted) {
          setMetadata({
            title: typeof data.title === "string" ? data.title : undefined,
            author_name: typeof data.author_name === "string" ? data.author_name : undefined,
            thumbnail_url: typeof data.thumbnail_url === "string" && data.thumbnail_url.startsWith("https://") ? data.thumbnail_url : undefined,
          });
        }
      })
      .catch(() => undefined)
      .finally(() => { if (!controller.signal.aborted) setLoaded(true); });
    return () => controller.abort();
  }, [safeUrl?.toString()]);

  if (!safeUrl) return null;
  const kind = safeUrl.pathname.split("/")[1];
  const label = kind === "album" ? "ALBUM" : kind === "track" ? "MUSIC" : kind === "playlist" ? "PLAYLIST" : kind === "episode" ? "PODCAST EPISODE" : "PODCAST";

  return (
    <a className="spotify-chat-card" href={safeUrl.toString()} target="_blank" rel="noopener noreferrer" aria-label={`Open ${metadata?.title ?? "Spotify link"} in Spotify`}>
      <span className="spotify-chat-art">
        {metadata?.thumbnail_url
          ? <img src={metadata.thumbnail_url} alt="" loading="lazy" />
          : kind === "album" ? <Disc3 size={30} /> : <Music2 size={28} />}
      </span>
      <span className="spotify-chat-copy">
        <small>{label} · SPOTIFY</small>
        <strong>{metadata?.title ?? (loaded ? "Open in Spotify" : "A little music to share")}</strong>
        {metadata?.author_name && <span>{metadata.author_name}</span>}
      </span>
      <ExternalLink size={16} className="spotify-chat-open" aria-hidden="true" />
    </a>
  );
}
