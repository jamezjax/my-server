import crypto from 'node:crypto';

const ROOM_CHARSET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const AVATAR_COLORS = [
  '#10b981',
  '#3b82f6',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#06b6d4',
  '#f97316',
  '#14b8a6',
];

function generateRoomCode() {
  let code = '';
  const bytes = crypto.randomBytes(8);
  for (let i = 0; i < 8; i++) {
    code += ROOM_CHARSET[bytes[i] % ROOM_CHARSET.length];
  }
  return `${code.slice(0, 4)}-${code.slice(4, 8)}`;
}

export function pickAvatarColor(seed = '') {
  if (!seed) {
    return AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  }
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export class RoomManager {
  constructor() {
    this.rooms = new Map();
    this.disconnectTimers = new Map();

    // Periodically clean up empty rooms older than 45 minutes
    setInterval(() => {
      const now = Date.now();
      for (const [id, room] of this.rooms.entries()) {
        const onlineCount = Array.from(room.participants.values()).filter((p) => p.online).length;
        if (onlineCount === 0 && now - room.lastActivityAt > 45 * 60 * 1000) {
          this.rooms.delete(id);
        }
      }
    }, 5 * 60 * 1000);
  }

  normalizeRoomId(rawId) {
    return (rawId || '').trim().toUpperCase();
  }

  createRoom({ name, privacy = 'private', passcode = '', hostId, hostName }) {
    let id = generateRoomCode();
    while (this.rooms.has(id)) {
      id = generateRoomCode();
    }

    const cleanName = (name || '').trim() || 'Matchday Watch Party';
    const cleanPasscode = (passcode || '').trim();
    const now = Date.now();

    const room = {
      id,
      name: cleanName.slice(0, 60),
      privacy: privacy === 'public' ? 'public' : 'private',
      passcode: cleanPasscode || null,
      hostId,
      hostName: (hostName || 'Host').trim().slice(0, 32),
      createdAt: now,
      lastActivityAt: now,
      allowGuestPlayback: false,
      allowGuestScreenShare: true,
      participants: new Map(),
      kickedUsers: new Set(),
      mediaState: {
        url: '',
        embedUrl: '',
        sourceType: 'none',
        videoId: '',
        twitchKind: '',
        hostname: '',
        title: '',
        reason: '',
        isPlaying: false,
        currentTime: 0,
        playbackRate: 1,
        updatedAt: now,
      },
      screenShare: {
        active: false,
        sharerId: null,
        sharerName: null,
        sharerSocketId: null,
        startedAt: null,
      },
      spotifyState: {
        url: '',
        embedUrl: '',
        kind: '',
        spotifyId: '',
        loadedBy: '',
        updatedAt: now,
      },
      messages: [
        {
          id: crypto.randomUUID(),
          type: 'system',
          text: `Room "${cleanName.slice(0, 60)}" created. Share the invite link to bring friends in!`,
          timestamp: now,
        },
      ],
    };

    this.rooms.set(id, room);
    return room;
  }

  getRoom(rawId) {
    return this.rooms.get(this.normalizeRoomId(rawId)) || null;
  }

  getComputedTime(mediaState) {
    if (!mediaState || mediaState.sourceType === 'none' || mediaState.sourceType === 'blocked') {
      return 0;
    }
    if (!mediaState.isPlaying) {
      return mediaState.currentTime || 0;
    }
    const elapsedSec = Math.max(0, (Date.now() - mediaState.updatedAt) / 1000);
    return (mediaState.currentTime || 0) + elapsedSec * (mediaState.playbackRate || 1);
  }

  serializeParticipant(p) {
    return {
      id: p.id,
      socketId: p.socketId,
      name: p.name,
      avatarColor: p.avatarColor,
      isHost: p.isHost,
      micOn: p.micOn,
      camOn: p.camOn,
      inCall: p.inCall,
      isScreenSharing: p.isScreenSharing,
      online: p.online,
      joinedAt: p.joinedAt,
    };
  }

  serializeRoomSummary(room) {
    const participants = Array.from(room.participants.values());
    const onlineParticipants = participants.filter((p) => p.online);
    return {
      id: room.id,
      name: room.name,
      privacy: room.privacy,
      hasPasscode: Boolean(room.passcode),
      hostName: room.hostName,
      participantCount: onlineParticipants.length,
      participantsPreview: onlineParticipants.slice(0, 6).map((p) => ({
        id: p.id,
        name: p.name,
        avatarColor: p.avatarColor,
        isHost: p.isHost,
      })),
      hasVideo: room.mediaState.sourceType !== 'none' && room.mediaState.sourceType !== 'blocked',
      videoTitle: room.mediaState.title || '',
      activeScreenShare: room.screenShare.active,
      createdAt: room.createdAt,
    };
  }

  serializeFullRoomState(room) {
    const now = Date.now();
    return {
      id: room.id,
      name: room.name,
      privacy: room.privacy,
      hasPasscode: Boolean(room.passcode),
      hostId: room.hostId,
      allowGuestPlayback: room.allowGuestPlayback,
      allowGuestScreenShare: room.allowGuestScreenShare,
      participants: Array.from(room.participants.values()).map((p) => this.serializeParticipant(p)),
      mediaState: {
        ...room.mediaState,
        computedTime: this.getComputedTime(room.mediaState),
      },
      screenShare: { ...room.screenShare },
      spotifyState: { ...room.spotifyState },
      messages: room.messages.slice(-150),
      serverTime: now,
    };
  }

  listPublicRooms() {
    const list = [];
    for (const room of this.rooms.values()) {
      if (room.privacy === 'public') {
        const onlineCount = Array.from(room.participants.values()).filter((p) => p.online).length;
        // Show public rooms that have at least 1 online participant or were created in the last 10 mins
        if (onlineCount > 0 || Date.now() - room.createdAt < 10 * 60 * 1000) {
          list.push(this.serializeRoomSummary(room));
        }
      }
    }
    return list.sort((a, b) => b.participantCount - a.participantCount || b.createdAt - a.createdAt);
  }

  addMessage(room, msg) {
    const entry = {
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      ...msg,
    };
    room.messages.push(entry);
    if (room.messages.length > 200) {
      room.messages = room.messages.slice(-200);
    }
    room.lastActivityAt = Date.now();
    return entry;
  }

  cancelDisconnectTimer(roomId, userId) {
    const key = `${roomId}:${userId}`;
    const timer = this.disconnectTimers.get(key);
    if (timer) {
      clearTimeout(timer);
      this.disconnectTimers.delete(key);
    }
  }

  scheduleDisconnectCleanup(roomId, userId, onRemoved) {
    const key = `${roomId}:${userId}`;
    this.cancelDisconnectTimer(roomId, userId);
    const timer = setTimeout(() => {
      this.disconnectTimers.delete(key);
      const room = this.getRoom(roomId);
      if (!room) return;
      const participant = room.participants.get(userId);
      if (participant && !participant.online) {
        room.participants.delete(userId);
        // Reassign host if original host left permanently and someone else is online
        if (participant.isHost) {
          const nextOnline = Array.from(room.participants.values()).find((p) => p.online);
          if (nextOnline) {
            nextOnline.isHost = true;
            room.hostId = nextOnline.id;
            room.hostName = nextOnline.name;
            onRemoved(participant, nextOnline);
            return;
          }
        }
        onRemoved(participant, null);
      }
    }, 10000);
    this.disconnectTimers.set(key, timer);
  }
}
