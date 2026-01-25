'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { authService } from '@/services/auth.service';
import { apiService, Room } from '@/services/api.service';
import { socketService } from '@/services/socket.service';
import { useChatStore } from '@/store/chat.store';
import { formatDistanceToNow } from 'date-fns';

export default function InboxPage() {
  const router = useRouter();
  const { user, setUser, rooms, setRooms, onlineCount, setOnlineCount } = useChatStore();
  const [loading, setLoading] = useState(true);
  const [showCreateRoom, setShowCreateRoom] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomType, setNewRoomType] = useState<'individual' | 'group'>('group');

  useEffect(() => {
    const currentUser = authService.getUser();
    if (!currentUser) {
      router.push('/login');
      return;
    }

    setUser(currentUser);
    loadRooms();
    connectSocket();

    // Cleanup function to remove event listeners
    return () => {
      socketService.off('inbox:update');
      socketService.off('room:invited');
      socketService.off('onlineCount:update');
    };
  }, []);

  const loadRooms = async () => {
    try {
      const userRooms = await apiService.getRooms();
      // Sort rooms by most recent first
      const sortedRooms = userRooms.sort((a, b) => 
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
      setRooms(sortedRooms);
    } catch (error) {
      console.error('Failed to load rooms:', error);
    } finally {
      setLoading(false);
    }
  };

  const connectSocket = async () => {
    try {
      await socketService.connect();
      
      // Remove any existing listeners first to prevent duplicates
      socketService.off('onlineCount:update');
      socketService.off('inbox:update');
      socketService.off('room:invited');

      // Listen for online count updates
      socketService.onOnlineCountUpdate((data) => {
        setOnlineCount(data.count);
      });

      // Listen for inbox updates (new messages)
      socketService.onInboxUpdate((data: any) => {
        const currentRooms = useChatStore.getState().rooms;
        const updatedRooms = currentRooms.map((room) => 
          room.id === data.roomId 
            ? { 
                ...room, 
                latestMessage: data.latestMessage.content,
                latestMessageSender: data.latestMessage.senderName,
                latestMessageTime: data.latestMessage.createdAt,
                updatedAt: data.latestMessage.createdAt,
              } 
            : room
        );
        // Sort by most recent first
        const sortedRooms = updatedRooms.sort((a, b) => 
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
        setRooms(sortedRooms);
      });

      // Listen for room invitations
      socketService.onRoomInvited((data: any) => {
        const currentRooms = useChatStore.getState().rooms;
        // Check if room already exists to prevent duplicates
        const roomExists = currentRooms.some(room => room.id === data.room.id);
        if (!roomExists) {
          const newRooms = [data.room, ...currentRooms];
          // Sort by most recent first
          const sortedRooms = newRooms.sort((a, b) => 
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
          );
          setRooms(sortedRooms);
        }
      });

      // Get initial online count
      const onlineData = await apiService.getOnlineUsers();
      setOnlineCount(onlineData.count);
    } catch (error) {
      console.error('Socket connection failed:', error);
    }
  };

  const handleLogout = () => {
    socketService.disconnect();
    authService.logout();
    router.push('/login');
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const newRoom = await apiService.createRoom({
        name: newRoomName,
        type: newRoomType,
      });

      const updatedRooms = [newRoom, ...rooms];
      // Sort by most recent first
      const sortedRooms = updatedRooms.sort((a, b) => 
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
      setRooms(sortedRooms);
      setNewRoomName('');
      setNewRoomType('group');
      setShowCreateRoom(false);
    } catch (error) {
      console.error('Failed to create room:', error);
    }
  };

  const handleRoomClick = (room: Room) => {
    router.push(`/chat/${room.id}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
        <div className="text-center">
          <div className="relative">
            <div className="animate-spin rounded-full h-20 w-20 border-4 border-gray-200 mx-auto"></div>
            <div className="animate-spin rounded-full h-20 w-20 border-t-4 border-blue-500 absolute top-0 left-1/2 transform -translate-x-1/2"></div>
          </div>
          <p className="mt-6 text-gray-600 font-medium text-lg">Loading your conversations...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Modern Header */}
      <header className="bg-white/80 backdrop-blur-md shadow-sm border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-5">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 bg-clip-text text-transparent">Messages</h1>
                <div className="flex items-center gap-2 mt-0.5">
                  <div className={`w-2 h-2 rounded-full ${onlineCount > 0 ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`}></div>
                  <p className="text-sm text-gray-600 font-medium">
                    {onlineCount} {onlineCount === 1 ? 'user' : 'users'} online
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="hidden sm:flex items-center gap-3 bg-gray-100 rounded-xl px-4 py-2.5">
                <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center text-white font-semibold text-sm">
                  {user?.displayName?.charAt(0).toUpperCase()}
                </div>
                <span className="text-gray-900 font-medium">{user?.displayName}</span>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 px-4 py-2.5 bg-red-50 text-red-600 rounded-xl hover:bg-red-100 transition-all duration-200 font-medium"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Action Bar */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Your Conversations</h2>
            <p className="text-gray-600 mt-1">
              {rooms.length} {rooms.length === 1 ? 'conversation' : 'conversations'}
            </p>
          </div>
          <button
            onClick={() => setShowCreateRoom(true)}
            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            <span>New Chat</span>
          </button>
        </div>

        {/* Create Room Modal */}
        {showCreateRoom && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fadeIn">
            <div className="bg-white rounded-2xl p-8 w-full max-w-md shadow-2xl transform animate-scaleIn">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </div>
                <h3 className="text-2xl font-bold text-gray-900">Create New Chat</h3>
              </div>
              <form onSubmit={handleCreateRoom} className="space-y-5">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Room Type
                  </label>
                  <div className="flex gap-3 mb-4">
                    <button
                      type="button"
                      onClick={() => setNewRoomType('group')}
                      className={`flex-1 px-4 py-3 rounded-lg border-2 transition-all ${newRoomType === 'group' ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 hover:border-gray-300'}`}
                    >
                      <div className="flex flex-col items-center gap-1">
                        <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z" />
                        </svg>
                        <span className="text-sm font-medium">Group</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewRoomType('individual')}
                      className={`flex-1 px-4 py-3 rounded-lg border-2 transition-all ${newRoomType === 'individual' ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 hover:border-gray-300'}`}
                    >
                      <div className="flex flex-col items-center gap-1">
                        <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                        </svg>
                        <span className="text-sm font-medium">Direct</span>
                      </div>
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Room Name
                  </label>
                  <input
                    type="text"
                    value={newRoomName}
                    onChange={(e) => setNewRoomName(e.target.value)}
                    placeholder="e.g., Team Project, Friday Hangout"
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 outline-none"
                    required
                    autoFocus
                  />
                </div>
                <div className="flex gap-3 pt-2">
                  <button 
                    type="submit" 
                    className="flex-1 bg-gradient-to-r from-blue-500 to-purple-600 text-white py-3 rounded-xl font-semibold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200"
                  >
                    Create Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateRoom(false);
                      setNewRoomName('');
                    }}
                    className="flex-1 bg-gray-100 text-gray-700 py-3 rounded-xl font-semibold hover:bg-gray-200 transition-all duration-200"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Rooms Grid/List */}
        {rooms.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm p-16 text-center">
            <div className="w-24 h-24 mx-auto mb-6 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center">
              <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">No conversations yet</h3>
            <p className="text-gray-600 mb-6">Start a new chat to connect with your team!</p>
            <button
              onClick={() => setShowCreateRoom(true)}
              className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Create Your First Chat
            </button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {rooms.map((room) => (
              <div
                key={room.id}
                onClick={() => handleRoomClick(room)}
                className="group bg-white rounded-2xl p-6 shadow-sm hover:shadow-xl cursor-pointer transition-all duration-300 transform hover:scale-105 border-2 border-transparent hover:border-blue-200"
              >
                <div className="flex items-start gap-4">
                  <div className="relative">
                    <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg group-hover:shadow-2xl transition-shadow duration-300">
                      <span className="text-white font-bold text-xl">
                        {room.name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    {room.type === 'group' && (
                      <div className="absolute -top-1 -right-1 w-5 h-5 bg-green-500 rounded-full border-2 border-white flex items-center justify-center">
                        <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M9 6a3 3 0 11-6 0 3 3 0 016 0zM17 6a3 3 0 11-6 0 3 3 0 016 0zM12.93 17c.046-.327.07-.66.07-1a6.97 6.97 0 00-1.5-4.33A5 5 0 0119 16v1h-6.07zM6 11a5 5 0 015 5v1H1v-1a5 5 0 015-5z" />
                        </svg>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-gray-900 text-lg truncate group-hover:text-blue-600 transition-colors">
                      {room.name}
                    </h3>
                    {room.latestMessage && (
                      <div className="mt-1">
                        <p className="text-sm text-gray-600 truncate">
                          <span className="font-medium">{room.latestMessageSender}:</span> {room.latestMessage}
                        </p>
                        <p className="text-xs text-gray-400 mt-0.5">
                          {room.latestMessageTime && formatDistanceToNow(new Date(room.latestMessageTime), { addSuffix: true })}
                        </p>
                      </div>
                    )}
                    <div className="flex items-center gap-2 mt-2">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                        room.type === 'group' 
                          ? 'bg-purple-100 text-purple-800' 
                          : 'bg-blue-100 text-blue-800'
                      }`}>
                        {room.type === 'group' ? '👥 Group' : '💬 Direct'}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-2">
                      Updated {formatDistanceToNow(new Date(room.updatedAt), { addSuffix: true })}
                    </p>
                  </div>
                  <svg className="w-6 h-6 text-gray-400 group-hover:text-blue-500 transition-colors transform group-hover:translate-x-1 duration-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
