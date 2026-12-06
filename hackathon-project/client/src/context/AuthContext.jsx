import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import api, { API_URL } from '../api';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem('token'));
  const [socket, setSocket] = useState(null);
  const [unread, setUnread] = useState(0);
  const [toast, setToast] = useState(null);

  const refreshUser = useCallback(async () => {
    const { data } = await api.get('/auth/me');
    setUser(data.user);
    return data.user;
  }, []);

  const refreshUnread = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications');
      setUnread(data.unreadCount);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (!localStorage.getItem('token')) return;
    refreshUser()
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setLoading(false));
  }, [refreshUser]);

  // One authenticated socket per logged-in user
  useEffect(() => {
    if (!user) return;
    refreshUnread();
    const s = io(API_URL, { auth: { token: localStorage.getItem('token') } });
    s.on('notification:new', (n) => {
      setUnread((u) => u + 1);
      setToast(n);
      setTimeout(() => setToast(null), 6000);
      if (n.type === 'payment' || n.type === 'booking-status') refreshUser().catch(() => {});
    });
    setSocket(s);
    return () => {
      s.disconnect();
      setSocket(null);
    };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const login = (data) => {
    localStorage.setItem('token', data.token);
    setUser(data.user);
  };
  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
    setUnread(0);
  };

  return <Ctx.Provider value={{ user, loading, login, logout, refreshUser, socket, unread, setUnread, refreshUnread, toast, setToast }}>{children}</Ctx.Provider>;
}

// Subscribe a component to a live socket event
export function useSocketEvent(event, handler) {
  const { socket } = useAuth();
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!socket) return;
    const fn = (...a) => ref.current(...a);
    socket.on(event, fn);
    return () => socket.off(event, fn);
  }, [socket, event]);
}
