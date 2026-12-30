import { useEffect } from 'react';
import { AppState } from 'react-native';
import { cancelExpiredReminders, syncReminders } from '../services/reminderService';
import { useAuthStore } from '../store/useAuthStore';

/** Mantém os lembretes do aparelho iguais aos tratamentos: ao abrir o app, ao entrar e ao voltar para ele. */
export function useReminderSync() {
  const userId = useAuthStore((s) => s.user?.id);

  useEffect(() => {
    if (!userId) {
      // Sessão expirada não apaga os lembretes, para o paciente não perder doses sem saber.
      cancelExpiredReminders().catch(() => {});
      return;
    }
    // Sync automático: não pode tirar o paciente da tela (o botão de emergência fica acessível).
    syncReminders({ background: true });
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncReminders({ background: true });
    });
    return () => subscription.remove();
  }, [userId]);
}
