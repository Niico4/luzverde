import { Typography } from '@heroui/react';
import type { Metadata } from 'next';

import { LegalConfig } from '@/config/legal.config';

export const metadata: Metadata = {
  title: 'Política de privacidad',
  description:
    'Conoce cómo LuzVerde trata tus datos personales y cuáles son tus derechos.',
};

export default function PrivacyPage() {
  const { provider, effectiveDate, backupRetentionDays } = LegalConfig;

  return (
    <article className="typography--body flex flex-col gap-8 text-foreground">
      <header className="flex flex-col gap-3">
        <span className="typography--body-sm text-muted">
          Información legal
        </span>

        <Typography type="h1">Política de privacidad</Typography>

        <p className="text-muted">
          Conoce qué información utiliza LuzVerde, cómo la tratamos y cuáles son
          tus derechos sobre tus datos personales.
        </p>

        <p className="typography--body-sm text-muted">
          Versión 1 ·{' '}
          {effectiveDate
            ? `Vigente desde el ${effectiveDate}`
            : 'Pendiente de entrada en vigencia'}
        </p>
      </header>

      <section className="flex flex-col gap-3">
        <Typography type="h2">1. Responsable del tratamiento</Typography>

        <p>
          LuzVerde es un servicio de organización de compromisos financieros
          personales.
        </p>

        <p>
          El responsable del tratamiento es {provider.name}, persona natural
          domiciliada en {provider.domicile}. El responsable atiende
          directamente las consultas, los reclamos y las solicitudes de
          protección de datos.
        </p>

        <dl className="flex flex-col gap-2">
          <div>
            <dt className="inline font-medium">Dirección: </dt>
            <dd className="inline">
              {provider.address || 'Pendiente de publicación'}
            </dd>
          </div>
          <div>
            <dt className="inline font-medium">Teléfono: </dt>
            <dd className="inline">
              {provider.phone || 'Pendiente de publicación'}
            </dd>
          </div>
          <div>
            <dt className="inline font-medium">Correo electrónico: </dt>
            <dd className="inline">
              <a
                className="break-all text-accent underline underline-offset-4"
                href={`mailto:${provider.email}`}
              >
                {provider.email}
              </a>
            </dd>
          </div>
        </dl>
      </section>

      <section className="flex flex-col gap-3">
        <Typography type="h2">2. Tu cuenta y el acceso con Google</Typography>

        <p>
          Al crear una cuenta mediante correo electrónico, proporcionas tu
          nombre, apellidos, correo y contraseña. Supabase Auth gestiona las
          credenciales, la confirmación del correo y la recuperación del acceso.
        </p>

        <p>
          LuzVerde utiliza tu identificador de usuario para asociar tu perfil y
          tus compromisos financieros a tu cuenta. No almacena una segunda
          contraseña en tu perfil.
        </p>

        <p>
          Si eliges iniciar sesión o vincular tu cuenta con Google, Supabase
          recibe los datos de identidad que Google proporciona, como tu
          identificador, correo, nombre e imagen de perfil, cuando esté
          disponible.
        </p>

        <p>
          Utilizamos esta información para identificarte, gestionar tu acceso y
          mostrar tu perfil. LuzVerde no solicita acceso a tus mensajes de
          Gmail, archivos de Drive ni contactos. Los datos obtenidos de Google
          se utilizan para proporcionar el acceso y las funciones de identidad
          descritas aquí, no para publicidad personalizada ni para su venta.
        </p>

        <p>
          Puedes solicitar la eliminación de los datos de Google asociados a tu
          cuenta mediante el procedimiento del apartado 10. Revocar el acceso de
          LuzVerde desde Google no elimina por sí solo tu cuenta de LuzVerde.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <Typography type="h2">3. Información financiera</Typography>

        <p>
          LuzVerde utiliza la información que decides registrar para organizar
          tus compromisos financieros, calcular saldos, proyectar vencimientos y
          mostrar tu agenda.
        </p>

        <p>
          Esta información puede incluir importes, tasas, cuotas, fechas,
          categorías, pagos, cobros, ingresos y notas asociadas a tus
          compromisos.
        </p>

        <p>
          Registrar un pago únicamente actualiza tus registros en la aplicación.
          LuzVerde no realiza transferencias de dinero ni accede directamente a
          tus cuentas bancarias.
        </p>

        <p>
          Evita registrar documentos de identidad, números de cuentas bancarias
          o información de terceros que no sea necesaria para organizar tus
          compromisos.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <Typography type="h2">4. Comentarios y sugerencias</Typography>

        <p>
          Cuando envías un comentario desde LuzVerde, almacenamos su
          descripción, tipo, área de la aplicación, fecha y asociación con tu
          cuenta para poder gestionarlo.
        </p>

        <p>
          Cuando la integración con Linear está habilitada, podemos enviar el
          identificador del reporte, su tipo, área, fecha y descripción a este
          servicio para organizar su atención.
        </p>

        <p>
          No incluimos automáticamente tu correo electrónico ni tu historial
          financiero en los reportes enviados a Linear. Sin embargo, la
          información que escribas voluntariamente en la descripción puede
          llegar a este proveedor.
        </p>

        <p>
          Evita incluir contraseñas, información financiera confidencial o datos
          personales innecesarios en tus comentarios.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <Typography type="h2">5. Correos y notificaciones</Typography>

        <p>
          Podemos enviarte correos relacionados con la confirmación de tu
          cuenta, recuperación de acceso, cambios de contraseña, bienvenida y
          recordatorios financieros.
        </p>

        <p>
          Los recordatorios te ayudan a anticipar tus compromisos y consultar
          los vencimientos pendientes desde tu cuenta.
        </p>

        <p>
          Puedes desactivar los recordatorios por correo desde los ajustes de
          LuzVerde. Esta preferencia no deshabilita los mensajes necesarios para
          gestionar el acceso y la seguridad de tu cuenta.
        </p>

        <p>
          Registramos el estado de las entregas para gestionar reintentos y
          evitar el envío duplicado de mensajes.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <Typography type="h2">6. Proveedores externos</Typography>

        <p>
          Utilizamos servicios externos para operar LuzVerde. Estos proveedores
          pueden tratar la información necesaria para prestar sus respectivos
          servicios:
        </p>

        <ul className="flex list-disc flex-col gap-3 pl-5 marker:text-muted">
          <li>
            <strong className="font-medium">Supabase:</strong> autenticación,
            almacenamiento de información y gestión de la base de datos.
          </li>

          <li>
            <strong className="font-medium">Vercel:</strong> alojamiento y
            funcionamiento de la aplicación web, incluyendo el procesamiento de
            solicitudes y datos técnicos de conexión.
          </li>

          <li>
            <strong className="font-medium">Resend:</strong> entrega de correos
            electrónicos de autenticación, bienvenida y recordatorios.
          </li>

          <li>
            <strong className="font-medium">Google:</strong> identificación y
            autenticación cuando eliges acceder mediante tu cuenta de Google.
          </li>

          <li>
            <strong className="font-medium">Linear:</strong> gestión de los
            comentarios y sugerencias que se sincronizan cuando la integración
            está habilitada.
          </li>
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <Typography type="h2">7. Tratamiento internacional de datos</Typography>

        <p>
          El uso de proveedores externos puede implicar el almacenamiento o
          procesamiento de información fuera de Colombia.
        </p>

        <p>
          Cuando un proveedor trata información por cuenta del responsable,
          deben cumplirse las garantías aplicables a la transmisión de datos
          personales. Cuando los datos se transfieren a otro responsable, deben
          observarse las condiciones establecidas por la legislación colombiana,
          incluido el artículo 26 de la Ley 1581 de 2012.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <Typography type="h2">8. Cookies y sesiones</Typography>

        <p>
          Utilizamos cookies y mecanismos de sesión para mantener tu acceso,
          renovar la autenticación, gestionar la recuperación de contraseña y
          cerrar sesión correctamente.
        </p>

        <p>
          Tu navegador puede conservar recursos visuales públicos necesarios
          para el funcionamiento de la aplicación. Las páginas privadas y las
          respuestas con información financiera no se utilizan como un archivo
          disponible sin conexión.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <Typography type="h2">9. Seguridad de la información</Typography>

        <p>
          LuzVerde utiliza mecanismos de autenticación, validación de sesiones,
          permisos específicos y políticas de acceso por fila para proteger la
          información y separar los registros de cada usuario.
        </p>

        <p>
          Las operaciones financieras se realizan mediante funciones con
          permisos definidos y validaciones que buscan preservar la integridad
          de tus registros.
        </p>

        <p>
          También es importante que protejas tus credenciales y evites compartir
          el acceso a tu cuenta con otras personas.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <Typography type="h2">
          10. Conservación y eliminación de datos
        </Typography>

        <p>
          Las bases de datos se mantendrán mientras LuzVerde preste el servicio
          y exista una finalidad legítima para conservar la información. Los
          datos de tu perfil y tus compromisos se conservan mientras mantengas
          tu cuenta, salvo que proceda su eliminación antes de ese momento.
        </p>

        <p>
          Los comentarios se conservan durante el tiempo necesario para su
          atención. La evidencia de autorización, las solicitudes de privacidad
          y los demás registros necesarios para acreditar obligaciones legales
          podrán conservarse por el tiempo estrictamente necesario para esos
          fines, cuando exista una base jurídica para hacerlo.
        </p>

        <p>
          Cerrar sesión o dejar de utilizar LuzVerde no elimina automáticamente
          tu cuenta ni la información asociada. No existe una función de
          eliminación automática por inactividad.
        </p>

        <p>
          Puedes solicitar la eliminación de tu cuenta y tus datos escribiendo a{' '}
          <a
            className="break-all text-accent underline underline-offset-4"
            href={`mailto:${provider.email}`}
          >
            {provider.email}
          </a>
          . Indica que solicitas la baja y utiliza, cuando sea posible, el
          correo registrado en tu cuenta. Verificaremos tu identidad antes de
          actuar y nunca te pediremos la contraseña.
        </p>

        <p>
          Cuando proceda la supresión, se eliminarán la cuenta y los datos
          asociados, incluidos los reportes vinculados que corresponda eliminar
          de los servicios externos. Si una obligación legal exige conservar
          alguna información, te comunicaremos su fundamento y alcance.
        </p>

        {backupRetentionDays !== null ? (
          <p>
            Las copias de respaldo pueden conservar temporalmente datos
            eliminados durante un máximo de {backupRetentionDays} días desde la
            creación de la copia. Se reservan para recuperación del servicio y,
            si se restaura una copia, se reaplicarán las bajas correspondientes
            antes de restablecer el acceso.
          </p>
        ) : (
          <p>
            El período de conservación de las copias de respaldo está pendiente
            de aprobación y verificación antes de la apertura pública.
          </p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <Typography type="h2">11. Autorización del tratamiento</Typography>

        <p>
          Antes del registro te pedimos declarar que tienes al menos 18 años,
          aceptar los términos y autorizar el tratamiento. Asociamos a tu
          usuario las versiones de ambos documentos, la declaración de mayoría
          de edad, el medio de aceptación y la fecha de registro de la
          evidencia. No solicitamos fecha de nacimiento ni documento para este
          fin.
        </p>

        <p>
          Leer esta política, guardar silencio o iniciar sesión mediante Google
          no constituye por sí solo una autorización suficiente para todas las
          finalidades del tratamiento.
        </p>

        <p>
          Si ya tenías una cuenta sin evidencia de aceptación, te solicitaremos
          la autorización antes de habilitar el acceso a tus registros
          financieros. Puedes solicitar prueba de la autorización otorgada,
          salvo en los casos exceptuados por la legislación aplicable.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <Typography type="h2">12. Tus derechos</Typography>

        <p>Como titular de tus datos personales, tienes derecho a:</p>

        <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-muted">
          <li>Conocer, actualizar y rectificar tu información personal.</li>
          <li>
            Consultar gratuitamente los datos personales que hayan sido objeto
            de tratamiento.
          </li>
          <li>Solicitar prueba de la autorización otorgada.</li>
          <li>Conocer el uso que se ha dado a tus datos.</li>
          <li>
            Solicitar la revocación de la autorización o la supresión de tus
            datos cuando corresponda.
          </li>
          <li>
            Presentar quejas ante la Superintendencia de Industria y Comercio,
            una vez agotado el trámite correspondiente.
          </li>
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <Typography type="h2">13. Consultas y reclamos</Typography>

        <p>
          Para presentar una consulta, identifica tu cuenta y la información que
          deseas conocer. Para presentar un reclamo, describe los hechos, la
          corrección solicitada, proporciona un medio de respuesta y adjunta los
          documentos pertinentes, si los hay. Conservaremos constancia de la
          recepción y de la respuesta.
        </p>

        <p>
          Puedes actuar directamente o mediante un representante debidamente
          acreditado. No es necesario proporcionar tu contraseña para ejercer
          estos derechos.
        </p>

        <p>
          Las consultas se atenderán en un plazo máximo de diez días hábiles
          desde su recepción. Cuando no sea posible responder dentro de ese
          plazo, podrá ampliarse hasta cinco días hábiles adicionales,
          informando el motivo de la demora y la fecha prevista de respuesta.
        </p>

        <p>
          Los reclamos se atenderán en un plazo máximo de quince días hábiles
          contados desde el día siguiente a su recepción. Cuando corresponda,
          este plazo podrá ampliarse hasta ocho días hábiles adicionales,
          informando el motivo y la fecha prevista de respuesta.
        </p>

        <p>
          Si el reclamo está incompleto, te solicitaremos subsanarlo dentro de
          los cinco días siguientes a su recepción. Si no se completa en los dos
          meses siguientes al requerimiento, se entenderá desistido. Si no somos
          competentes, lo remitiremos a quien corresponda en un máximo de dos
          días hábiles y te informaremos. Los reclamos completos se
          identificarán como pendientes de trámite conforme a la ley.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <Typography type="h2">14. Contacto y vigencia</Typography>

        <p>
          Puedes escribir a{' '}
          <a
            className="break-all text-accent underline underline-offset-4"
            href={`mailto:${provider.email}`}
          >
            {provider.email}
          </a>{' '}
          aunque ya no tengas acceso a tu cuenta. Los cambios sustanciales de
          esta política se comunicarán antes de su aplicación y solicitaremos
          una nueva autorización cuando corresponda.
        </p>

        <p>
          El formulario de comentarios de LuzVerde no sustituye el canal
          destinado al ejercicio de los derechos de los titulares de datos
          personales.
        </p>
      </section>

      <section className="flex flex-col gap-3 border-t border-border pt-6">
        <Typography type="h2">Normativa de referencia</Typography>

        <ul className="typography--body-sm flex flex-col gap-2">
          <li>
            <a
              className="text-accent underline underline-offset-4"
              href="https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981"
              rel="noopener noreferrer"
              target="_blank"
            >
              Ley 1581 de 2012
            </a>
          </li>

          <li>
            <a
              className="text-accent underline underline-offset-4"
              href="https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=76608"
              rel="noopener noreferrer"
              target="_blank"
            >
              Decreto 1074 de 2015
            </a>
          </li>
        </ul>
      </section>
    </article>
  );
}
