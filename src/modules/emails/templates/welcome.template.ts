export const welcomeTemplate = (origin: string) => {
  const url = new URL('/dashboard', origin).href;

  const subject = 'Bienvenido a LuzVerde';
  const title = 'Menos pendientes en tu cabeza.';
  const greeting = '¡Qué bueno tenerte por aquí!';
  const description =
    'Ahora tienes un lugar para organizar lo que debes pagar, cobrar y recibir.';
  const closing =
    'Anticípate a tus próximos compromisos sin tener que recordarlo todo.';
  const action = 'Empezar con LuzVerde';

  return {
    subject,

    text: [title, greeting, description, closing, `${action}: ${url}`].join(
      '\n\n',
    ),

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
                  ${greeting}
                </p>

                <p
                  style="margin: 0 0 12px; color: #65716a; font-size: 15px; line-height: 1.6;"
                >
                  ${description}
                </p>

                <p
                  style="margin: 0 0 28px; color: #65716a; font-size: 15px; line-height: 1.6;"
                >
                  ${closing}
                </p>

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
                        href="${url}"
                        style="display: block; padding: 16px 24px; color: #ffffff; font-size: 15px; font-weight: 600; text-decoration: none;"
                      >
                        ${action}
                      </a>
                    </td>
                  </tr>
                </table>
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
