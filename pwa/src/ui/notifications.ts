/** Toast notification system for brief feedback messages. */

interface ToastOptions {
  message: string;
  type?: 'info' | 'success' | 'error';
  duration?: number; // milliseconds, default 2500
}

const TOAST_CONTAINER_CLASS = 'toast-container';

/** Show a toast notification. */
export function showToast(options: ToastOptions): void {
  const container = getOrCreateContainer();
  const toast = document.createElement('div');
  toast.className = `toast ${options.type || 'info'}`;
  toast.textContent = options.message;
  container.appendChild(toast);

  const duration = options.duration || 2500;
  setTimeout(() => {
    if (toast.parentNode) {
      toast.remove();
    }
  }, duration);
}

/** Clear all toast notifications. */
export function clearToasts(): void {
  const container = document.querySelector('.' + TOAST_CONTAINER_CLASS);
  if (container) container.innerHTML = '';
}

function getOrCreateContainer(): HTMLElement {
  let container = document.querySelector('.' + TOAST_CONTAINER_CLASS);
  if (!container) {
    container = document.createElement('div');
    container.className = TOAST_CONTAINER_CLASS;
    document.body.appendChild(container);
  }
  return container as HTMLElement;
}
