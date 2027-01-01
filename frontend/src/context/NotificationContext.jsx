import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { notificationService } from '../api/services';
import { useAuth } from './AuthContext';

const NotificationContext = createContext();

export const NotificationProvider = ({ children }) => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchNotifications = useCallback(async () => {
    try {
      const data = await notificationService.getAll();
      setNotifications(data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?._id || user?.id) {
      fetchNotifications().catch((error) => {
        console.error('Failed to fetch notifications:', error);
      });
    }
  }, [user?._id, user?.id, fetchNotifications]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markAllAsRead = async () => {
    await notificationService.markAllAsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const addNotification = (notif) => {
    const newNotif = {
      _id: 'n_' + Date.now(),
      type: notif.type || 'GENERAL',
      title: notif.title,
      message: notif.message,
      createdAt: new Date().toISOString(),
      isRead: false,
    };
    setNotifications((prev) => [newNotif, ...prev]);
  };

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        loading,
        markAllAsRead,
        addNotification,
        refreshNotifications: fetchNotifications,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};
