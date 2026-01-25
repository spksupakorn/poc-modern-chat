'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { authService } from '@/services/auth.service';
import { apiService, Message, User, RoomMember } from '@/services/api.service';
import { socketService } from '@/services/socket.service';
import { useChatStore } from '@/store/chat.store';
import { format } from 'date-fns';
import ReactMarkdown from 'react-markdown';

export default function ChatRoomPage() {
  const router = useRouter();
  const params = useParams();
  const roomId = params.roomId as string;

  const { user, currentRoom, setCurrentRoom, messages, setMessages, addMessage, updateMessage, typingUsers, addTypingUser, removeTypingUser, updateMessageReadCount, setUser } = useChatStore();

  const [loading, setLoading] = useState(true);
  const [messageInput, setMessageInput] = useState('');
  const [contentType, setContentType] = useState<'text' | 'markdown' | 'html'>('text');
  const [isTyping, setIsTyping] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [showEditHistory, setShowEditHistory] = useState<string | null>(null);
  const [editHistory, setEditHistory] = useState<any[]>([]);
  const [socketConnected, setSocketConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  
  // Members management
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [inviteLoading, setInviteLoading] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout>();
  const messageContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const currentUser = authService.getUser();
    if (!currentUser) {
      router.push('/login');
      return;
    }

    // Set user in store if not already set
    if (!user) {
      setUser(currentUser);
    }

    loadRoom();
    loadMembers();
    setupSocket();

    return () => {
      console.log('Cleanup: Leaving room and removing event listeners for room:', roomId);
      
      // Leave room - use roomId from params, not currentRoom which might be stale
      socketService.leaveRoom({ roomId });
      
      // Remove all event listeners to prevent memory leaks and unwanted behavior
      socketService.off('message:new');
      socketService.off('message:edited');
      socketService.off('typing:start');
      socketService.off('typing:stop');
      socketService.off('message:read');
    };
  }, [roomId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages[roomId]]);

  const loadRoom = async () => {
    try {
      const room = await apiService.getRoomById(roomId);
      setCurrentRoom(room);

      const roomMessages = await apiService.getMessages(roomId);
      setMessages(roomId, roomMessages);
      
      // Mark the latest message as the last read message
      // This updates the user's "last read" pointer for the room
      const currentUser = user || authService.getUser();
      if (currentUser && roomMessages.length > 0) {
        // Get the most recent message (messages are sorted by createdAt)
        const latestMessage = roomMessages[roomMessages.length - 1];
        
        console.log('Checking if should mark as read:', {
          latestMessageId: latestMessage.id,
          latestMessageSender: latestMessage.senderId,
          currentUserId: currentUser.id,
          shouldMark: latestMessage.senderId !== currentUser.id
        });
        
        // Only update if it's not our own message
        if (latestMessage.senderId !== currentUser.id) {
          console.log('Marking latest message as read:', latestMessage.id);
          socketService.markAsRead({ messageId: latestMessage.id, roomId });
        }
      }
    } catch (error) {
      console.error('Failed to load room:', error);
      router.push('/inbox');
    } finally {
      setLoading(false);
    }
  };

  const loadMembers = async () => {
    try {
      const roomMembers = await apiService.getRoomMembers(roomId);
      setMembers(roomMembers);
    } catch (error) {
      console.error('Failed to load members:', error);
    }
  };

  const loadAllUsers = async () => {
    try {
      const users = await apiService.getAllUsers();
      // Filter out current members and current user
      const memberIds = new Set(members.map(m => m.userId));
      const availableUsers = users.filter(u => !memberIds.has(u.id) && u.id !== user?.id);
      setAllUsers(availableUsers);
    } catch (error) {
      console.error('Failed to load users:', error);
    }
  };

  const handleInviteUser = async () => {
    if (!selectedUserId) return;
    
    setInviteLoading(true);
    try {
      await apiService.addRoomMember(roomId, selectedUserId);
      await loadMembers();
      setShowInviteModal(false);
      setSelectedUserId('');
    } catch (error) {
      console.error('Failed to invite user:', error);
      alert('Failed to invite user');
    } finally {
      setInviteLoading(false);
    }
  };

  const setupSocket = async () => {
    try {
      setConnectionError(null);
      
      console.log('Setting up socket connection...');
      
      if (!socketService.isConnected()) {
        console.log('Socket not connected, attempting to connect...');
        await socketService.connect();
        console.log('Socket connection established');
      }

      setSocketConnected(true);

      // Remove any existing listeners first to prevent duplicates
      socketService.off('message:new');
      socketService.off('message:edited');
      socketService.off('typing:start');
      socketService.off('typing:stop');
      socketService.off('message:read');

      // Join room
      console.log('Joining room:', roomId);
      await socketService.joinRoom({ roomId });
      console.log('Successfully joined room');

      // Listen for new messages
      socketService.onNewMessage((message) => {
        console.log('Received message:new event:', message);
        if (message.roomId === roomId) {
          const currentUser = user || authService.getUser();
          console.log('Current user ID:', currentUser?.id, 'Message sender ID:', message.senderId);
          
          // Add all messages - they will replace optimistic messages by ID
          addMessage(message);
          
          // Update last read message to this new message if from other users
          if (message.senderId !== currentUser?.id) {
            console.log('Auto-marking message as read:', message.id);
            socketService.markAsRead({ messageId: message.id, roomId });
          }
        }
      });

      // Listen for edited messages
      socketService.onMessageEdited((message) => {
        if (message.roomId === roomId) {
          updateMessage(message);
        }
      });

      // Listen for typing indicators
      socketService.onTypingStart((data) => {
        if (data.roomId === roomId && data.userId !== user?.id) {
          addTypingUser(roomId, data.userId);
        }
      });

      socketService.onTypingStop((data) => {
        if (data.roomId === roomId) {
          removeTypingUser(roomId, data.userId);
        }
      });

      // Listen for read receipts
      socketService.onMessageRead((data) => {
        console.log('Received message:read event:', data);
        if (data.messageId) {
          updateMessageReadCount(data.messageId, data.readCount);
        }
      });
    } catch (error: any) {
      console.error('Failed to setup socket:', error);
      setSocketConnected(false);
      setConnectionError(error.message || 'Failed to connect to chat server');
      
      // Retry connection after 3 seconds
      setTimeout(() => {
        console.log('Retrying socket connection...');
        setupSocket();
      }, 3000);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleTyping = () => {
    if (!isTyping) {
      setIsTyping(true);
      socketService.startTyping({ roomId });
    }

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Set new timeout to stop typing indicator
    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      socketService.stopTyping({ roomId });
    }, 2000);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!messageInput.trim()) return;

    // Get current user
    const currentUser = user || authService.getUser();
    if (!currentUser) {
      alert('User not found. Please login again.');
      router.push('/login');
      return;
    }

    // Check socket connection first
    if (!socketService.isConnected()) {
      // Try to reconnect
      setConnectionError('Connecting...');
      try {
        await socketService.connect();
        setSocketConnected(true);
        setConnectionError(null);
      } catch (error) {
        alert('Not connected to chat server. Please wait for reconnection or refresh the page.');
        return;
      }
    }

    // Save the message content before clearing
    const messageContent = messageInput.trim();
    const messageType = contentType;

    const tempId = `temp-${Date.now()}`;
    const optimisticMessage: Message = {
      id: tempId,
      roomId,
      senderId: currentUser.id,
      content: messageContent,
      contentType: messageType,
      isEdited: false,
      createdAt: new Date().toISOString(),
    };

    // Optimistic UI update
    addMessage(optimisticMessage);
    setMessageInput('');
    setIsTyping(false);
    socketService.stopTyping({ roomId });

    try {
      const message = await socketService.sendMessage({
        roomId,
        content: messageContent,
        contentType: messageType,
      });

      // Remove optimistic message and add real one
      const currentMessages = messages[roomId] || [];
      const withoutOptimistic = currentMessages.filter(m => m.id !== tempId);
      setMessages(roomId, [...withoutOptimistic, message]);
    } catch (error: any) {
      console.error('Failed to send message:', error);
      alert(`Failed to send message: ${error.message || 'Unknown error'}`);
      // Restore message input on error
      setMessageInput(messageContent);
    }
  };

  const handleEditMessage = async (messageId: string) => {
    if (!editContent.trim()) return;

    try {
      const updatedMessage = await socketService.editMessage({
        messageId,
        roomId,
        content: editContent,
        contentType,
      });

      updateMessage(updatedMessage);
      setEditingMessageId(null);
      setEditContent('');
    } catch (error) {
      console.error('Failed to edit message:', error);
    }
  };

  const startEditing = (message: Message) => {
    setEditingMessageId(message.id);
    setEditContent(message.content);
  };

  const cancelEditing = () => {
    setEditingMessageId(null);
    setEditContent('');
  };

  const viewEditHistory = async (messageId: string) => {
    try {
      const history = await apiService.getMessageEditHistory(messageId);
      setEditHistory(history);
      setShowEditHistory(messageId);
    } catch (error) {
      console.error('Failed to load edit history:', error);
    }
  };

  const renderMessage = (message: Message) => {
    switch (message.contentType) {
      case 'markdown':
        return <ReactMarkdown className="prose prose-sm max-w-none">{message.content}</ReactMarkdown>;
      case 'html':
        return <div dangerouslySetInnerHTML={{ __html: message.content }} />;
      default:
        return <p>{message.content}</p>;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
        <div className="text-center">
          <div className="relative">
            <div className="animate-spin rounded-full h-20 w-20 border-4 border-gray-200 mx-auto"></div>
            <div className="animate-spin rounded-full h-20 w-20 border-t-4 border-blue-500 absolute top-0 left-1/2 transform -translate-x-1/2"></div>
          </div>
          <p className="mt-6 text-gray-600 font-medium text-lg">Loading chat room...</p>
        </div>
      </div>
    );
  }

  const roomMessages = messages[roomId] || [];
  const typingUsersList = typingUsers[roomId] || [];

  return (
    <div className="flex flex-col h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Modern Header */}
      <header className="bg-white/80 backdrop-blur-md shadow-sm border-b border-gray-200">
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => router.push('/inbox')}
                className="group flex items-center gap-2 text-gray-600 hover:text-blue-600 transition-colors"
              >
                <svg className="w-5 h-5 transform group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                <span className="font-medium">Back</span>
              </button>
              <div className="w-px h-8 bg-gray-300"></div>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
                  <span className="text-white font-bold text-lg">
                    {currentRoom?.name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div>
                  <h1 className="text-xl font-bold text-gray-900">{currentRoom?.name}</h1>
                  <p className="text-sm text-gray-600 flex items-center gap-1.5">
                    {currentRoom?.type === 'group' ? (
                      <>
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z" />
                        </svg>
                        {members.length} members
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                        </svg>
                        Direct Message
                      </>
                    )}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Connection Status */}
              {connectionError ? (
                <div className="flex items-center gap-2 px-3 py-1.5 bg-yellow-50 border border-yellow-200 rounded-lg text-xs text-yellow-700">
                  <svg className="w-4 h-4 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  <span>Reconnecting...</span>
                </div>
              ) : socketConnected ? (
                <div className="flex items-center gap-2 text-xs text-green-600">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  <span>Connected</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
                  <span>Connecting...</span>
                </div>
              )}

              {/* Members Button */}
              <button
                onClick={() => setShowMembersModal(true)}
                className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
                Members ({members.length})
              </button>

              {/* Invite Button */}
              {currentRoom?.type === 'group' && (
                <button
                  onClick={() => {
                    loadAllUsers();
                    setShowInviteModal(true);
                  }}
                  className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-white bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 rounded-lg transition-all shadow-sm"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                  </svg>
                  Invite
                </button>
              )}
              
              <div className="relative">
                <select
                  value={contentType}
                  onChange={(e) => setContentType(e.target.value as any)}
                  className="appearance-none px-4 py-2 pr-8 border border-gray-300 rounded-xl bg-white text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all cursor-pointer"
                >
                  <option value="text">📝 Text</option>
                  <option value="markdown">✨ Markdown</option>
                  <option value="html">🔧 HTML</option>
                </select>
                <svg className="absolute right-2 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Messages Container */}
      <div
        ref={messageContainerRef}
        className="flex-1 overflow-y-auto px-6 py-6 space-y-4"
        style={{ scrollbarWidth: 'thin', scrollbarColor: '#cbd5e0 transparent' }}
      >
        {roomMessages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="w-20 h-20 mx-auto mb-4 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center">
                <svg className="w-10 h-10 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No messages yet</h3>
              <p className="text-gray-600">Start the conversation by sending a message below</p>
            </div>
          </div>
        ) : (
          <>
            {roomMessages.map((message) => {
              const isOwn = message.senderId === user?.id;
              const isEditing = editingMessageId === message.id;
              
              // Find sender username from members
              const sender = members.find(m => m.userId === message.senderId);
              const senderName = sender?.user?.username || sender?.user?.displayName || 'Unknown';

              return (
                <div
                  key={message.id}
                  className={`flex ${isOwn ? 'justify-end' : 'justify-start'} animate-fadeIn`}
                >
                  <div className={`max-w-2xl ${isOwn ? 'items-end' : 'items-start'} flex flex-col group`}>
                    {/* Display sender name for received messages */}
                    {!isOwn && (
                      <span className="text-xs font-semibold text-gray-600 mb-1 ml-4">
                        {senderName}
                      </span>
                    )}
                    {isEditing ? (
                      <div className="bg-white p-5 rounded-2xl shadow-lg w-full border-2 border-blue-300 animate-scaleIn">
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Edit Message</label>
                        <textarea
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent min-h-[100px] resize-none"
                          autoFocus
                        />
                        <div className="flex gap-2 mt-3">
                          <button
                            onClick={() => handleEditMessage(message.id)}
                            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-xl font-medium shadow-md hover:shadow-lg transition-all"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                            Save
                          </button>
                          <button
                            onClick={cancelEditing}
                            className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-all"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="relative">
                          <div
                            className={`message-bubble ${
                              isOwn ? 'message-bubble-sent' : 'message-bubble-received'
                            } ${message.id.startsWith('temp-') ? 'opacity-70' : ''}`}
                          >
                            <div className="break-words">
                              {renderMessage(message)}
                            </div>
                            {message.isEdited && (
                              <div className="flex items-center gap-1 mt-1.5 text-xs opacity-75">
                                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                                <span>edited</span>
                              </div>
                            )}
                          </div>
                          {message.id.startsWith('temp-') && (
                            <div className="absolute -right-8 top-1/2 transform -translate-y-1/2">
                              <div className="animate-spin w-4 h-4 border-2 border-gray-300 border-t-blue-500 rounded-full"></div>
                            </div>
                          )}
                        </div>
                        <div className={`flex items-center gap-2 mt-1.5 text-xs text-gray-500 ${isOwn ? 'opacity-0 group-hover:opacity-100' : ''} transition-opacity`}>
                          <span className="font-medium">{format(new Date(message.createdAt), 'HH:mm')}</span>
                          {isOwn && !message.id.startsWith('temp-') && (
                            <>
                              {/* Read Receipt Indicator */}
                              {message.readCount !== undefined && message.readCount > 0 ? (
                                <span className="flex items-center gap-0.5" title={`Read by ${message.readCount} ${message.readCount === 1 ? 'person' : 'people'}`}>
                                  <svg className="w-3.5 h-3.5 text-blue-500" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                  </svg>
                                  <svg className="w-3.5 h-3.5 text-blue-500 -ml-1.5" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                  </svg>
                                </span>
                              ) : (
                                <span className="flex items-center" title="Delivered">
                                  <svg className="w-3.5 h-3.5 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                  </svg>
                                </span>
                              )}
                              <span>•</span>
                            </>
                          )}
                          {isOwn && !message.id.startsWith('temp-') && (
                            <>
                              <span>•</span>
                              <button
                                onClick={() => startEditing(message)}
                                className="hover:text-blue-600 font-medium transition-colors"
                              >
                                ✏️ Edit
                              </button>
                              {message.isEdited && (
                                <>
                                  <span>•</span>
                                  <button
                                    onClick={() => viewEditHistory(message.id)}
                                    className="hover:text-blue-600 font-medium transition-colors"
                                  >
                                    📜 History
                                  </button>
                                </>
                              )}
                            </>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })}

            {typingUsersList.length > 0 && (
              <div className="flex justify-start animate-fadeIn">
                <div className="bg-white px-5 py-3 rounded-2xl shadow-sm border border-gray-200 flex items-center gap-2">
                  <div className="flex gap-1">
                    <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce"></span>
                    <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></span>
                    <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></span>
                  </div>
                  <span className="text-sm text-gray-600 italic">
                    {typingUsersList.length} {typingUsersList.length === 1 ? 'person is' : 'people are'} typing
                  </span>
                </div>
              </div>
            )}
          </>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Modern Input Area */}
      <div className="bg-white/80 backdrop-blur-md border-t border-gray-200 px-6 py-5">
        <form onSubmit={handleSendMessage} className="flex gap-3">
          <div className="flex-1 relative">
            <textarea
              value={messageInput}
              onChange={(e) => {
                setMessageInput(e.target.value);
                handleTyping();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage(e);
                }
              }}
              placeholder="Type your message... (Shift+Enter for new line)"
              className="w-full px-5 py-3.5 pr-12 border border-gray-300 rounded-2xl focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none transition-all shadow-sm"
              rows={1}
              style={{ minHeight: '52px', maxHeight: '150px' }}
            />
            <div className="absolute right-4 bottom-4 text-gray-400">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
          <button
            type="submit"
            disabled={!messageInput.trim()}
            className="px-8 py-3 bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-2xl font-semibold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none flex items-center gap-2"
          >
            <span>Send</span>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </button>
        </form>
        <p className="text-xs text-gray-500 mt-2 text-center">
          Press <kbd className="px-2 py-0.5 bg-gray-200 rounded text-gray-700">Enter</kbd> to send • <kbd className="px-2 py-0.5 bg-gray-200 rounded text-gray-700">Shift+Enter</kbd> for new line
        </p>
      </div>

      {/* Edit History Modal */}
      {showEditHistory && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white rounded-3xl p-8 w-full max-w-3xl max-h-[85vh] overflow-y-auto shadow-2xl transform animate-scaleIn">
            <div className="flex items-center gap-3 mb-6 pb-4 border-b">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <h3 className="text-2xl font-bold text-gray-900">Edit History</h3>
                <p className="text-sm text-gray-600">View all versions of this message</p>
              </div>
            </div>
            <div className="space-y-5">
              {editHistory.map((edit, index) => (
                <div key={index} className="relative pl-8 pb-5 border-l-2 border-blue-200 last:border-l-0 last:pb-0">
                  <div className="absolute left-0 top-0 transform -translate-x-1/2 w-6 h-6 bg-blue-500 rounded-full border-4 border-white shadow-sm"></div>
                  <div className="bg-gradient-to-br from-gray-50 to-gray-100 p-5 rounded-2xl">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
                        Version {edit.version}
                      </span>
                      <span className="text-sm text-gray-600">
                        {format(new Date(edit.editedAt), 'PPpp')}
                      </span>
                    </div>
                    <div className="prose prose-sm max-w-none">
                      {renderMessage({ ...edit, content: edit.content, id: `history-${index}`, senderId: '', roomId: '', isEdited: false, createdAt: '' })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <button
              onClick={() => setShowEditHistory(null)}
              className="w-full mt-6 py-3 bg-gray-100 text-gray-700 rounded-2xl font-semibold hover:bg-gray-200 transition-all"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Members Modal */}
      {showMembersModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 animate-slideUp">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold text-gray-900">Room Members</h2>
              <button
                onClick={() => setShowMembersModal(false)}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <svg className="w-6 h-6 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {members.length === 0 ? (
                <p className="text-center text-gray-500 py-8">No members yet</p>
              ) : (
                members.map((member) => (
                  <div key={member.userId} className="flex items-center justify-between p-3 hover:bg-gray-50 rounded-lg transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gradient-to-br from-blue-400 to-purple-500 rounded-full flex items-center justify-center">
                        <span className="text-white font-semibold">
                          {member.user?.username?.[0]?.toUpperCase() || '?'}
                        </span>
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900">
                          {member.user?.username || member.userId}
                          {member.userId === user?.id && (
                            <span className="ml-2 text-xs text-gray-500">(You)</span>
                          )}
                        </p>
                        <p className="text-xs text-gray-500 capitalize">{member.role}</p>
                      </div>
                    </div>
                    {member.role === 'owner' && (
                      <span className="px-2 py-1 bg-yellow-100 text-yellow-800 text-xs font-semibold rounded">
                        Owner
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>

            <button
              onClick={() => setShowMembersModal(false)}
              className="w-full mt-4 px-4 py-3 bg-gray-100 text-gray-700 font-medium rounded-lg hover:bg-gray-200 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Invite User Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 animate-slideUp">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold text-gray-900">Invite User</h2>
              <button
                onClick={() => setShowInviteModal(false)}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <svg className="w-6 h-6 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label htmlFor="userSelect" className="block text-sm font-medium text-gray-700 mb-2">
                  Select User
                </label>
                <select
                  id="userSelect"
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="">Choose a user...</option>
                  {allUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.username} ({u.email})
                    </option>
                  ))}
                </select>
              </div>

              {allUsers.length === 0 && (
                <p className="text-sm text-gray-500 text-center py-4">
                  All users are already members of this room
                </p>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="flex-1 px-4 py-3 bg-gray-100 text-gray-700 font-medium rounded-lg hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleInviteUser}
                  disabled={!selectedUserId || inviteLoading}
                  className="flex-1 px-4 py-3 bg-gradient-to-r from-blue-500 to-purple-600 text-white font-medium rounded-lg hover:from-blue-600 hover:to-purple-700 transition-all shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {inviteLoading ? 'Inviting...' : 'Invite'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
