import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { createTransport } from 'nodemailer';

export type Locale = 'en' | 'fr' | 'ar';

const RESET: Record<Locale, { subject: string; body: (url: string) => string }> = {
  en: {
    subject: 'Reset your Galopia password',
    body: (url) =>
      `Someone asked to reset the password for your Galopia account.\n\nChoose a new password here (the link works for one hour):\n${url}\n\nIf it wasn't you, ignore this email: your password stays the same.`,
  },
  fr: {
    subject: 'Réinitialiser votre mot de passe Galopia',
    body: (url) =>
      `Quelqu’un a demandé à réinitialiser le mot de passe de votre compte Galopia.\n\nChoisissez un nouveau mot de passe ici (le lien est valable une heure) :\n${url}\n\nSi ce n’était pas vous, ignorez cet e-mail : votre mot de passe ne change pas.`,
  },
  ar: {
    subject: 'إعادة تعيين كلمة السرّ في Galopia',
    body: (url) =>
      `طلب أحدهم إعادة تعيين كلمة السرّ لحسابك في Galopia.\n\nاختر كلمة سرّ جديدة من هنا (الرابط صالح لمدّة ساعة):\n${url}\n\nإن لم تكن أنت، تجاهل هذه الرسالة: كلمة السرّ لن تتغيّر.`,
  },
};

/** Sends Galopia's emails over SMTP (Mailpit locally; any SMTP provider at deployment). */
@Injectable()
export class MailService implements OnModuleDestroy {
  private readonly transport = createTransport({
    host: process.env.SMTP_HOST ?? 'localhost',
    port: Number(process.env.SMTP_PORT ?? 1025),
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
    // Nodemailer would wait minutes for a server that never answers (2 minutes to connect, 30 s
    // for its greeting, 10 minutes of silence), with nothing in the log meanwhile.
    connectionTimeout: 10_000,
    greetingTimeout: 5_000,
    socketTimeout: 30_000,
  });
  private readonly logger = new Logger('Mail');

  async sendPasswordReset(to: string, url: string, locale: Locale) {
    const { subject, body } = RESET[locale];
    try {
      await this.transport.sendMail({
        from: process.env.MAIL_FROM ?? 'Galopia <no-reply@galopia.local>',
        to,
        subject,
        text: body(url),
      });
    } catch (error) {
      this.logger.error(`The password reset email couldn't be sent: ${String(error)}`);
      throw error;
    }
  }

  onModuleDestroy() {
    this.transport.close();
  }
}
