import {
  Crown,
  Globe,
  Lock,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  Settings,
  UserMinus,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LocalAudioPref, Participant } from '../types/watchParty';
import Avatar from './Avatar';

interface ParticipantsPanelProps {
  participants: Participant[];
  selfUserId: string;
  isHost: boolean;
  privacy: 'private' | 'public';
  allowGuestPlayback: boolean;
  allowGuestScreenShare: boolean;
  activeSpeakers: Set<string>;
  localAudioPrefs: Record<string, LocalAudioPref>;
  onToggleLocalMute: (userId: string) => void;
  onChangeLocalVolume: (userId: string, volume: number) => void;
  onKickParticipant: (targetUserId: string) => void;
  onTransferHost: (targetUserId: string) => void;
  onStopScreenShare: () => void;
  onUpdateSettings: (settings: {
    privacy?: 'private' | 'public';
    allowGuestPlayback?: boolean;
    allowGuestScreenShare?: boolean;
  }) => void;
}

export default function ParticipantsPanel({
  participants,
  selfUserId,
  isHost,
  privacy,
  allowGuestPlayback,
  allowGuestScreenShare,
  activeSpeakers,
  localAudioPrefs,
  onToggleLocalMute,
  onChangeLocalVolume,
  onKickParticipant,
  onTransferHost,
  onStopScreenShare,
  onUpdateSettings,
}: ParticipantsPanelProps) {
  const sorted = [...participants].sort((a, b) => {
    if (a.isHost !== b.isHost) return a.isHost ? -1 : 1;
    if (a.online !== b.online) return a.online ? -1 : 1;
    return a.joinedAt - b.joinedAt;
  });

  return (
    <div className="flex h-full flex-col overflow-y-auto p-4">
      {/* Host Room Controls */}
      {isHost && (
        <div className="mb-4 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.04] p-3.5">
          <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
            <Settings className="h-3.5 w-3.5" />
            Host Permissions & Privacy
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-300">Room Visibility</span>
              <button
                type="button"
                onClick={() => onUpdateSettings({ privacy: privacy === 'private' ? 'public' : 'private' })}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#070b12] px-2.5 py-1 text-[11px] font-semibold text-white hover:border-emerald-500/40"
              >
                {privacy === 'private' ? <Lock className="h-3 w-3 text-amber-400" /> : <Globe className="h-3 w-3 text-cyan-400" />}
                {privacy === 'private' ? 'Private' : 'Open Lobby'}
              </button>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span className="text-slate-300">Allow guest playback & URL</span>
              <input
                type="checkbox"
                checked={allowGuestPlayback}
                onChange={(e) => onUpdateSettings({ allowGuestPlayback: e.target.checked })}
                className="h-4 w-4 rounded accent-emerald-500"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span className="text-slate-300">Allow guest screen share</span>
              <input
                type="checkbox"
                checked={allowGuestScreenShare}
                onChange={(e) => onUpdateSettings({ allowGuestScreenShare: e.target.checked })}
                className="h-4 w-4 rounded accent-emerald-500"
              />
            </label>
          </div>
        </div>
      )}

      {/* Members List */}
      <div className="space-y-2">
        {sorted.map((p) => {
          const isSelf = p.id === selfUserId;
          const isSpeaking = activeSpeakers.has(p.id);
          const audioPref = localAudioPrefs[p.id] ?? { muted: false, volume: 1 };
          const isLocallyMuted = audioPref.muted || audioPref.volume === 0;
          return (
            <div
              key={p.id}
              className="flex flex-col gap-2 rounded-xl border border-white/10 bg-[#070b12]/70 p-2.5 transition hover:border-white/20"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar
                    name={p.name}
                    color={p.avatarColor}
                    size="sm"
                    isHost={p.isHost}
                    online={p.online}
                    isSpeaking={isSpeaking}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-white">
                        {p.name}
                        {isSelf ? ' (You)' : ''}
                      </span>
                      {p.isHost && (
                        <span className="rounded bg-amber-400/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                          Host
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-400">
                      <span>{p.online ? (p.inCall ? 'In call' : 'Watching') : 'Offline'}</span>
                      {p.isScreenSharing && (
                        <span className="inline-flex items-center gap-1 font-semibold text-cyan-300">
                          • <MonitorUp className="h-2.5 w-2.5" /> Sharing
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Media Status + Host Actions */}
                <div className="flex shrink-0 items-center gap-1">
                  <span
                    title={p.micOn ? 'Mic on' : 'Mic muted'}
                    className={`rounded-lg p-1.5 ${
                      p.micOn ? 'bg-emerald-500/10 text-emerald-400' : 'bg-white/5 text-slate-500'
                    }`}
                  >
                    {p.micOn ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
                  </span>

                  <span
                    title={p.camOn ? 'Camera on' : 'Camera off'}
                    className={`rounded-lg p-1.5 ${
                      p.camOn ? 'bg-emerald-500/10 text-emerald-400' : 'bg-white/5 text-slate-500'
                    }`}
                  >
                    {p.camOn ? <Video className="h-3.5 w-3.5" /> : <VideoOff className="h-3.5 w-3.5" />}
                  </span>

                  {isHost && p.isScreenSharing && !isSelf && (
                    <button
                      type="button"
                      onClick={onStopScreenShare}
                      title="Stop participant screen share"
                      className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300 transition hover:bg-rose-500 hover:text-white"
                    >
                      <MonitorOff className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {isHost && !isSelf && (
                    <>
                      <button
                        type="button"
                        onClick={() => onTransferHost(p.id)}
                        title="Make Host"
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-amber-400/15 hover:text-amber-300"
                      >
                        <Crown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onKickParticipant(p.id)}
                        title="Remove from room"
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/20 hover:text-rose-400"
                      >
                        <UserMinus className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Per-participant local mute & volume adjuster (affects only your device) */}
              {!isSelf && (
                <div className="flex items-center gap-2 border-t border-white/5 pt-2">
                  <button
                    type="button"
                    onClick={() => onToggleLocalMute(p.id)}
                    title={isLocallyMuted ? `Unmute ${p.name} for you` : `Mute ${p.name} for you only`}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                      isLocallyMuted
                        ? 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/30 hover:bg-rose-500/30'
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {isLocallyMuted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3 text-emerald-400" />}
                    {isLocallyMuted ? 'Muted for you' : 'For you'}
                  </button>

                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={isLocallyMuted ? 0 : audioPref.volume}
                    onChange={(e) => onChangeLocalVolume(p.id, Number(e.target.value))}
                    className="h-1.5 flex-1 cursor-pointer accent-emerald-400"
                    aria-label={`Volume for ${p.name}`}
                  />

                  <span className="font-mono-code w-8 text-right text-[10px] text-slate-400">
                    {isLocallyMuted ? '0%' : `${Math.round(audioPref.volume * 100)}%`}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
