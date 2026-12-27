
import { SystemSettings, Notification } from '../types';

export const notificationService = {
  /**
   * Simulates sending a notification via configured channels.
   * In a real production environment, this would call a Cloud Function or a backend API
   * that interacts with providers like Twilio, Resend, etc.
   */
  async dispatch(settings: SystemSettings, notification: Notification, recipient: { email?: string, phone?: string }) {
    if (!settings.enableNotifications) {
        console.log('[NotificationService] Global notifications are disabled.');
        return;
    }

    try {
        const response = await fetch('/api/notify/dispatch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ settings, notification, recipient })
        });

        if (!response.ok) {
            throw new Error(`Erro na API de notificações: ${response.statusText}`);
        }

        const result = await response.json();
        console.log('[NotificationService] Dispatch result:', result);
        return result;
    } catch (error) {
        console.error('[NotificationService] Error dispatching notification:', error);
        return { email: false, sms: false, error };
    }
  },

  /**
   * Helper to format notification messages based on types
   */
  createMessage(type: string, data: any): { title: string, message: string } {
    switch (type) {
        case 'new_os':
            return {
                title: 'Nova Ordem de Serviço',
                message: `Olá! Uma nova OS (#${data.osId}) foi aberta para o equipamento ${data.equipmentName}.`
            };
        case 'os_finished':
            return {
                title: 'Serviço Finalizado',
                message: `Sua Ordem de Serviço #${data.osId} foi finalizada. Consulte os detalhes no portal do cliente.`
            };
        case 'payment_received':
            return {
                title: 'Pagamento Confirmado',
                message: `Recebemos o pagamento referente à OS #${data.osId}. Obrigado!`
            };
        default:
            return {
                title: 'Notificação ARL CLIMA',
                message: 'Você tem uma nova atualização no sistema.'
            };
    }
  }
};
