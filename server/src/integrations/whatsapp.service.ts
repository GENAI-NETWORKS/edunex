// WhatsApp Business API Integration (Mock Implementation)
// Replace with actual WhatsApp Business API calls when ready

export interface WhatsAppMessage {
  to: string; // phone number with country code, e.g., 919876543210
  templateName?: string;
  variables?: Record<string, string>;
  message?: string;
}

export const whatsappService = {
  async sendMessage(msg: WhatsAppMessage): Promise<{ success: boolean; messageId?: string }> {
    // MOCK: Log and return success
    console.log(`[WhatsApp MOCK] Sending to ${msg.to}:`, msg.message || msg.templateName);
    // TODO: Replace with WhatsApp Business API call
    // e.g., axios.post('https://graph.facebook.com/v18.0/PHONE_ID/messages', ...)
    return { success: true, messageId: `mock_${Date.now()}` };
  },

  async sendTemplate(to: string, templateName: string, variables: string[]): Promise<{ success: boolean }> {
    console.log(`[WhatsApp MOCK] Template ${templateName} → ${to}`, variables);
    return { success: true };
  },

  buildWaLink(phone: string, message: string): string {
    const cleanPhone = phone.replace(/\D/g, '');
    const intlPhone = cleanPhone.startsWith('91') ? cleanPhone : `91${cleanPhone}`;
    return `https://wa.me/${intlPhone}?text=${encodeURIComponent(message)}`;
  },
};
