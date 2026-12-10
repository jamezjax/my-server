import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Globe,
  MessageSquare,
  MonitorUp,
  Play,
  Plus,
  Radio,
  Trash2,
  Tv,
  Users,
  Video,
  Zap,
} from 'lucide-react';
import { RecentRoomEntry, RoomSummary } from '../types/watchParty';
import { getRecentRooms, removeRecentRoom } from '../utils/identity';
import CreateRoomModal from '../components/CreateRoomModal';
import JoinRoomModal from '../components/JoinRoomModal';
import Avatar from '../components/Avatar';

interface LandingPageProps {
  autoOpenJoin?: boolean;
}

export default function LandingPage({ autoOpenJoin = false }: LandingPageProps) {
  const { roomId } = useParams<{ roomId: string }>();
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(autoOpenJoin);
  const [joinCode, setJoinCode] = useState(roomId || '');
  const [publicRooms, setPublicRooms] = useState<RoomSummary[]>([]);
  const [recentRooms, setRecentRooms] = useState<
    Array<RecentRoomEntry & { liveSummary?: RoomSummary | null }>
  >([]);

  useEffect(() => {
    if (autoOpenJoin && roomId) {
      setJoinCode(roomId);
      setJoinOpen(true);
    }
  }, [autoOpenJoin, roomId]);

  useEffect(() => {
    let active = true;

    async function loadRooms() {
      // 1. Load active public lobby rooms
      try {
        const res = await fetch('/api/rooms/public');
        if (res.ok) {
          const data = await res.json();
          if (active) setPublicRooms(data.rooms || []);
        }
      } catch {
        // Ignore transient offline errors
      }

      // 2. Hydrate recently joined rooms from localStorage with live room status
      const saved = getRecentRooms();
      const hydrated = await Promise.all(
        saved.map(async (entry) => {
          try {
            const res = await fetch(`/api/rooms/${encodeURIComponent(entry.id)}`);
            if (!res.ok) return { ...entry, liveSummary: null };
            const data = await res.json();
            return { ...entry, liveSummary: data.room as RoomSummary };
          } catch {
            return { ...entry, liveSummary: null };
          }
        })
      );
      if (active) setRecentRooms(hydrated);
    }

    loadRooms();
    const interval = setInterval(loadRooms, 15000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  function handleQuickJoin(code: string) {
    setJoinCode(code);
    setJoinOpen(true);
  }

  function handleRemoveRecent(id: string) {
    removeRecentRoom(id);
    setRecentRooms((prev) => prev.filter((r) => r.id !== id));
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#070b12] text-slate-100">
      {/* Subtle sports stadium pitch & floodlight backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="stadium-grid absolute inset-0 opacity-70" />
        <div className="animate-pulse-glow absolute -top-48 left-1/4 h-[520px] w-[520px] rounded-full bg-emerald-500/15 blur-[130px]" />
        <div className="animate-pulse-glow absolute -top-40 right-1/4 h-[460px] w-[460px] rounded-full bg-cyan-500/12 blur-[130px]" />
        <div className="absolute bottom-0 left-1/2 h-[320px] w-[900px] -translate-x-1/2 rounded-full bg-emerald-600/8 blur-[140px]" />

        {/* Subtle stadium center-circle geometry */}
        <svg
          className="absolute left-1/2 top-24 h-[680px] w-[1100px] -translate-x-1/2 opacity-[0.06]"
          viewBox="0 0 1100 680"
          fill="none"
        >
          <rect x="40" y="40" width="1020" height="600" rx="28" stroke="#34d399" strokeWidth="1.5" />
          <line x1="550" y1="40" x2="550" y2="640" stroke="#34d399" strokeWidth="1.5" />
          <circle cx="550" cy="340" r="110" stroke="#34d399" strokeWidth="1.5" />
          <circle cx="550" cy="340" r="8" fill="#34d399" />
          <rect x="40" y="190" width="140" height="300" stroke="#34d399" strokeWidth="1.5" />
          <rect x="920" y="190" width="140" height="300" stroke="#34d399" strokeWidth="1.5" />
        </svg>
      </div>

      {/* Top Navigation */}
      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950 shadow-lg shadow-emerald-500/20">
            <Tv className="h-5 w-5 stroke-[2.4]" />
          </div>
          <div>
            <span className="font-display text-xl font-bold tracking-tight text-white">ArenaSync</span>
            <span className="ml-2 hidden rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300 sm:inline-block">
              Live Watch Party
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setJoinCode('');
              setJoinOpen(true);
            }}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-white/20 hover:bg-white/10"
          >
            Join a Room
          </button>
          <button
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            Create Party
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10 mx-auto max-w-7xl px-6 pb-20 pt-10 lg:pt-16">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-medium text-emerald-300 backdrop-blur-sm">
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              Real-Time Playback Sync • WebRTC Video Calls • 60fps Screen Share
            </div>

            <h1 className="font-display mt-6 text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-6xl">
              Every Match.{' '}
              <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 bg-clip-text text-transparent">
                Better Together.
              </span>
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Launch a private stadium suite for your friends in seconds. Synchronize live streams down to the
              millisecond, jump into crystal-clear WebRTC voice and video calls, share your screen when broadcasters
              block embeds, and celebrate every goal in real-time chat.
            </p>

            {/* Two Primary CTA Buttons */}
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                onClick={() => setCreateOpen(true)}
                className="group inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 px-7 py-4 text-base font-bold text-slate-950 shadow-xl shadow-emerald-500/25 transition-all hover:-translate-y-0.5 hover:shadow-emerald-500/40"
              >
                <Play className="h-5 w-5 fill-slate-950" />
                Create Watch Party
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </button>

              <button
                onClick={() => {
                  setJoinCode('');
                  setJoinOpen(true);
                }}
                className="inline-flex items-center gap-2.5 rounded-2xl border border-white/15 bg-white/5 px-7 py-4 text-base font-semibold text-white backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-cyan-400/40 hover:bg-white/10"
              >
                <Users className="h-5 w-5 text-cyan-400" />
                Join a Room
              </button>
            </div>

            {/* Feature Pills */}
            <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { icon: Zap, label: 'Synced Playback', desc: 'Host-locked drift control' },
                { icon: Video, label: 'WebRTC Calls', desc: 'Multi-cam + active speaker' },
                { icon: MonitorUp, label: 'Screen Share', desc: 'Bypass embed blocks' },
                { icon: MessageSquare, label: 'Live Chat', desc: 'Discord-style reactions' },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-white/10 bg-[#0d1422]/70 p-3.5 backdrop-blur-sm transition hover:border-white/20"
                >
                  <item.icon className="h-4 w-4 text-emerald-400" />
                  <div className="mt-2 text-xs font-semibold text-white">{item.label}</div>
                  <div className="mt-0.5 text-[11px] text-slate-400">{item.desc}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Live Broadcast Preview Card */}
          <div className="lg:col-span-5">
            <div className="relative rounded-3xl border border-white/10 bg-[#0c1320]/90 p-4 shadow-2xl shadow-black/60 backdrop-blur-xl">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500 animate-pulse" />
                  <span className="text-xs font-semibold tracking-wide text-slate-200">
                    MATCHDAY SUITE • ROOM AR7X-92KM
                  </span>
                </div>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  Synced • 8ms
                </span>
              </div>

              {/* Mock Broadcast Frame */}
              <div className="relative mt-3 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#0e1f26] via-[#09131d] to-[#0b101b] p-5">
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-black/50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                    88&apos; • 2nd Half
                  </span>
                  <span className="rounded-md bg-black/50 px-2.5 py-1 font-mono-code text-xs font-semibold text-white">
                    MCI 2 — 2 ARS
                  </span>
                </div>

                <div className="my-8 flex flex-col items-center text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full border border-emerald-400/30 bg-emerald-500/15 text-emerald-300 shadow-lg shadow-emerald-500/20">
                    <Play className="h-6 w-6 fill-emerald-300" />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-white">Shared Broadcast Stage</p>
                  <p className="mt-1 text-xs text-slate-400">
                    Direct MP4, HLS (.m3u8), YouTube, or 60fps Tab Screen Share
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { name: 'Alex (Host)', color: '#10b981', speaking: true },
                    { name: 'Maya', color: '#3b82f6', speaking: false },
                    { name: 'Liam', color: '#f59e0b', speaking: false },
                  ].map((friend) => (
                    <div
                      key={friend.name}
                      className={`flex items-center gap-2 rounded-xl border bg-black/40 p-2 ${
                        friend.speaking ? 'border-emerald-400/60' : 'border-white/10'
                      }`}
                    >
                      <Avatar name={friend.name} color={friend.color} size="xs" isSpeaking={friend.speaking} />
                      <span className="truncate text-[11px] font-medium text-slate-200">{friend.name}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between rounded-xl bg-white/[0.03] px-3.5 py-2.5 text-xs text-slate-300">
                <span>Maya: &quot;WHAT A STRIKE!! 🔥⚽&quot;</span>
                <span className="font-mono-code text-[10px] text-slate-500">Just now</span>
              </div>
            </div>
          </div>
        </div>

        {/* Recently Joined Rooms & Active Public Rooms */}
        {(recentRooms.length > 0 || publicRooms.length > 0) && (
          <section className="mt-16 grid gap-8 lg:grid-cols-2">
            {/* Recently Joined Rooms */}
            {recentRooms.length > 0 && (
              <div className="rounded-2xl border border-white/10 bg-[#0c1320]/80 p-6 backdrop-blur-md">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-emerald-400" />
                    <h2 className="text-base font-bold text-white">Recently Joined Rooms</h2>
                  </div>
                  <span className="text-xs text-slate-400">{recentRooms.length} saved</span>
                </div>

                <div className="mt-4 space-y-2.5">
                  {recentRooms.map((entry) => {
                    const isLive = Boolean(entry.liveSummary);
                    return (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#070b12]/70 px-4 py-3 transition hover:border-white/20"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-semibold text-white">
                              {entry.liveSummary?.name || entry.name}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                isLive
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {isLive ? `${entry.liveSummary?.participantCount ?? 0} online` : 'Ended'}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
                            <span className="font-mono-code text-slate-300">{entry.id}</span>
                            <span>•</span>
                            <span>{entry.role === 'host' ? 'Host' : 'Viewer'}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {isLive && (
                            <button
                              onClick={() => handleQuickJoin(entry.id)}
                              className="rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500 hover:text-slate-950"
                            >
                              Rejoin
                            </button>
                          )}
                          <button
                            onClick={() => handleRemoveRecent(entry.id)}
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-white/10 hover:text-rose-400"
                            title="Remove from recent"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Active Public Rooms */}
            {publicRooms.length > 0 && (
              <div className="rounded-2xl border border-white/10 bg-[#0c1320]/80 p-6 backdrop-blur-md">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-cyan-400" />
                    <h2 className="text-base font-bold text-white">Active Open Watch Parties</h2>
                  </div>
                  <span className="text-xs text-emerald-300">{publicRooms.length} live</span>
                </div>

                <div className="mt-4 space-y-2.5">
                  {publicRooms.map((room) => (
                    <div
                      key={room.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#070b12]/70 px-4 py-3 transition hover:border-cyan-500/40"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-white">{room.name}</span>
                          <span className="font-mono-code rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-300">
                            {room.id}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                          {room.participantsPreview.length > 0 && (
                            <div className="flex -space-x-1.5">
                              {room.participantsPreview.slice(0, 4).map((p) => (
                                <Avatar key={p.id} name={p.name} color={p.avatarColor} size="xs" />
                              ))}
                            </div>
                          )}
                          <span>
                            Host: {room.hostName} • {room.participantCount}{' '}
                            {room.participantCount === 1 ? 'friend' : 'friends'} watching
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={() => handleQuickJoin(room.id)}
                        className="shrink-0 rounded-lg bg-cyan-500/15 px-3.5 py-1.5 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500 hover:text-slate-950"
                      >
                        Join
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      <CreateRoomModal open={createOpen} onClose={() => setCreateOpen(false)} />
      <JoinRoomModal open={joinOpen} initialRoomCode={joinCode} onClose={() => setJoinOpen(false)} />
    </div>
  );
}
