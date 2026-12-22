import { toast } from 'sonner';

/** Avisos flotantes de la app. Usar siempre este módulo en vez de cajas de error incrustadas. */
export const alerts = {
  // El mensaje es el id: un mismo aviso repetido no se apila.
  error: (message: string) => toast.error(message, { id: message, duration: 6000 }),
  warning: (message: string) => toast.warning(message, { id: message, duration: 5000 }),
  success: (message: string) => toast.success(message, { id: message }),
  info: (message: string) => toast.info(message, { id: message }),
};
