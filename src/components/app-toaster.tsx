import { Toaster } from 'sonner';

export function AppToaster() {
  return <Toaster position="top-center" offset={52} mobileOffset={52} visibleToasts={3} closeButton toastOptions={{ unstyled: true, classNames: {
    toast: 'app-toast', title: 'app-toast-title', icon: 'app-toast-icon', closeButton: 'app-toast-close',
    error: 'is-error', warning: 'is-warning', success: 'is-success', info: 'is-info',
  } }} />;
}
