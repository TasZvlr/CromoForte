import { Lock, LogOut, createIcons } from 'lucide';

export function refreshAdminIcons(): void {
  createIcons({
    icons: {
      Lock,
      LogOut,
    },
  });
}
