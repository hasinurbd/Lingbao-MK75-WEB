import React, { useEffect } from 'react';
import { Bell, CheckCheck, Trash2, X } from 'lucide-react';
import { NotificationEntry } from '../../types/mk75';

interface NotificationDrawerProps {
  open: boolean;
  notifications: NotificationEntry[];
  onMarkAllRead: () => void;
  onClearAll: () => void;
  onClose: () => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  open,
  notifications,
  onMarkAllRead,
  onClearAll,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Notification History"
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-sm h-full bg-[var(--bg-panel)] border-l border-[var(--border-strong)] shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-panel-alt)]">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[var(--accent-primary)]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Activity & Alerts</h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onMarkAllRead}
              title="Mark all read"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <CheckCheck className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClearAll}
              title="Clear all notifications"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-subtle)]">
          {notifications.length === 0 ? (
            <div className="py-12 px-6 text-center text-xs text-[var(--text-muted)]">
              No device events or recovery alerts recorded in this session.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`px-4 py-3 space-y-1 ${n.read ? 'opacity-75' : 'bg-[var(--accent-primary)]/5'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      n.tone === 'error'
                        ? 'text-rose-600 dark:text-rose-400'
                        : n.tone === 'warn'
                          ? 'text-[var(--accent-amber)]'
                          : n.tone === 'success'
                            ? 'text-[var(--accent-emerald)]'
                            : 'text-[var(--accent-primary)]'
                    }`}
                  >
                    {n.title}
                  </span>
                  <span className="text-[10px] font-mono text-[var(--text-muted)] tabular-nums">
                    {n.timestamp}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{n.detail}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
