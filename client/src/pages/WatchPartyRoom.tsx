import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { io, Socket } from 'socket.io-client';
import {
  ArrowLeft,
  Check,
  Copy,
  Globe,
  Link2,
  Lock,
  LogOut,
  MessageSquare,
  Music,
  Radio,
  Tv,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import {
  ChatMessage,
  LiveReaction,
  LocalAudioPref,
  MediaState,
  Participant,
  RoomState,
  RoomSummary,
  ScreenShareState,
  SpotifyState,
} from '../types/watchParty';
import {
  AVATAR_PALETTE,
  getOrCreateUserId,
  getSavedAvatarColor,
  getSavedDisplayName,
  saveAvatarColor,
  saveDisplayName,
  saveRecentRoom,
} from '../utils/identity';
import { useWebRTC } from '../hooks/useWebRTC';
import VideoPlayerStage from '../components/VideoPlayerStage';
import CallDock, { VideoTilesGrid } from '../components/CallDock';
import ChatSidebar from '../components/ChatSidebar';
import ParticipantsPanel from '../components/ParticipantsPanel';
import SpotifySpace from '../components/SpotifySpace';

interface LocationState {
  displayName?: string;
  avatarColor?: string;
  passcode?: string;
  justCreated?: boolean;
}

const DEFAULT_MEDIA: MediaState = {
  url: '',
  embedUrl: '',
  sourceType: 'none',
  isPlaying: false,
  currentTime: 0,
  playbackRate: 1,
  updatedAt: Date.now(),
};

const DEFAULT_SCREEN_SHARE: ScreenShareState = {
  active: false,
  sharerId: null,
  sharerName: null,
  sharerSocketId: null,
  startedAt: null,
};

const DEFAULT_SPOTIFY: SpotifyState = {
  url: '',
  embedUrl: '',
  kind: '',
  spotifyId: '',
  loadedBy: '',
  updatedAt: 0,
};

export default function WatchPartyRoom() {
  const { roomId = '' } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const navState = (location.state as LocationState) || {};

  const selfUserId = useMemo(() => getOrCreateUserId(), []);

  // Identity / Join Gate State (if user opened an invite link directly)
  const [entered, setEntered] = useState(Boolean(navState.displayName || getSavedDisplayName()));
  const [displayName, setDisplayName] = useState(navState.displayName || getSavedDisplayName() || '');
  const [avatarColor, setAvatarColor] = useState(navState.avatarColor || getSavedAvatarColor());
  const [passcode, setPasscode] = useState(navState.passcode || '');
  const [roomPreview, setRoomPreview] = useState<RoomSummary | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [joinError, setJoinError] = useState('');
  const [kickedReason, setKickedReason] = useState('');

  // Live Room State
  const [socket, setSocket] = useState<Socket | null>(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [roomMeta, setRoomMeta] = useState<Pick<
    RoomState,
    'id' | 'name' | 'privacy' | 'hasPasscode' | 'hostId' | 'allowGuestPlayback' | 'allowGuestScreenShare'
  > | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [mediaState, setMediaState] = useState<MediaState>(DEFAULT_MEDIA);
  const [screenShare, setScreenShare] = useState<ScreenShareState>(DEFAULT_SCREEN_SHARE);
  const [spotifyState, setSpotifyState] = useState<SpotifyState>(DEFAULT_SPOTIFY);
  const [spotifyOpen, setSpotifyOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [liveReactions, setLiveReactions] = useState<LiveReaction[]>([]);
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState(0);

  // UI State
  const [panelMode, setPanelMode] = useState<'closed' | 'chat' | 'participants'>('closed');
  const [unreadChat, setUnreadChat] = useState(0);
  const [localAudioPrefs, setLocalAudioPrefs] = useState<Record<string, LocalAudioPref>>({});
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const panelModeRef = useRef(panelMode);
  panelModeRef.current = panelMode;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3500);
  }, []);

  // Verify room exists when landing directly on /room/:roomId
  useEffect(() => {
    let active = true;
    async function checkRoom() {
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}`);
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setLookupError(data.error || 'Watch party room not found.');
        } else {
          setRoomPreview(data.room);
          if (data.room.hasPasscode && !navState.passcode && !navState.justCreated) {
            setEntered(false);
          }
        }
      } catch {
        if (active) setLookupError('Could not connect to server.');
      }
    }
    checkRoom();
    return () => {
      active = false;
    };
  }, [roomId, navState.passcode, navState.justCreated]);

  // Connect Socket.IO once user has displayName and confirmed entry
  useEffect(() => {
    if (!entered || !displayName.trim() || lookupError || kickedReason) return;

    const s = io({
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });
    setSocket(s);

    function joinNow() {
      s.emit(
        'join-room',
        {
          roomId,
          userId: selfUserId,
          name: displayName.trim(),
          avatarColor,
          passcode,
        },
        (ack: { ok: boolean; error?: string; requiresPasscode?: boolean; roomState?: RoomState }) => {
          if (!ack?.ok || !ack.roomState) {
            if (ack?.requiresPasscode) {
              setEntered(false);
            }
            setJoinError(ack?.error || 'Unable to join room.');
            return;
          }

          setJoinError('');
          const rs = ack.roomState;
          setServerClockOffsetMs(rs.serverTime - Date.now());
          setRoomMeta({
            id: rs.id,
            name: rs.name,
            privacy: rs.privacy,
            hasPasscode: rs.hasPasscode,
            hostId: rs.hostId,
            allowGuestPlayback: rs.allowGuestPlayback,
            allowGuestScreenShare: rs.allowGuestScreenShare,
          });
          setParticipants(rs.participants);
          setMediaState(rs.mediaState);
          setScreenShare(rs.screenShare);
          if (rs.spotifyState) {
            setSpotifyState(rs.spotifyState);
            if (rs.spotifyState.embedUrl) setSpotifyOpen(true);
          }
          setMessages(rs.messages);

          saveRecentRoom({
            id: rs.id,
            name: rs.name,
            joinedAt: Date.now(),
            role: rs.hostId === selfUserId ? 'host' : 'guest',
          });
        }
      );
    }

    s.on('connect', () => {
      setSocketConnected(true);
      joinNow();
    });

    s.on('disconnect', () => {
      setSocketConnected(false);
    });

    s.on('participants-updated', ({ participants: list, hostId }: { participants: Participant[]; hostId: string }) => {
      setParticipants(list);
      setRoomMeta((prev) => (prev ? { ...prev, hostId } : prev));
    });

    s.on('chat-message', (msg: ChatMessage) => {
      setMessages((prev) => [...prev.slice(-199), msg]);
      if (panelModeRef.current !== 'chat' && msg.type === 'user') {
        setUnreadChat((c) => c + 1);
      }
    });

    s.on('live-reaction', (reaction: LiveReaction) => {
      setLiveReactions((prev) => [...prev.slice(-14), reaction]);
      setTimeout(() => {
        setLiveReactions((prev) => prev.filter((r) => r.id !== reaction.id));
      }, 2400);
    });

    s.on('media-updated', ({ mediaState: nextMedia, serverTime }: { mediaState: MediaState; serverTime: number }) => {
      setServerClockOffsetMs(serverTime - Date.now());
      setMediaState(nextMedia);
    });

    s.on('playback-synced', ({ mediaState: nextMedia, serverTime }: { mediaState: MediaState; serverTime: number }) => {
      setServerClockOffsetMs(serverTime - Date.now());
      setMediaState(nextMedia);
    });

    s.on('screen-share-started', ({ screenShare: next }: { screenShare: ScreenShareState }) => {
      setScreenShare(next);
      showToast(`${next.sharerName} started screen sharing.`);
    });

    s.on('screen-share-stopped', ({ stoppedBy }: { stoppedBy?: string }) => {
      setScreenShare(DEFAULT_SCREEN_SHARE);
      if (stoppedBy) {
        showToast(`Screen sharing ended (${stoppedBy}).`);
      }
    });

    s.on('spotify-updated', ({ spotifyState: next }: { spotifyState: SpotifyState }) => {
      setSpotifyState(next);
      if (next.embedUrl) {
        setSpotifyOpen(true);
        showToast(`${next.loadedBy || 'Someone'} linked a Spotify ${next.kind}.`);
      }
    });

    s.on(
      'room-settings-updated',
      (settings: { privacy: 'private' | 'public'; allowGuestPlayback: boolean; allowGuestScreenShare: boolean }) => {
        setRoomMeta((prev) => (prev ? { ...prev, ...settings } : prev));
        showToast('Room settings updated by host.');
      }
    );

    s.on('kicked', ({ reason }: { reason: string }) => {
      setKickedReason(reason || 'You were removed from this watch party.');
      s.disconnect();
    });

    return () => {
      s.emit('leave-room');
      s.disconnect();
      setSocket(null);
      setSocketConnected(false);
    };
  }, [entered, roomId, selfUserId, lookupError, kickedReason]);

  const isHost = roomMeta?.hostId === selfUserId;
  const canControlPlayback = Boolean(isHost || roomMeta?.allowGuestPlayback);
  const canShareScreen = Boolean(isHost || roomMeta?.allowGuestScreenShare);

  const webrtc = useWebRTC({
    socket,
    roomId: roomMeta?.id || roomId,
    selfUserId,
    participants,
    screenShare,
    onSystemToast: showToast,
  });

  function handleEnterFromGate(e: React.FormEvent) {
    e.preventDefault();
    if (!displayName.trim()) {
      setJoinError('Please enter your display name.');
      return;
    }
    saveDisplayName(displayName.trim());
    saveAvatarColor(avatarColor);
    setJoinError('');
    setEntered(true);
  }

  async function handleLoadUrl(url: string) {
    if (!socket) return;
    await new Promise<void>((resolve) => {
      socket.emit('set-media', { url }, (ack: { ok: boolean; error?: string }) => {
        if (!ack?.ok && ack?.error) {
          showToast(ack.error);
        }
        resolve();
      });
    });
  }

  async function handleSetSpotify(url: string): Promise<{ ok: boolean; error?: string }> {
    if (!socket) return { ok: false, error: 'Not connected to room.' };
    return new Promise((resolve) => {
      socket.emit('set-spotify', { url }, (ack: { ok: boolean; error?: string }) => {
        resolve(ack || { ok: false, error: 'Unable to link Spotify.' });
      });
    });
  }

  function handlePlaybackControl(payload: {
    action: 'play' | 'pause' | 'seek' | 'sync-heartbeat';
    currentTime: number;
    isPlaying?: boolean;
  }) {
    socket?.emit('playback-control', payload);
  }

  function handleRequestSync() {
    socket?.emit('request-sync');
    showToast('Resynchronized with host playback.');
  }

  function handleCopyCode() {
    const code = roomMeta?.id || roomId;
    navigator.clipboard?.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  }

  function handleCopyInviteLink() {
    const code = roomMeta?.id || roomId;
    const link = `${window.location.origin}/room/${code}`;
    navigator.clipboard?.writeText(link);
    setCopiedLink(true);
    showToast('Invitation link copied to clipboard!');
    setTimeout(() => setCopiedLink(false), 1800);
  }

  function handleToggleLocalMute(targetUserId: string) {
    setLocalAudioPrefs((prev) => {
      const cur = prev[targetUserId] ?? { muted: false, volume: 1 };
      return {
        ...prev,
        [targetUserId]: { ...cur, muted: !cur.muted },
      };
    });
  }

  function handleChangeLocalVolume(targetUserId: string, volume: number) {
    const clamped = Math.max(0, Math.min(1, volume));
    setLocalAudioPrefs((prev) => {
      const cur = prev[targetUserId] ?? { muted: false, volume: 1 };
      return {
        ...prev,
        [targetUserId]: {
          volume: clamped,
          muted: clamped === 0 ? true : cur.muted && clamped > 0 ? false : cur.muted,
        },
      };
    });
  }

  function handleLeaveRoom() {
    webrtc.leaveCall();
    socket?.emit('leave-room');
    navigate('/');
  }

  // Error / Kicked / Not Found screen
  if (lookupError || kickedReason) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#070b12] px-4 text-center">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0d1422] p-8 shadow-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
            <WifiOff className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-white">
            {kickedReason ? 'Removed from Watch Party' : 'Room Unavailable'}
          </h1>
          <p className="mt-2 text-sm text-slate-400">{kickedReason || lookupError}</p>
          <button
            onClick={() => navigate('/')}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  // Direct Invite Link Entry Gate (asks for Display Name / Passcode)
  if (!entered) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#070b12] px-4">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0d1422] p-6 shadow-2xl">
          <div className="flex items-center gap-3 border-b border-white/10 pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Tv className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">
                {roomPreview?.name || `Join Room ${roomId.toUpperCase()}`}
              </h1>
              <p className="text-xs text-slate-400">
                {roomPreview
                  ? `Hosted by ${roomPreview.hostName} • ${roomPreview.participantCount} online`
                  : 'Enter your display name to join friends'}
              </p>
            </div>
          </div>

          <form onSubmit={handleEnterFromGate} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={32}
                placeholder="Enter your name..."
                className="w-full rounded-xl border border-white/10 bg-[#070b12] px-4 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Avatar Color
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#070b12] p-2.5">
                {AVATAR_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setAvatarColor(c)}
                    className={`h-6 w-6 rounded-full ${
                      avatarColor === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[#070b12]' : 'opacity-75'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            {roomPreview?.hasPasscode && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Room Passcode
                </label>
                <input
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter passcode..."
                  className="w-full rounded-xl border border-white/10 bg-[#070b12] px-4 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
                />
              </div>
            )}

            {joinError && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-300">
                {joinError}
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-medium text-slate-300 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
              >
                Join Watch Party
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const onlineCount = participants.filter((p) => p.online).length;

  return (
    <div className="flex min-h-screen flex-col bg-[#070b12] text-slate-100 lg:h-screen lg:overflow-hidden">
      {/* Top Room Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0b111d]/95 px-4 py-3 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-3">
          <button
            onClick={handleLeaveRoom}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/10 hover:text-white"
            title="Back to Home"
          >
            <Tv className="h-4 w-4 text-emerald-400" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-sm font-bold text-white sm:text-base">
                {roomMeta?.name || 'Loading Watch Party...'}
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                <Radio className="h-2.5 w-2.5 animate-pulse" />
                Live
              </span>
              {roomMeta && (
                <span className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-slate-300 sm:inline-flex">
                  {roomMeta.privacy === 'private' ? <Lock className="h-2.5 w-2.5" /> : <Globe className="h-2.5 w-2.5" />}
                  {roomMeta.privacy === 'private' ? 'Private' : 'Open'}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-400">
              <span>
                {onlineCount} {onlineCount === 1 ? 'participant' : 'participants'}
              </span>
              <span>•</span>
              <span className={socketConnected ? 'text-emerald-400' : 'text-amber-400'}>
                {socketConnected ? 'Connected' : 'Reconnecting...'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyCode}
            className="font-mono-code inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#070b12] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/40"
            title="Copy Room Code"
          >
            {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 text-slate-400" />}
            {roomMeta?.id || roomId}
          </button>

          <button
            type="button"
            onClick={handleCopyInviteLink}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30 transition hover:bg-emerald-500 hover:text-slate-950"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
            {copiedLink ? 'Copied!' : 'Copy Invite Link'}
          </button>

          <button
            type="button"
            onClick={() => setSpotifyOpen((o) => !o)}
            title={spotifyOpen ? 'Minimize Spotify Music Space' : 'Open Spotify Music Space'}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              spotifyOpen
                ? 'bg-[#1DB954] text-slate-950 shadow-lg shadow-[#1DB954]/20'
                : spotifyState.embedUrl
                  ? 'border border-[#1DB954]/40 bg-[#1DB954]/15 text-[#1DB954] hover:bg-[#1DB954]/25'
                  : 'border border-white/10 bg-white/5 text-slate-200 hover:border-[#1DB954]/40 hover:text-[#1DB954]'
            }`}
          >
            <Music className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Spotify</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (panelMode === 'chat') {
                setPanelMode('closed');
              } else {
                setPanelMode('chat');
                setUnreadChat(0);
              }
            }}
            title={panelMode === 'chat' ? 'Close chat box' : 'Open chat box'}
            className={`relative inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              panelMode === 'chat'
                ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20'
                : 'border border-white/10 bg-white/5 text-slate-200 hover:border-emerald-500/40 hover:bg-white/10'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Chat</span>
            {unreadChat > 0 && panelMode !== 'chat' && (
              <span className="rounded-full bg-emerald-500 px-1.5 py-0.2 text-[10px] font-bold text-slate-950">
                {unreadChat}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setPanelMode((m) => (m === 'participants' ? 'closed' : 'participants'))}
            title={panelMode === 'participants' ? 'Close participants' : 'View participants'}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              panelMode === 'participants'
                ? 'bg-cyan-500 text-slate-950 shadow-lg shadow-cyan-500/20'
                : 'border border-white/10 bg-white/5 text-slate-200 hover:border-cyan-500/40 hover:bg-white/10'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span className="font-mono-code">{onlineCount}</span>
          </button>

          <button
            type="button"
            onClick={handleLeaveRoom}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Leave</span>
          </button>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border border-emerald-500/40 bg-[#0d1626] px-4 py-2 text-xs font-semibold text-emerald-200 shadow-2xl">
          {toast}
        </div>
      )}

      {/* Main Watch Party Dashboard */}
      <div className="flex flex-1 flex-col overflow-hidden lg:flex-row">
        {/* Left/Center Stage + Video Call Grid */}
        <main className="flex-1 overflow-y-auto p-4">
          <div className="mx-auto flex max-w-6xl flex-col gap-4">
            <VideoPlayerStage
              mediaState={mediaState}
              screenShare={screenShare}
              localScreenStream={webrtc.localScreenStream}
              remoteScreenStream={webrtc.remoteScreenStream}
              canControlPlayback={canControlPlayback}
              canShareScreen={canShareScreen}
              isHost={isHost}
              currentUserId={selfUserId}
              deafened={webrtc.deafened}
              serverClockOffsetMs={serverClockOffsetMs}
              liveReactions={liveReactions}
              onLoadUrl={handleLoadUrl}
              onPlaybackControl={handlePlaybackControl}
              onRequestSync={handleRequestSync}
              onStartScreenShare={webrtc.startScreenShare}
              onStopScreenShare={webrtc.stopScreenShare}
            />

            <CallDock
              inCall={webrtc.inCall}
              callStatus={webrtc.callStatus}
              micOn={webrtc.micOn}
              camOn={webrtc.camOn}
              deafened={webrtc.deafened}
              noiseCancellation={webrtc.noiseCancellation}
              aiNoiseActive={webrtc.aiNoiseActive}
              isScreenSharing={Boolean(webrtc.localScreenStream)}
              canShareScreen={canShareScreen}
              permissionNotice={webrtc.permissionNotice}
              onJoinCall={webrtc.joinCall}
              onLeaveCall={webrtc.leaveCall}
              onToggleMic={webrtc.toggleMic}
              onToggleCam={webrtc.toggleCam}
              onToggleDeafen={webrtc.toggleDeafen}
              onToggleNoiseCancellation={webrtc.toggleNoiseCancellation}
              onStartScreenShare={webrtc.startScreenShare}
              onStopScreenShare={webrtc.stopScreenShare}
              onSendReaction={(emoji) => socket?.emit('live-reaction', { emoji })}
            />

            <SpotifySpace
              spotifyState={spotifyState}
              open={spotifyOpen}
              deafened={webrtc.deafened}
              onClose={() => setSpotifyOpen(false)}
              onSetSpotify={handleSetSpotify}
            />
          </div>
        </main>

        {/* Right Sidebar: Video Grid (full height by default, minimized when Chat/Participants opens) */}
        <aside className="flex h-[520px] w-full shrink-0 flex-col border-t border-white/10 bg-[#0b111d] lg:h-auto lg:w-[360px] lg:border-l lg:border-t-0 xl:w-[390px]">
          <VideoTilesGrid
            participants={participants}
            selfUserId={selfUserId}
            inCall={webrtc.inCall}
            deafened={webrtc.deafened}
            compact={panelMode !== 'closed'}
            localMediaStream={webrtc.localMediaStream}
            remoteCameraStreams={webrtc.remoteCameraStreams}
            peerStatuses={webrtc.peerStatuses}
            activeSpeakers={webrtc.activeSpeakers}
            localAudioPrefs={localAudioPrefs}
            onToggleLocalMute={handleToggleLocalMute}
            onChangeLocalVolume={handleChangeLocalVolume}
            onJoinCall={webrtc.joinCall}
          />

          {panelMode !== 'closed' && (
            <>
              <div className="flex items-center gap-1 border-b border-white/10 p-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setPanelMode('chat');
                    setUnreadChat(0);
                  }}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-semibold transition ${
                    panelMode === 'chat'
                      ? 'bg-white/10 text-white shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Live Chat
                  {unreadChat > 0 && (
                    <span className="rounded-full bg-emerald-500 px-1.5 py-0.2 text-[10px] font-bold text-slate-950">
                      {unreadChat}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setPanelMode('participants')}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-semibold transition ${
                    panelMode === 'participants'
                      ? 'bg-white/10 text-white shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  Members ({onlineCount})
                </button>

                <button
                  type="button"
                  onClick={() => setPanelMode('closed')}
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
                  title="Close panel & expand video grid"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="min-h-0 flex-1">
                {panelMode === 'chat' ? (
                  <ChatSidebar
                    messages={messages}
                    participants={participants}
                    selfUserId={selfUserId}
                    onSendMessage={(payload) => socket?.emit('chat-message', payload)}
                  />
                ) : (
                  <ParticipantsPanel
                    participants={participants}
                    selfUserId={selfUserId}
                    isHost={isHost}
                    privacy={roomMeta?.privacy || 'private'}
                    allowGuestPlayback={Boolean(roomMeta?.allowGuestPlayback)}
                    allowGuestScreenShare={roomMeta?.allowGuestScreenShare ?? true}
                    activeSpeakers={webrtc.activeSpeakers}
                    localAudioPrefs={localAudioPrefs}
                    onToggleLocalMute={handleToggleLocalMute}
                    onChangeLocalVolume={handleChangeLocalVolume}
                    onKickParticipant={(targetUserId) => socket?.emit('kick-participant', { targetUserId })}
                    onTransferHost={(targetUserId) => socket?.emit('transfer-host', { targetUserId })}
                    onStopScreenShare={webrtc.stopScreenShare}
                    onUpdateSettings={(settings) => socket?.emit('update-room-settings', settings)}
                  />
                )}
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
