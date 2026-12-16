// SMS Gateway Integration (Mock Implementation)

export interface SmsMessage {
  to: string;
  message: string;
}

export const smsService = {
  async sendSms(msg: SmsMessage): Promise<{ success: boolean; messageId?: string }> {
    console.log(`[SMS MOCK] Sending to ${msg.to}: ${msg.message}`);
    // TODO: Replace with actual SMS gateway (Twilio, MSG91, etc.)
    return { success: true, messageId: `sms_${Date.now()}` };
  },
};
