import React, { useState } from 'react';
import { Bell, BellRing, Check, X } from 'lucide-react';
import { ReminderSettings } from '../types';

interface RemindersModalProps {
  reminders: ReminderSettings;
  onUpdateReminders: (next: ReminderSettings) => void;
  onPreviewBanner: (type: 'weekly' | 'monthly') => void;
  onClose: () => void;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const HOURS = [
  { value: 9, label: '9:00 AM' },
  { value: 12, label: '12:00 PM' },
  { value: 16, label: '4:00 PM' },
  { value: 18, label: '6:00 PM' },
  { value: 20, label: '8:00 PM' },
  { value: 21, label: '9:00 PM' },
];

export const RemindersModal: React.FC<RemindersModalProps> = ({
  reminders,
  onUpdateReminders,
  onPreviewBanner,
  onClose,
}) => {
  const notificationsSupported = typeof window !== 'undefined' && 'Notification' in window;
  const [permission, setPermission] = useState<string>(
    notificationsSupported ? window.Notification.permission : 'unsupported'
  );

  const requestBrowserNotifications = async () => {
    if (!notificationsSupported) return;
    try {
      const result = await window.Notification.requestPermission();
      setPermission(result);
      if (result === 'granted') {
        onUpdateReminders({ ...reminders, browserNotificationsEnabled: true });
        new window.Notification('My Routine Reminders Enabled! 🎉', {
          body: 'You’ll get a friendly nudge when it’s time for your weekly or monthly review.',
        });
      } else {
        onUpdateReminders({ ...reminders, browserNotificationsEnabled: false });
      }
    } catch {
      // Ignore permission prompt errors in restricted sandboxes
    }
  };

  const triggerTestNotification = (type: 'weekly' | 'monthly') => {
    onPreviewBanner(type);
    if (notificationsSupported && window.Notification.permission === 'granted' && reminders.browserNotificationsEnabled) {
      try {
        new window.Notification(
          type === 'weekly' ? 'Time for your Weekly Review! ☀️' : 'Your Month-End Report Card is ready! 🎓',
          {
            body:
              type === 'weekly'
                ? 'Check your Mon–Sun stats and generate your AI Weekly Summary.'
                : 'See your monthly grades, Best & Worst Days, and AI coach note!',
          }
        );
      } catch {
        // Ignore sandboxed notification failure
      }
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-[var(--surface-black)] rounded-t-3xl sm:rounded-3xl border border-[var(--border-subtle)] p-6 space-y-5 shadow-[0_0_40px_rgba(233,75,106,0.22)] max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-2xl bg-[rgba(233,75,106,0.18)] border border-[rgba(233,75,106,0.45)] text-[var(--grenadine-light)] flex items-center justify-center">
              <BellRing className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-white">
                Review Reminders
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Stay on top of your weekly & monthly recaps
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-[var(--bg-black)] border border-[var(--border-subtle)] hover:border-[var(--grenadine)] flex items-center justify-center text-[var(--text-secondary)] hover:text-white cursor-pointer"
            aria-label="Close reminders modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Weekly Review Reminder */}
        <div className="p-4 rounded-2xl inset-surface space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-white">
                ☀️ Weekly Review Reminder
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Shows an in-app banner to review your Mon–Sun week
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={reminders.weeklyEnabled}
              onClick={() =>
                onUpdateReminders({ ...reminders, weeklyEnabled: !reminders.weeklyEnabled })
              }
              className={`w-12 h-7 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 border ${
                reminders.weeklyEnabled
                  ? 'bg-gradient-to-r from-[var(--grenadine)] to-[var(--grenadine-deep)] border-[var(--grenadine-light)]/50'
                  : 'bg-[var(--surface-black)] border-[var(--border-subtle)]'
              }`}
            >
              <span
                className={`block w-5.5 h-5.5 rounded-full bg-white shadow-sm transition-transform ${
                  reminders.weeklyEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {reminders.weeklyEnabled && (
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div>
                <label htmlFor="rem-weekly-day" className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  Day of week
                </label>
                <select
                  id="rem-weekly-day"
                  value={reminders.weeklyDay}
                  onChange={(e) =>
                    onUpdateReminders({ ...reminders, weeklyDay: Number(e.target.value) })
                  }
                  className="mt-1 w-full h-10 px-2.5 rounded-xl bg-[var(--surface-black)] border border-[var(--border-subtle)] text-xs font-semibold text-white focus:border-[var(--grenadine)] focus:outline-none cursor-pointer"
                >
                  {WEEKDAYS.map((day, idx) => (
                    <option key={day} value={idx}>
                      {day}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="rem-weekly-hour" className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  Time
                </label>
                <select
                  id="rem-weekly-hour"
                  value={reminders.weeklyHour}
                  onChange={(e) =>
                    onUpdateReminders({ ...reminders, weeklyHour: Number(e.target.value) })
                  }
                  className="mt-1 w-full h-10 px-2.5 rounded-xl bg-[var(--surface-black)] border border-[var(--border-subtle)] text-xs font-semibold text-white focus:border-[var(--grenadine)] focus:outline-none cursor-pointer"
                >
                  {HOURS.map((h) => (
                    <option key={h.value} value={h.value}>
                      {h.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Monthly Review Reminder */}
        <div className="p-4 rounded-2xl inset-surface space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-white">
                🎓 Month-End Review Reminder
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Triggers on the last day of each month for your Report Card
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={reminders.monthlyEnabled}
              onClick={() =>
                onUpdateReminders({ ...reminders, monthlyEnabled: !reminders.monthlyEnabled })
              }
              className={`w-12 h-7 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 border ${
                reminders.monthlyEnabled
                  ? 'bg-gradient-to-r from-[var(--grenadine)] to-[var(--grenadine-deep)] border-[var(--grenadine-light)]/50'
                  : 'bg-[var(--surface-black)] border-[var(--border-subtle)]'
              }`}
            >
              <span
                className={`block w-5.5 h-5.5 rounded-full bg-white shadow-sm transition-transform ${
                  reminders.monthlyEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {reminders.monthlyEnabled && (
            <div>
              <label htmlFor="rem-monthly-hour" className="text-[11px] font-semibold text-[var(--text-secondary)]">
                Reminder time on the last day of the month
              </label>
              <select
                id="rem-monthly-hour"
                value={reminders.monthlyHour}
                onChange={(e) =>
                  onUpdateReminders({ ...reminders, monthlyHour: Number(e.target.value) })
                }
                className="mt-1 w-full h-10 px-2.5 rounded-xl bg-[var(--surface-black)] border border-[var(--border-subtle)] text-xs font-semibold text-white focus:border-[var(--grenadine)] focus:outline-none cursor-pointer"
              >
                {HOURS.map((h) => (
                  <option key={h.value} value={h.value}>
                    {h.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Browser Notifications Permission */}
        <div className="p-4 rounded-2xl inset-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-white flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-[var(--grenadine-light)]" />
              <span>Browser Notifications</span>
            </p>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {permission === 'granted'
                ? 'Allowed — browser alerts will fire when a review is due.'
                : permission === 'denied'
                  ? 'Blocked in browser settings (in-app banners still work!).'
                  : permission === 'unsupported'
                    ? 'Not supported in this browser (in-app banners still work!).'
                    : 'Optional: allow desktop/mobile browser notifications.'}
            </p>
          </div>

          {permission === 'granted' ? (
            <button
              type="button"
              onClick={() =>
                onUpdateReminders({
                  ...reminders,
                  browserNotificationsEnabled: !reminders.browserNotificationsEnabled,
                })
              }
              className={`h-10 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer border ${
                reminders.browserNotificationsEnabled
                  ? 'bg-[var(--grenadine)] text-white border-white/70'
                  : 'bg-[var(--surface-black)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
              }`}
            >
              <Check className="w-4 h-4" />
              <span>{reminders.browserNotificationsEnabled ? 'Enabled' : 'Paused'}</span>
            </button>
          ) : (
            permission === 'default' && (
              <button
                type="button"
                onClick={() => void requestBrowserNotifications()}
                className="h-10 px-4 rounded-xl btn-grenadine text-xs font-bold shrink-0 cursor-pointer whitespace-nowrap"
              >
                Allow Notifications
              </button>
            )
          )}
        </div>

        {/* Preview / Test Reminder Banners */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">
            Preview reminder banner now:
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => triggerTestNotification('weekly')}
              className="h-11 rounded-xl bg-[rgba(233,75,106,0.16)] border border-[rgba(233,75,106,0.45)] hover:bg-[rgba(233,75,106,0.28)] text-[var(--grenadine-light)] font-bold text-xs cursor-pointer"
            >
              Test Weekly Banner ☀️
            </button>
            <button
              type="button"
              onClick={() => triggerTestNotification('monthly')}
              className="h-11 rounded-xl bg-[rgba(233,75,106,0.16)] border border-[rgba(233,75,106,0.45)] hover:bg-[rgba(233,75,106,0.28)] text-[var(--grenadine-light)] font-bold text-xs cursor-pointer"
            >
              Test Monthly Banner 🎓
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full h-11 rounded-xl btn-grenadine font-bold text-sm cursor-pointer"
        >
          Save Reminder Settings
        </button>
      </div>
    </div>
  );
};
