/**
 * @file src/components/NotificationBell.tsx
 * @description Real-time Notification Bell & Dropdown Tray for Doctors, Patients, and Staff.
 * Listens for cancellation events and updates unread counts dynamically.
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Bell, 
  XCircle, 
  Calendar, 
  Check, 
  Clock, 
  Info, 
  Trash2, 
  X,
  AlertTriangle,
  User,
  Stethoscope,
  Mail,
  ShieldCheck
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AppNotification, CancellationEmailReceipt } from '../types';
import { 
  getNotifications, 
  getUnreadCount, 
  markAsRead, 
  markAllAsRead, 
  clearNotification, 
  clearAllNotifications 
} from '../services/notificationService';
import { getCancellationEmailsByAppointmentId } from '../services/emailService';
import { EmailPreviewModal } from './EmailPreviewModal';

export const NotificationBell: React.FC = () => {
  const { profile } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [activeFilter, setActiveFilter] = useState<'all' | 'cancellations'>('all');
  const [previewEmailAppointmentId, setPreviewEmailAppointmentId] = useState<string | null>(null);
  const [selectedReceipts, setSelectedReceipts] = useState<{
    patientReceipt: CancellationEmailReceipt | null;
    doctorReceipt: CancellationEmailReceipt | null;
  }>({ patientReceipt: null, doctorReceipt: null });
  const dropdownRef = useRef<HTMLDivElement>(null);

  const handleOpenEmailPreview = (appointmentId: string) => {
    const receipts = getCancellationEmailsByAppointmentId(appointmentId);
    const pat = receipts.find((r) => r.recipient_role === 'patient') || null;
    const doc = receipts.find((r) => r.recipient_role === 'doctor') || null;
    setSelectedReceipts({ patientReceipt: pat, doctorReceipt: doc });
    setPreviewEmailAppointmentId(appointmentId);
  };

  // Load user-specific notifications
  const refreshNotifications = async () => {
    if (!profile) return;
    try {
      const [list, count] = await Promise.all([
        getNotifications(profile.id, profile.role, profile.email),
        getUnreadCount(profile.id, profile.role, profile.email),
      ]);
      setNotifications(list);
      setUnreadCount(count);
    } catch (e) {
      console.error('Error refreshing notifications:', e);
    }
  };

  useEffect(() => {
    refreshNotifications();

    const handleUpdate = () => {
      refreshNotifications();
    };

    window.addEventListener('clinicbook_notifications_updated', handleUpdate);
    window.addEventListener('focus', handleUpdate);
    const intervalId = window.setInterval(handleUpdate, 15000);

    return () => {
      window.removeEventListener('clinicbook_notifications_updated', handleUpdate);
      window.removeEventListener('focus', handleUpdate);
      window.clearInterval(intervalId);
    };
  }, [profile?.id, profile?.role, profile?.email]);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleMarkAllRead = async () => {
    if (!profile) return;
    await markAllAsRead(profile.id, profile.role, profile.email);
    await refreshNotifications();
  };

  const handleItemClick = async (notif: AppNotification) => {
    if (!notif.read) {
      await markAsRead(notif.id);
      await refreshNotifications();
    }
  };

  const handleClear = async (e: React.MouseEvent, notifId: string) => {
    e.stopPropagation();
    await clearNotification(notifId);
    await refreshNotifications();
  };

  const handleClearAll = async () => {
    if (!profile) return;
    await clearAllNotifications(profile.id, profile.role, profile.email);
    await refreshNotifications();
  };

  // Helper for human-readable time
  const formatTimeAgo = (isoString: string): string => {
    try {
      const diffMs = Date.now() - new Date(isoString).getTime();
      const mins = Math.floor(diffMs / (1000 * 60));
      if (mins < 1) return 'Just now';
      if (mins < 60) return `${mins}m ago`;
      const hours = Math.floor(mins / 60);
      if (hours < 24) return `${hours}h ago`;
      const days = Math.floor(hours / 24);
      return `${days}d ago`;
    } catch {
      return '';
    }
  };

  // Filter list
  const filteredNotifications = notifications.filter((n) => {
    if (activeFilter === 'cancellations') {
      return n.type === 'cancellation';
    }
    return true;
  });

  const cancellationCount = notifications.filter((n) => n.type === 'cancellation').length;

  return (
    <div className="relative" ref={dropdownRef}>
      {/* 1. BELL BUTTON WITH PULSING UNREAD BADGE */}
      <button
        type="button"
        id="btn-notification-bell"
        onClick={() => {
          const next = !isOpen;
          setIsOpen(next);
          if (next) refreshNotifications();
        }}
        className="relative p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors border border-slate-200"
        title="Notifications & Alerts"
        aria-label="Notifications"
      >
        <Bell className="w-4 h-4" />

        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white shadow-xs animate-in zoom-in-50">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* 2. NOTIFICATIONS POPOVER TRAY */}
      {isOpen && (
        <div 
          id="notification-dropdown-panel"
          className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 overflow-hidden animate-in fade-in zoom-in-95"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-slate-50/90 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-slate-900">Notifications & Alerts</span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700">
                  {unreadCount} new
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-xs text-blue-600 hover:text-blue-800 font-semibold px-2 py-1 rounded hover:bg-blue-50 transition-colors"
                >
                  Mark all read
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="px-4 py-2 border-b border-slate-100 flex items-center gap-1.5 bg-white">
            <button
              type="button"
              onClick={() => setActiveFilter('all')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                activeFilter === 'all'
                  ? 'bg-blue-50 text-blue-700 font-bold'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('cancellations')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${
                activeFilter === 'cancellations'
                  ? 'bg-rose-50 text-rose-700 font-bold'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              <XCircle className="w-3 h-3 text-rose-500" />
              <span>Cancellations ({cancellationCount})</span>
            </button>
          </div>

          {/* List of Notifications */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100">
            {filteredNotifications.length === 0 ? (
              <div className="py-10 px-4 text-center">
                <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2">
                  <Bell className="w-5 h-5" />
                </div>
                <p className="text-xs font-semibold text-slate-700">No notifications here</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {activeFilter === 'cancellations'
                    ? 'No appointment cancellations reported.'
                    : 'Alerts regarding booking changes and cancellations will appear here.'}
                </p>
              </div>
            ) : (
              filteredNotifications.map((notif) => {
                const isCancellation = notif.type === 'cancellation';

                return (
                  <div
                    key={notif.id}
                    onClick={() => handleItemClick(notif)}
                    className={`p-3.5 sm:p-4 text-left cursor-pointer transition-colors relative flex items-start gap-3 hover:bg-slate-50/80 ${
                      !notif.read ? 'bg-blue-50/30' : ''
                    }`}
                  >
                    {/* Icon based on notification type */}
                    <div className="shrink-0 mt-0.5">
                      {isCancellation ? (
                        <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-200">
                          <XCircle className="w-4 h-4" />
                        </div>
                      ) : notif.type === 'booking' ? (
                        <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-200">
                          <Calendar className="w-4 h-4" />
                        </div>
                      ) : (
                        <div className="w-8 h-8 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center border border-teal-200">
                          <Info className="w-4 h-4" />
                        </div>
                      )}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0 pr-4">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <h4 className={`text-xs font-bold truncate ${isCancellation ? 'text-rose-900' : 'text-slate-900'}`}>
                          {notif.title}
                        </h4>
                        <span className="text-[10px] text-slate-400 shrink-0 font-medium">
                          {formatTimeAgo(notif.created_at)}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed break-words">
                        {notif.message}
                      </p>

                      {notif.cancellation_reason && (
                        <div className="mt-1.5 px-2.5 py-1 rounded-lg bg-rose-50/90 border border-rose-100 text-[11px] text-rose-800 italic">
                          Reason: "{notif.cancellation_reason}"
                        </div>
                      )}

                      {/* Pill indicating who cancelled */}
                      {notif.cancelled_by_role && (
                        <div className="mt-2 flex items-center gap-1.5 text-[10px] text-slate-500">
                          <span className="font-semibold text-slate-700">Action taken by:</span>
                          <span className={`px-1.5 py-0.2 rounded font-bold uppercase ${
                            notif.cancelled_by_role === 'doctor'
                              ? 'bg-teal-100 text-teal-800'
                              : notif.cancelled_by_role === 'patient'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-indigo-100 text-indigo-800'
                          }`}>
                            {notif.cancelled_by_name || notif.cancelled_by_role}
                          </span>
                        </div>
                      )}

                      {/* Direct trigger to inspect dispatched cancellation emails */}
                      {isCancellation && notif.appointment_id && (
                        <div className="mt-2.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenEmailPreview(notif.appointment_id!);
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-semibold transition-colors"
                          >
                            <Mail className="w-3 h-3 text-blue-600" />
                            <span>View Dispatched Notification Email</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Unread indicator & individual clear */}
                    <div className="flex flex-col items-center gap-2 shrink-0">
                      {!notif.read && (
                        <span className="w-2 h-2 rounded-full bg-blue-600" title="Unread" />
                      )}
                      <button
                        type="button"
                        onClick={(e) => handleClear(e, notif.id)}
                        className="text-slate-300 hover:text-rose-600 p-0.5 rounded transition-colors"
                        title="Dismiss notification"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          {notifications.length > 0 && (
            <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
              <span className="text-slate-400 text-[11px]">
                Showing {filteredNotifications.length} notification{filteredNotifications.length === 1 ? '' : 's'}
              </span>
              <button
                type="button"
                onClick={handleClearAll}
                className="text-slate-500 hover:text-rose-600 font-semibold text-[11px] transition-colors"
              >
                Clear all
              </button>
            </div>
          )}
        </div>
      )}

      {/* Dispatched Email Inspection Modal */}
      <EmailPreviewModal
        isOpen={!!previewEmailAppointmentId}
        onClose={() => setPreviewEmailAppointmentId(null)}
        patientReceipt={selectedReceipts.patientReceipt}
        doctorReceipt={selectedReceipts.doctorReceipt}
      />
    </div>
  );
};
