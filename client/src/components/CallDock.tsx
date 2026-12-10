import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AudioLines,
  LayoutGrid,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  PhoneCall,
  PhoneOff,
  Video,
  VideoOff,
  Wifi,
} from 'lucide-react';
import { Participant } from '../types/watchParty';
import { CallStatus } from '../hooks/useWebRTC';
import Avatar from './Avatar';

const QUICK_REACTIONS = ['⚽', '🔥', '👏', '😱', '🏆', '🎉'];

interface VideoTileProps {
  participant: Participant;
  stream: MediaStream | null;
  isSelf: boolean;
  isSpeaking: boolean;
  connectionState?: string;
}

function VideoTile({ participant, stream, isSelf, isSpeaking, connectionState }: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  const hasVideo = Boolean(stream && participant.camOn && stream.getVideoTracks().some((t) => t.enabled));

  // Dedicated audio element for remote participants — never unmounted or resized when camera turns off
  useEffect(() => {
    const audioEl = audioRef.current;
    if (!audioEl || isSelf) return;

    if (!stream) {
      audioEl.srcObject = null;
      return;
    }

    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length > 0) {
      audioEl.srcObject = new MediaStream(audioTracks);
      audioEl.muted = false;
      audioEl.play().catch(() => {});
    } else {
      audioEl.srcObject = null;
    }

    const handleAddTrack = () => {
      const tracks = stream.getAudioTracks();
      if (tracks.length > 0 && audioRef.current) {
        audioRef.current.srcObject = new MediaStream(tracks);
        audioRef.current.play().catch(() => {});
      }
    };

    stream.addEventListener('addtrack', handleAddTrack);
    return () => {
      stream.removeEventListener('addtrack', handleAddTrack);
    };
  }, [stream, isSelf, participant.micOn]);

  // Dedicated muted video element (only renders video)
  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    if (stream && hasVideo) {
      if (videoEl.srcObject !== stream) {
        videoEl.srcObject = stream;
      }
      videoEl.play().catch(() => {});
    } else {
      videoEl.srcObject = null;
    }
  }, [stream, hasVideo]);

  return (
    <div
      className={`relative flex aspect-video w-full flex-col items-center justify-center overflow-hidden rounded-xl border bg-[#090f1b] transition-all duration-200 ${
        isSpeaking
          ? 'border-emerald-400 shadow-lg shadow-emerald-500/20 ring-2 ring-emerald-400/50'
          : 'border-white/10'
      }`}
    >
      {/* Always-mounted audio element for remote peers, independent of camera state */}
      {!isSelf && <audio ref={audioRef} autoPlay playsInline />}

      {hasVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`h-full w-full object-cover ${isSelf ? '-scale-x-100' : ''}`}
        />
      ) : (
        <div className="flex flex-col items-center justify-center p-3">
          <Avatar
            name={participant.name}
            color={participant.avatarColor}
            size="md"
            isHost={participant.isHost}
            isSpeaking={isSpeaking}
          />
        </div>
      )}

      {/* Bottom Name & Status Pill */}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/85 via-black/40 to-transparent px-2.5 py-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          {!isSelf && connectionState && (
            <span
              title={`WebRTC: ${connectionState}`}
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                connectionState === 'connected' || connectionState === 'completed'
                  ? 'bg-emerald-400'
                  : connectionState === 'failed'
                    ? 'bg-rose-500'
                    : 'bg-amber-400 animate-pulse'
              }`}
            />
          )}
          <span className="truncate text-[11px] font-semibold text-white">
            {participant.name}
            {isSelf ? ' (You)' : ''}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {participant.micOn ? (
            <Mic className={`h-3 w-3 ${isSpeaking ? 'text-emerald-400' : 'text-slate-200'}`} />
          ) : (
            <MicOff className="h-3 w-3 text-rose-400" />
          )}
        </div>
      </div>

      {isSpeaking && (
        <div className="absolute left-2 top-2 rounded-full bg-emerald-500/90 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-950">
          Speaking
        </div>
      )}
    </div>
  );
}

interface CallDockProps {
  participants: Participant[];
  selfUserId: string;
  inCall: boolean;
  callStatus: CallStatus;
  micOn: boolean;
  camOn: boolean;
  noiseCancellation: boolean;
  aiNoiseActive: boolean;
  isScreenSharing: boolean;
  canShareScreen: boolean;
  permissionNotice: string | null;
  localMediaStream: MediaStream | null;
  remoteCameraStreams: Record<string, MediaStream>;
  peerStatuses: Record<string, string>;
  activeSpeakers: Set<string>;
  onJoinCall: () => void;
  onLeaveCall: () => void;
  onToggleMic: () => void;
  onToggleCam: () => void;
  onToggleNoiseCancellation: () => void;
  onStartScreenShare: () => void;
  onStopScreenShare: () => void;
  onSendReaction: (emoji: string) => void;
}

export default function CallDock({
  participants,
  selfUserId,
  inCall,
  callStatus,
  micOn,
  camOn,
  noiseCancellation,
  aiNoiseActive,
  isScreenSharing,
  canShareScreen,
  permissionNotice,
  localMediaStream,
  remoteCameraStreams,
  peerStatuses,
  activeSpeakers,
  onJoinCall,
  onLeaveCall,
  onToggleMic,
  onToggleCam,
  onToggleNoiseCancellation,
  onStartScreenShare,
  onStopScreenShare,
  onSendReaction,
}: CallDockProps) {
  const [expandedGrid, setExpandedGrid] = useState(false);

  const callParticipants = participants.filter((p) => p.online && p.inCall);

  return (
    <div className="flex flex-col gap-3">
      {/* Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0c1320]/90 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          {!inCall ? (
            <button
              type="button"
              onClick={onJoinCall}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 sm:text-sm"
            >
              <PhoneCall className="h-4 w-4" />
              Join Voice & Video
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onToggleMic}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  micOn
                    ? 'bg-white/10 text-white hover:bg-white/15'
                    : 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40 hover:bg-rose-500/30'
                }`}
              >
                {micOn ? <Mic className="h-4 w-4 text-emerald-400" /> : <MicOff className="h-4 w-4" />}
                {micOn ? 'Mute' : 'Unmute'}
              </button>

              <button
                type="button"
                onClick={onToggleCam}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  camOn
                    ? 'bg-white/10 text-white hover:bg-white/15'
                    : 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40 hover:bg-rose-500/30'
                }`}
              >
                {camOn ? <Video className="h-4 w-4 text-emerald-400" /> : <VideoOff className="h-4 w-4" />}
                {camOn ? 'Cam Off' : 'Cam On'}
              </button>

              <button
                type="button"
                onClick={onToggleNoiseCancellation}
                title={
                  aiNoiseActive
                    ? 'AI RNNoise background noise cancellation'
                    : 'Browser noise cancellation'
                }
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  noiseCancellation
                    ? 'border border-emerald-500/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                    : 'border border-white/10 bg-white/5 text-slate-400 hover:bg-white/10 hover:text-slate-200'
                }`}
              >
                <AudioLines className="h-4 w-4" />
                {noiseCancellation ? 'Noise Cancel' : 'NC Off'}
              </button>

              <button
                type="button"
                onClick={onLeaveCall}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-400 sm:text-sm"
              >
                <PhoneOff className="h-4 w-4" />
                Leave Call
              </button>
            </>
          )}

          {isScreenSharing ? (
            <button
              type="button"
              onClick={onStopScreenShare}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/20 px-3.5 py-2 text-xs font-semibold text-rose-300 ring-1 ring-rose-500/40 transition hover:bg-rose-500 hover:text-white sm:text-sm"
            >
              <MonitorOff className="h-4 w-4" />
              Stop Screen
            </button>
          ) : (
            <button
              type="button"
              disabled={!canShareScreen}
              onClick={onStartScreenShare}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-cyan-500/40 hover:bg-cyan-500/15 hover:text-cyan-300 disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm"
            >
              <MonitorUp className="h-4 w-4 text-cyan-400" />
              Share Screen
            </button>
          )}
        </div>

        {/* Right: Quick Stadium Reactions & Call Status */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#070b12] px-2 py-1">
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => onSendReaction(emoji)}
                className="rounded-lg px-1.5 py-1 text-sm transition hover:scale-125 hover:bg-white/10"
                title={`React ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>

          {inCall && (
            <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-[#070b12] px-3 py-1 text-[11px] font-medium">
              <Wifi
                className={`h-3.5 w-3.5 ${
                  callStatus === 'connected'
                    ? 'text-emerald-400'
                    : callStatus === 'reconnecting'
                      ? 'text-amber-400 animate-pulse'
                      : 'text-cyan-400 animate-pulse'
                }`}
              />
              <span className="capitalize text-slate-300">{callStatus}</span>
            </div>
          )}

          {callParticipants.length > 0 && (
            <button
              type="button"
              onClick={() => setExpandedGrid((e) => !e)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                expandedGrid
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
              title="Toggle larger video grid"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Grid
            </button>
          )}
        </div>
      </div>

      {permissionNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
          <span>{permissionNotice}</span>
        </div>
      )}

      {/* Responsive WebRTC Video Grid */}
      {callParticipants.length > 0 && (
        <div
          className={`grid gap-3 ${
            expandedGrid
              ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
          }`}
        >
          {callParticipants.map((participant) => {
            const isSelf = participant.id === selfUserId;
            const stream = isSelf ? localMediaStream : remoteCameraStreams[participant.socketId] || null;
            return (
              <VideoTile
                key={participant.id}
                participant={participant}
                stream={stream}
                isSelf={isSelf}
                isSpeaking={activeSpeakers.has(participant.id)}
                connectionState={isSelf ? undefined : peerStatuses[participant.socketId]}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
