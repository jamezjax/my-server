import { useEffect, useRef, useState } from 'react';
import { ArrowDown, Crown, Send, Smile } from 'lucide-react';
import { ChatMessage, Participant } from '../types/watchParty';
import { formatMessageTimestamp } from '../utils/identity';
import Avatar from './Avatar';

const EMOJI_LIST = [
  '⚽', '🏀', '🏈', '🏏', '🎾', '🏎️', '🏆', '🥇',
  '🔥', '👏', '🙌', '😱', '🤯', '🥳', '🎉', '💪',
  '😂', '😭', '😤', '👀', '💯', '⚡', '❤️', '🚩',
];

interface ChatSidebarProps {
  messages: ChatMessage[];
  participants: Participant[];
  selfUserId: string;
  onSendMessage: (text: string) => void;
}

export default function ChatSidebar({
  messages,
  participants,
  selfUserId,
  onSendMessage,
}: ChatSidebarProps) {
  const [text, setText] = useState('');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const onlineParticipants = participants.filter((p) => p.online);

  useEffect(() => {
    if (autoScroll) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, autoScroll]);

  function handleScroll() {
    const el = scrollContainerRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 70;
    setAutoScroll(nearBottom);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    onSendMessage(clean);
    setText('');
    setEmojiOpen(false);
    setAutoScroll(true);
  }

  function insertEmoji(emoji: string) {
    setText((prev) => `${prev}${emoji}`);
  }

  return (
    <div className="flex h-full flex-col">
      {/* Online Friends Strip */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          <span className="text-xs font-semibold text-slate-300">
            {onlineParticipants.length} {onlineParticipants.length === 1 ? 'Friend' : 'Friends'} Online
          </span>
        </div>
        <div className="flex -space-x-1.5">
          {onlineParticipants.slice(0, 5).map((p) => (
            <Avatar key={p.id} name={p.name} color={p.avatarColor} size="xs" isHost={p.isHost} />
          ))}
        </div>
      </div>

      {/* Message Feed */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="relative flex-1 space-y-3 overflow-y-auto px-4 py-4"
      >
        {messages.map((msg) => {
          if (msg.type === 'system') {
            return (
              <div key={msg.id} className="flex justify-center">
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-center text-[11px] text-slate-400">
                  {msg.text}
                </span>
              </div>
            );
          }

          const isSelf = msg.senderId === selfUserId;
          return (
            <div key={msg.id} className="group flex items-start gap-2.5 rounded-xl px-1.5 py-1 transition hover:bg-white/[0.03]">
              <Avatar
                name={msg.senderName || '?'}
                color={msg.avatarColor || '#10b981'}
                size="sm"
                isHost={msg.isHost}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-1.5">
                  <span
                    className={`truncate text-xs font-bold ${
                      isSelf ? 'text-emerald-300' : 'text-slate-100'
                    }`}
                  >
                    {msg.senderName}
                  </span>
                  {msg.isHost && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-amber-400/15 px-1 py-0.2 text-[9px] font-bold uppercase text-amber-300">
                      <Crown className="h-2.5 w-2.5" /> Host
                    </span>
                  )}
                  <span className="font-mono-code text-[10px] text-slate-500">
                    {formatMessageTimestamp(msg.timestamp)}
                  </span>
                </div>
                <p className="mt-0.5 break-words text-[13px] leading-relaxed text-slate-200">{msg.text}</p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {!autoScroll && (
        <div className="flex justify-center pb-2">
          <button
            type="button"
            onClick={() => {
              setAutoScroll(true);
              bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-3 py-1 text-[11px] font-semibold text-slate-950 shadow-lg"
          >
            <ArrowDown className="h-3 w-3" />
            Latest messages
          </button>
        </div>
      )}

      {/* Message Composer */}
      <div className="relative border-t border-white/10 p-3">
        {emojiOpen && (
          <div className="absolute bottom-full left-3 right-3 z-20 mb-2 grid grid-cols-8 gap-1 rounded-xl border border-white/10 bg-[#11192b] p-2.5 shadow-2xl">
            {EMOJI_LIST.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => insertEmoji(emoji)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-lg transition hover:scale-110 hover:bg-white/10"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#070b12] px-2.5 py-1.5 focus-within:border-emerald-500/60">
          <button
            type="button"
            onClick={() => setEmojiOpen((o) => !o)}
            className={`rounded-lg p-1.5 transition ${
              emojiOpen ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:bg-white/10 hover:text-white'
            }`}
            title="Insert emoji"
          >
            <Smile className="h-4 w-4" />
          </button>

          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
            placeholder="Message the watch party..."
            className="flex-1 bg-transparent py-1 text-xs text-white placeholder-slate-500 outline-none sm:text-sm"
          />

          <button
            type="submit"
            disabled={!text.trim()}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 text-slate-950 transition hover:bg-emerald-400 disabled:opacity-40"
            title="Send message"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
