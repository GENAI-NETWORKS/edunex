// Email Integration (Mock Implementation)

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export const emailService = {
  async sendEmail(msg: EmailMessage): Promise<{ success: boolean; messageId?: string }> {
    console.log(`[Email MOCK] Sending to ${msg.to} — Subject: ${msg.subject}`);
    // TODO: Replace with Nodemailer + SMTP or SendGrid
    return { success: true, messageId: `email_${Date.now()}` };
  },
};
