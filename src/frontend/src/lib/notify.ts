import { api } from './api'

// Browser notifications (Notification API) + server-side Windows toast.
// Browsers require a user gesture for the permission prompt, so this is
// requested lazily on the first notify() call (which happens inside
// click-driven success paths). On http://127.0.0.1 / localhost the
// Notification API is available (secure context).

export async function ensureNotificationPermission(): Promise<boolean> {
  if (!('Notification' in window)) return false
  if (Notification.permission === 'granted') return true
  if (Notification.permission === 'denied') return false
  try {
    return (await Notification.requestPermission()) === 'granted'
  } catch {
    return false
  }
}

export async function notify(title: string, body = ''): Promise<void> {
  // 1) Browser OS notification (tab open, any focus state)
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(title, { body, icon: '/favicon.svg' })
    } catch {
      // fall through to server toast only
    }
  } else {
    // Ask once; if granted, show this notification too.
    if (await ensureNotificationPermission()) {
      try {
        new Notification(title, { body, icon: '/favicon.svg' })
      } catch {
        // ignore
      }
    }
  }

  // 2) Windows toast via backend (best-effort; backend also toasts on its own)
  void api.notify(title, body)
}
