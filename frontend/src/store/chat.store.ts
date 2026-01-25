import { create } from 'zustand';
import { Message, Room } from '@/services/api.service';
import { User } from '@/services/auth.service';

interface ChatState {
  user: User | null;
  rooms: Room[];
  currentRoom: Room | null;
  messages: { [roomId: string]: Message[] };
  onlineCount: number;
  typingUsers: { [roomId: string]: string[] };
  pendingMessages: { [tempId: string]: Message };

  // Actions
  setUser: (user: User | null) => void;
  setRooms: (rooms: Room[]) => void;
  setCurrentRoom: (room: Room | null) => void;
  addMessage: (message: Message) => void;
  updateMessage: (message: Message) => void;
  setMessages: (roomId: string, messages: Message[]) => void;
  setOnlineCount: (count: number) => void;
  addTypingUser: (roomId: string, userId: string) => void;
  removeTypingUser: (roomId: string, userId: string) => void;
  addPendingMessage: (tempId: string, message: Message) => void;
  removePendingMessage: (tempId: string) => void;
  updateMessageReadCount: (messageId: string, count: number) => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
  user: null,
  rooms: [],
  currentRoom: null,
  messages: {},
  onlineCount: 0,
  typingUsers: {},
  pendingMessages: {},

  setUser: (user) => set({ user }),

  setRooms: (rooms) => set({ rooms }),

  setCurrentRoom: (room) => set({ currentRoom: room }),

  addMessage: (message) => set((state) => {
    const roomMessages = state.messages[message.roomId] || [];
    
    // Check if message already exists
    if (roomMessages.some(m => m.id === message.id)) {
      return state;
    }

    return {
      messages: {
        ...state.messages,
        [message.roomId]: [...roomMessages, message].sort(
          (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        ),
      },
    };
  }),

  updateMessage: (message) => set((state) => {
    const roomMessages = state.messages[message.roomId] || [];
    const updatedMessages = roomMessages.map(m =>
      m.id === message.id ? message : m
    );

    return {
      messages: {
        ...state.messages,
        [message.roomId]: updatedMessages,
      },
    };
  }),

  setMessages: (roomId, messages) => set((state) => ({
    messages: {
      ...state.messages,
      [roomId]: messages.sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      ),
    },
  })),

  setOnlineCount: (count) => set({ onlineCount: count }),

  addTypingUser: (roomId, userId) => set((state) => {
    const currentTyping = state.typingUsers[roomId] || [];
    if (currentTyping.includes(userId)) return state;

    return {
      typingUsers: {
        ...state.typingUsers,
        [roomId]: [...currentTyping, userId],
      },
    };
  }),

  removeTypingUser: (roomId, userId) => set((state) => ({
    typingUsers: {
      ...state.typingUsers,
      [roomId]: (state.typingUsers[roomId] || []).filter(id => id !== userId),
    },
  })),

  addPendingMessage: (tempId, message) => set((state) => ({
    pendingMessages: {
      ...state.pendingMessages,
      [tempId]: message,
    },
  })),

  removePendingMessage: (tempId) => set((state) => {
    const { [tempId]: removed, ...rest } = state.pendingMessages;
    return { pendingMessages: rest };
  }),

  updateMessageReadCount: (messageId, count) => set((state) => {
    console.log('Updating read count for message:', messageId, 'to:', count);
    const newMessages = { ...state.messages };
    
    for (const roomId in newMessages) {
      newMessages[roomId] = newMessages[roomId].map(msg =>
        msg.id === messageId ? { ...msg, readCount: count } : msg
      );
    }

    console.log('Updated messages:', newMessages);
    return { messages: newMessages };
  }),
}));
