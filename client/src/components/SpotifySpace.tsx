import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Music,
  Trash2,
  X,
} from 'lucide-react';
import { SpotifyState } from '../types/watchParty';

interface SpotifySpaceProps {
  spotifyState: SpotifyState;
  open: boolean;
  deafened?: boolean;
  onClose: () => void;
  onSetSpotify: (url: string) => Promise<{ ok: boolean; error?: string }>;
}

const SAMPLE_SPOTIFY_URL = 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M';

export default function SpotifySpace({
  spotifyState,
  open,
  deafened = false,
  onClose,
  onSetSpotify,
}: SpotifySpaceProps) {
  const [input, setInput] = useState(spotifyState.url || '');
  const [expanded, setExpanded] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setInput(spotifyState.url || '');
  }, [spotifyState.url]);

  const hasEmbed = Boolean(spotifyState.embedUrl);

  // If closed and no Spotify track is loaded, render nothing
  if (!open && !hasEmbed) {
    return null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    setError('');
    setLoading(true);
    try {
      const res = await onSetSpotify(input.trim());
      if (!res.ok) {
        setError(res.error || 'Invalid Spotify link.');
      } else {
        setExpanded(true);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleClear() {
    setError('');
    setInput('');
    await onSetSpotify('');
  }

  const iframeHeight =
    spotifyState.kind === 'track' || spotifyState.kind === 'episode'
      ? 152
      : expanded
        ? 352
        : 152;

  return (
    <div
      className={
        open
          ? 'rounded-2xl border border-[#1DB954]/30 bg-[#0c1320]/95 p-4 shadow-xl shadow-black/40'
          : 'pointer-events-none h-0 overflow-hidden opacity-0'
      }
      aria-hidden={!open}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1DB954]/20 text-[#1DB954]">
            <Music className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white">Spotify Music Space</h3>
              {hasEmbed && (
                <span className="rounded-full bg-[#1DB954]/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-[#1DB954]">
                  {spotifyState.kind || 'Linked'}
                </span>
              )}
              {deafened && hasEmbed && (
                <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
                  Deafened (pause Spotify)
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400">
              {hasEmbed && spotifyState.loadedBy
                ? `Linked by ${spotifyState.loadedBy} • Plays for everyone in this space`
                : 'Link any Spotify track, playlist, album, or podcast to play music'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {hasEmbed && spotifyState.url && (
            <a
              href={spotifyState.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition hover:bg-white/10"
              title="Open in Spotify app"
            >
              Open
              <ExternalLink className="h-3 w-3" />
            </a>
          )}

          {hasEmbed && spotifyState.kind !== 'track' && spotifyState.kind !== 'episode' && (
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition hover:bg-white/10"
              title={expanded ? 'Compact player' : 'Expand playlist'}
            >
              {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              {expanded ? 'Mini' : 'Expand'}
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            title="Minimize Spotify Space (music keeps playing)"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Spotify Link Form */}
      <form onSubmit={handleSubmit} className="mt-3 flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Paste Spotify URL (https://open.spotify.com/track/... or playlist/...)"
          className="min-w-[220px] flex-1 rounded-xl border border-white/10 bg-[#070b12] px-3.5 py-2 text-xs text-white placeholder-slate-500 outline-none transition focus:border-[#1DB954] sm:text-sm"
        />

        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1DB954] px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-[#1ed760] disabled:opacity-45 sm:text-sm"
        >
          {loading ? 'Linking...' : 'Link & Play'}
        </button>

        {!hasEmbed && (
          <button
            type="button"
            onClick={() => {
              setInput(SAMPLE_SPOTIFY_URL);
              onSetSpotify(SAMPLE_SPOTIFY_URL);
            }}
            className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/10"
          >
            Sample Playlist
          </button>
        )}

        {hasEmbed && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500 hover:text-white"
            title="Clear Spotify embed"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear
          </button>
        )}
      </form>

      {error && (
        <div className="mt-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Embedded Spotify Player */}
      {hasEmbed && (
        <div className="mt-3 overflow-hidden rounded-xl border border-white/10 bg-black">
          <iframe
            key={spotifyState.embedUrl}
            src={spotifyState.embedUrl}
            width="100%"
            height={iframeHeight}
            frameBorder="0"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
            title="Spotify Music Player"
            className="block w-full"
          />
        </div>
      )}
    </div>
  );
}
