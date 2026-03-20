import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { format } from 'date-fns';
import {
  HiPaperAirplane,
  HiTrash,
  HiChatAlt2,
  HiReply,
  HiBookmark,
  HiSpeakerphone,
  HiEmojiHappy,
  HiX
} from 'react-icons/hi';

const REACTIONS = ['👍', '❤️', '🎉', '👏', '🔥'];

const getSenderName = (sender) => {
  if (!sender) return 'User';
  return sender.firstName || sender.organizerName || 'User';
};

const asComparableUserId = (value) => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value._id) return String(value._id);
  return String(value);
};

const sortMessages = (list) => {
  return [...list].sort((a, b) => {
    if ((a.isPinned ? 1 : 0) !== (b.isPinned ? 1 : 0)) {
      return (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0);
    }
    return new Date(a.createdAt) - new Date(b.createdAt);
  });
};

const DiscussionForum = ({ eventId, title = 'Discussion Forum' }) => {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [newMsg, setNewMsg] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [isAnnouncement, setIsAnnouncement] = useState(false);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState('');
  const [sending, setSending] = useState(false);
  const socketRef = useRef(null);
  const messagesEndRef = useRef(null);

  const canModerate = user?.role === 'organizer' || user?.role === 'admin';

  useEffect(() => {
    const fetchMessages = async () => {
      try {
        setLoading(true);
        setAccessError('');
        const res = await API.get(`/chat/${eventId}`);
        setMessages(sortMessages(res.data.messages || []));
      } catch (err) {
        setAccessError(err.response?.data?.message || 'Failed to load discussion forum');
      } finally {
        setLoading(false);
      }
    };

    fetchMessages();

    const token = localStorage.getItem('token');
    const socketUrl = window.location.origin.replace(':5173', ':5000');
    const socket = io(socketUrl, {
      auth: { token }
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('join-event', eventId);
    });

    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', (err) => {
      setConnected(false);
      setAccessError(err?.message || 'Failed to connect to discussion server');
    });
    socket.on('join-error', (payload) => {
      setAccessError(payload?.message || 'Not authorized to join this discussion');
    });

    socket.on('new-message', (message) => {
      setMessages(prev => {
        if (prev.some(m => m._id === message._id)) return prev;
        return sortMessages([...prev, message]);
      });
    });

    socket.on('message-updated', (updated) => {
      setMessages(prev => {
        const exists = prev.some(m => m._id === updated._id);
        if (!exists) return sortMessages([...prev, updated]);
        return sortMessages(prev.map(m => (m._id === updated._id ? updated : m)));
      });
    });

    socket.on('message-deleted', ({ messageId }) => {
      setMessages(prev => prev.filter(m => m._id !== messageId));
    });

    return () => {
      socket.emit('leave-event', eventId);
      socket.disconnect();
    };
  }, [eventId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!newMsg.trim()) return;

    setSending(true);
    try {
      await API.post(`/chat/${eventId}`, {
        content: newMsg.trim(),
        parentMessage: replyTo?._id,
        isAnnouncement: canModerate ? isAnnouncement : false
      });
      setNewMsg('');
      setReplyTo(null);
      setIsAnnouncement(false);
    } catch (err) {
      setAccessError(err.response?.data?.message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (messageId) => {
    try {
      await API.delete(`/chat/${eventId}/${messageId}`);
      setMessages(prev => prev.filter(m => m._id !== messageId));
    } catch (err) {
      setAccessError(err.response?.data?.message || 'Failed to delete message');
    }
  };

  const handlePinToggle = async (message) => {
    try {
      const res = await API.put(`/chat/${eventId}/${message._id}/pin`, { isPinned: !message.isPinned });
      setMessages(prev => sortMessages(prev.map(m => (m._id === message._id ? res.data : m))));
    } catch (err) {
      setAccessError(err.response?.data?.message || 'Failed to update pin');
    }
  };

  const handleReaction = async (messageId, emoji) => {
    try {
      const res = await API.put(`/chat/${eventId}/${messageId}/react`, { emoji });
      setMessages(prev => sortMessages(prev.map(m => (m._id === messageId ? res.data : m))));
    } catch (err) {
      setAccessError(err.response?.data?.message || 'Failed to react');
    }
  };

  const getReactionCount = (message, emoji) => {
    return (message.reactions || []).filter(r => r.emoji === emoji).length;
  };

  const hasReacted = (message, emoji) => {
    return (message.reactions || []).some(
      r => r.emoji === emoji && asComparableUserId(r.user) === asComparableUserId(user?._id)
    );
  };

  return (
    <div className="card overflow-hidden">
      <div className="px-5 py-3 border-b border-gray-200 flex items-center justify-between bg-gray-50">
        <h3 className="font-semibold text-gray-900 flex items-center gap-2">
          <HiChatAlt2 className="w-5 h-5 text-primary-600" /> {title}
        </h3>
        <span className={`w-2 h-2 rounded-full ${connected ? 'bg-green-500' : 'bg-red-400'}`} />
      </div>

      {accessError && (
        <div className="mx-4 mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {accessError}
        </div>
      )}

      {replyTo && (
        <div className="mx-4 mt-3 flex items-start justify-between gap-2 rounded-lg border border-primary-200 bg-primary-50 px-3 py-2">
          <div>
            <p className="text-xs font-semibold text-primary-700">Replying to {getSenderName(replyTo.sender)}</p>
            <p className="text-sm text-primary-700 line-clamp-2">{replyTo.content}</p>
          </div>
          <button type="button" onClick={() => setReplyTo(null)} className="text-primary-600 hover:text-primary-800">
            <HiX className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="h-80 overflow-y-auto p-4 space-y-3 bg-gray-50/50">
        {loading && <p className="text-center text-gray-400 text-sm py-8">Loading messages...</p>}
        {messages.length === 0 && (
          <p className="text-center text-gray-400 text-sm py-8">No messages yet. Start the conversation!</p>
        )}
        {messages.map((msg) => {
          const isOwn = asComparableUserId(msg.sender) === asComparableUserId(user?._id);
          return (
            <div key={msg._id} className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[75%] rounded-xl px-4 py-2 ${
                isOwn
                  ? 'bg-primary-600 text-white rounded-br-sm'
                  : 'bg-white border border-gray-200 rounded-bl-sm'
              }`}>
                <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                  {!isOwn && (
                    <p className="text-xs font-medium text-primary-600">{getSenderName(msg.sender)}</p>
                  )}
                  {msg.isAnnouncement && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                      <HiSpeakerphone className="w-3 h-3" /> Announcement
                    </span>
                  )}
                  {msg.isPinned && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                      <HiBookmark className="w-3 h-3" /> Pinned
                    </span>
                  )}
                </div>

                {msg.parentMessage && (
                  <div className={`mb-1 rounded-lg px-2 py-1 text-xs ${isOwn ? 'bg-primary-500/60 text-primary-100' : 'bg-gray-100 text-gray-500'}`}>
                    Reply to {getSenderName(msg.parentMessage.sender)}: {msg.parentMessage.content}
                  </div>
                )}

                <p className={`text-sm ${isOwn ? 'text-white' : 'text-gray-700'}`}>{msg.content}</p>

                <div className="mt-2 flex flex-wrap items-center gap-1">
                  {REACTIONS.map((emoji) => {
                    const count = getReactionCount(msg, emoji);

                    return (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => handleReaction(msg._id, emoji)}
                        className={`rounded-full px-2 py-0.5 text-xs ${
                          hasReacted(msg, emoji)
                            ? 'bg-primary-100 text-primary-700'
                            : isOwn
                              ? 'bg-primary-500/60 text-primary-100'
                              : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {emoji} {count > 0 ? count : ''}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between mt-1 gap-2">
                  <p className={`text-xs ${isOwn ? 'text-primary-200' : 'text-gray-400'}`}>
                    {msg.createdAt ? format(new Date(msg.createdAt), 'h:mm a') : ''}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setReplyTo(msg)}
                      className={isOwn ? 'text-primary-200 hover:text-white' : 'text-gray-400 hover:text-gray-600'}
                    >
                      <HiReply className="w-3 h-3" />
                    </button>

                    {canModerate && (
                      <button
                        type="button"
                        onClick={() => handlePinToggle(msg)}
                        className={isOwn ? 'text-primary-200 hover:text-white' : 'text-gray-400 hover:text-gray-600'}
                      >
                        <HiBookmark className="w-3 h-3" />
                      </button>
                    )}

                    {(isOwn || canModerate) && (
                      <button
                        type="button"
                        onClick={() => handleDelete(msg._id)}
                        className={isOwn ? 'text-primary-200 hover:text-white' : 'text-gray-400 hover:text-gray-600'}
                      >
                        <HiTrash className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={handleSend} className="px-4 py-3 border-t border-gray-200 flex gap-2">
        <div className="flex-1 space-y-2">
          <input
            className="input-field w-full"
            placeholder="Type a message..."
            value={newMsg}
            onChange={e => setNewMsg(e.target.value)}
            maxLength={500}
          />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1">
              <span className="text-xs text-gray-400 mr-1">
                <HiEmojiHappy className="inline-block w-4 h-4" /> React quickly:
              </span>
              {REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setNewMsg(prev => `${prev}${emoji}`)}
                  className="rounded px-1.5 py-0.5 text-sm hover:bg-gray-100"
                >
                  {emoji}
                </button>
              ))}
            </div>
            {canModerate && (
              <label className="flex items-center gap-1.5 text-xs text-gray-500">
                <input
                  type="checkbox"
                  checked={isAnnouncement}
                  onChange={e => setIsAnnouncement(e.target.checked)}
                />
                Post as announcement
              </label>
            )}
          </div>
        </div>
        <button type="submit" disabled={!newMsg.trim() || sending}
          className="btn-primary px-4 disabled:opacity-50 disabled:cursor-not-allowed">
          <HiPaperAirplane className="w-5 h-5 rotate-90" />
        </button>
      </form>
    </div>
  );
};

export default DiscussionForum;
