import type { NotificationType } from '@/modules/notifications/schema';

const eventCopy: Partial<
  Record<NotificationType, { title: string; description: string }>
> = {
  DUE_SOON: {
    title: 'Próximos vencimientos',
    description: 'Hay compromisos que vencen en los próximos dos días.',
  },
  DUE_TODAY: {
    title: 'Vencimientos de hoy',
    description: 'Hay compromisos cuyo vencimiento es hoy.',
  },
  OVERDUE_2_DAYS: {
    title: 'Compromisos vencidos',
    description:
      'Hay compromisos que vencieron hace unos días y siguen pendientes.',
  },
  OVERDUE_7_DAYS: {
    title: 'Compromisos vencidos desde hace una semana o más',
    description:
      'Hay compromisos que siguen pendientes al menos una semana después de vencer.',
  },
};

export const reminderTemplate = (
  origin: string,
  event: NotificationType,
  notificationCount: number,
) => {
  const notificationsUrl = new URL('/notifications', origin).href;
  const settingsUrl = new URL('/settings', origin).href;

  const count = notificationCount.toLocaleString('es-CO');
  const isSingle = notificationCount === 1;

  const { title, description } = eventCopy[event] ?? {
    title: 'Recordatorios de tus compromisos',
    description: 'Hay compromisos que requieren tu atención.',
  };
  const subject = `LuzVerde · ${title}`;

  const closing = isSingle
    ? 'Consulta el aviso en tu cuenta de LuzVerde.'
    : 'Consulta los avisos en tu cuenta de LuzVerde.';

  const summary = isSingle ? 'Aviso para revisar' : 'Avisos para revisar';

  const action = 'Ver mis notificaciones';

  const footer =
    'Recibes este correo porque tienes activados los recordatorios de LuzVerde. Puedes gestionar tus preferencias desde Ajustes.';

  return {
    subject,

    text: [
      title,
      description,
      closing,
      `${count} ${summary.toLowerCase()}.`,
      `${action}: ${notificationsUrl}`,
      footer,
      `Gestionar preferencias: ${settingsUrl}`,
    ].join('\n\n'),

    html: `
<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${subject}</title>
  </head>

  <body
    style="margin: 0; padding: 0; background-color: #f2f5f3; font-family: Arial, Helvetica, sans-serif;"
  >
    <table
      role="presentation"
      width="100%"
      cellspacing="0"
      cellpadding="0"
    >
      <tr>
        <td align="center" style="padding: 32px 16px;">
          <table
            role="presentation"
            width="100%"
            cellspacing="0"
            cellpadding="0"
            style="max-width: 480px; background-color: #ffffff; border-radius: 20px;"
          >
            <tr>
              <td style="padding: 32px;">
                <p
                  style="margin: 0; color: #08785d; font-size: 22px; font-weight: 700; letter-spacing: -0.5px;"
                >
                  LuzVerde
                </p>

                <div
                  style="margin: 24px 0; border-top: 1px solid #e8ece9;"
                ></div>

                <h1
                  style="margin: 0 0 16px; color: #17251f; font-size: 28px; line-height: 1.2; letter-spacing: -0.8px;"
                >
                  ${title}
                </h1>

                <p
                  style="margin: 0 0 12px; color: #65716a; font-size: 15px; line-height: 1.6;"
                >
                  ${description}
                </p>

                <p
                  style="margin: 0 0 24px; color: #65716a; font-size: 15px; line-height: 1.6;"
                >
                  ${closing}
                </p>

                <table
                  role="presentation"
                  width="100%"
                  cellspacing="0"
                  cellpadding="0"
                  style="margin-bottom: 24px; background-color: #eaf6f1; border-radius: 12px;"
                >
                  <tr>
                    <td style="padding: 20px;">
                      <p
                        style="margin: 0 0 4px; color: #08785d; font-size: 32px; line-height: 1.2; font-weight: 700;"
                      >
                        ${count}
                      </p>

                      <p
                        style="margin: 0; color: #08785d; font-size: 14px; line-height: 1.5; font-weight: 500;"
                      >
                        ${summary}
                      </p>
                    </td>
                  </tr>
                </table>

                <table
                  role="presentation"
                  width="100%"
                  cellspacing="0"
                  cellpadding="0"
                >
                  <tr>
                    <td
                      align="center"
                      bgcolor="#08785d"
                      style="border-radius: 12px;"
                    >
                      <a
                        href="${notificationsUrl}"
                        style="display: block; padding: 16px 24px; color: #ffffff; font-size: 15px; font-weight: 600; text-decoration: none;"
                      >
                        ${action}
                      </a>
                    </td>
                  </tr>
                </table>

                <div
                  style="margin: 24px 0; border-top: 1px solid #e8ece9;"
                ></div>

                <p
                  style="margin: 0 0 12px; color: #65716a; font-size: 12px; line-height: 1.6;"
                >
                  ${footer}
                </p>

                <a
                  href="${settingsUrl}"
                  style="color: #08785d; font-size: 12px; line-height: 1.6; text-decoration: underline;"
                >
                  Gestionar preferencias
                </a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
    `.trim(),
  };
};
