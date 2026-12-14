import { Typography } from '@heroui/react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { LegalConfig } from '@/config/legal.config';

export const metadata: Metadata = {
  title: 'Términos de uso',
  description:
    'Conoce las condiciones de uso, el alcance y las responsabilidades asociadas a LuzVerde.',
};

export default function TermsPage() {
  const { provider, effectiveDate } = LegalConfig;

  return (
    <article className="typography--body flex flex-col gap-8 text-foreground">
      <header className="flex flex-col gap-3">
        <span className="typography--body-sm text-muted">
          Información legal
        </span>
        <Typography type="h1">Términos de uso</Typography>
        <p className="text-muted">
          Estas condiciones describen el funcionamiento de LuzVerde, el alcance
          del servicio y las responsabilidades asociadas a su utilización.
        </p>
        <p className="typography--body-sm text-muted">
          Versión 1 ·{' '}
          {effectiveDate
            ? `Vigente desde el ${effectiveDate}`
            : 'Pendiente de entrada en vigencia'}
        </p>
      </header>

      <section className="flex flex-col gap-3">
        <Typography type="h2">1. Acerca de LuzVerde</Typography>
        <p>
          LuzVerde es un organizador de compromisos financieros personales que
          te permite registrar pagos, cobros e ingresos, consultar cuotas y
          anticipar próximos vencimientos.
        </p>
        <p>
          LuzVerde no es una entidad financiera, una pasarela de pagos, un
          rastreador de gastos ni un servicio de asesoramiento financiero.
        </p>
        <p>
          Marcar un compromiso como pagado únicamente actualiza tus registros
          dentro de la aplicación. Esta acción no realiza pagos, transfiere
          dinero ni modifica los acuerdos establecidos con tus acreedores o
          deudores.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <Typography type="h2">2. Tu cuenta y acceso al servicio</Typography>
        <p>
          Para utilizar las funcionalidades privadas de LuzVerde necesitas una
          cuenta, tener al menos 18 años, acceso al método de autenticación
          elegido y conexión a internet. Al registrarte, debes declarar tu
          mayoría de edad, aceptar estos términos y autorizar el tratamiento de
          datos conforme a la política de privacidad.
        </p>
        <p>
          El acceso al servicio es gratuito en su versión inicial. Si en el
          futuro se incorporan funcionalidades de pago, sus condiciones y
          precios se informarán previamente. No se generarán cobros sin tu
          aceptación de las condiciones correspondientes.
        </p>
        <p>
          Eres responsable de proporcionar información adecuada, proteger tus
          credenciales y utilizar únicamente datos que estés autorizado a
          registrar.
        </p>
        <p>
          No debes compartir tu acceso de manera insegura, suplantar a otras
          personas ni intentar acceder a información perteneciente a otros
          usuarios. Si sospechas que alguien ha accedido a tu cuenta sin
          autorización, utiliza los mecanismos de recuperación disponibles y
          comunícate con soporte si lo necesitas.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <Typography type="h2">
          3. Información y registros financieros
        </Typography>
        <p>
          Los cálculos, saldos, cuotas y vencimientos que muestra LuzVerde
          dependen de la información que registras en la aplicación.
        </p>
        <p>
          Revisa los importes, fechas y demás condiciones antes de confirmar una
          operación. Los pagos confirmados forman parte del historial financiero
          y no pueden editarse directamente.
        </p>
        <p>
          Conserva los comprobantes y documentos originales de tus operaciones.
          Un registro dentro de LuzVerde no acredita por sí mismo que una
          transferencia o un pago haya sido recibido por otra persona.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <Typography type="h2">4. Proyecciones y recordatorios</Typography>
        <p>
          Las proyecciones financieras tienen una finalidad informativa y se
          calculan a partir de los compromisos e ingresos registrados.
        </p>
        <p>
          Un ingreso esperado puede no recibirse y una cuota proyectada puede
          diferir del valor finalmente exigido por el acreedor.
        </p>
        <p>
          Los recordatorios son una herramienta de apoyo. Pueden retrasarse o no
          llegar debido a problemas técnicos, condiciones del proveedor de
          correo u otras circunstancias.
        </p>
        <p>
          Contrasta la información de LuzVerde con tus acuerdos, extractos y
          documentos originales. Los recordatorios no modifican las fechas ni
          las condiciones pactadas con terceros.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <Typography type="h2">5. Uso adecuado del servicio</Typography>
        <p>
          LuzVerde debe utilizarse de manera legítima y respetando los derechos
          de otras personas.
        </p>
        <p>No está permitido:</p>
        <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-muted">
          <li>Intentar acceder a cuentas o información sin autorización.</li>
          <li>
            Interferir deliberadamente con el funcionamiento o la seguridad de
            la aplicación.
          </li>
          <li>
            Utilizar el servicio para actividades ilícitas o fraudulentas.
          </li>
          <li>Enviar contenido que vulnere los derechos de otras personas.</li>
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <Typography type="h2">6. Disponibilidad del servicio</Typography>
        <p>
          LuzVerde puede experimentar interrupciones debido a mantenimiento,
          actualizaciones, fallos técnicos o indisponibilidad de sus proveedores
          externos. No se garantiza un funcionamiento continuo o sin
          interrupciones.
        </p>
        <p>
          Cada parte responderá conforme a la legislación aplicable por sus
          actuaciones. Estas condiciones no limitan los derechos irrenunciables
          de los usuarios ni excluyen las obligaciones legales del prestador.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <Typography type="h2">7. Contenido y propiedad intelectual</Typography>
        <p>
          Registrar información dentro de LuzVerde no transfiere su titularidad
          al prestador del servicio.
        </p>
        <p>
          La marca, los diseños, el software y los demás elementos de la
          aplicación conservan sus respectivos titulares y condiciones de
          licencia. Utilizar LuzVerde no otorga autorización para presentarte
          como responsable, representante u operador del servicio.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <Typography type="h2">8. Privacidad y datos personales</Typography>
        <p>
          El tratamiento de tu información personal se describe en nuestra{' '}
          <Link
            className="text-accent underline underline-offset-4"
            href="/privacy"
          >
            política de privacidad
          </Link>
          , donde puedes consultar las finalidades del tratamiento, los
          proveedores involucrados y tus derechos como titular.
        </p>
        <p>
          La aceptación de estos términos no sustituye las autorizaciones
          específicas de tratamiento de datos personales que puedan ser
          necesarias.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <Typography type="h2">9. Cambios en el servicio</Typography>
        <p>
          LuzVerde puede evolucionar mediante nuevas funcionalidades, mejoras,
          correcciones o cambios en sus condiciones de funcionamiento.
        </p>
        <p>
          Los cambios relevantes de estas condiciones se comunicarán indicando
          su alcance y fecha de vigencia. Cuando corresponda, se solicitará una
          nueva aceptación antes de aplicar las condiciones modificadas.
        </p>
        <p>
          Una modificación de los términos no autoriza por sí sola nuevas
          finalidades de tratamiento de datos personales cuando estas requieran
          una autorización adicional.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <Typography type="h2">
          10. Terminación y restricciones de acceso
        </Typography>
        <p>
          Puedes dejar de utilizar LuzVerde en cualquier momento. Si deseas
          eliminar tu cuenta y tus registros, puedes solicitarlo por correo
          electrónico siguiendo el procedimiento de la política de privacidad.
          Cerrar sesión no elimina tu cuenta.
        </p>
        <p>
          El acceso podrá restringirse cuando exista una causa justificada, como
          un uso ilícito, un incumplimiento de estas condiciones o un riesgo
          para la seguridad de otras cuentas. La restricción deberá ser
          proporcional a la situación que la origina y se informará cuando
          resulte posible y legalmente procedente.
        </p>
        <p>
          La terminación del servicio no extingue tus derechos sobre tus datos
          personales ni las obligaciones legales aplicables al responsable.
        </p>
      </section>

      <section className="flex flex-col gap-3 border-t border-border pt-6">
        <Typography type="h2">11. Contacto y legislación aplicable</Typography>
        <p>
          El prestador del servicio es {provider.name}, persona natural
          domiciliada en {provider.domicile}. Se aplica la legislación
          colombiana, sin perjuicio de las normas imperativas y de los derechos
          que correspondan al usuario.
        </p>
        <p>
          Para soporte, consultas o solicitudes de eliminación de cuenta,
          escribe a{' '}
          <a
            className="break-all text-accent underline underline-offset-4"
            href={`mailto:${provider.email}`}
          >
            {provider.email}
          </a>
          . También puedes consultar los demás datos de contacto en la{' '}
          <Link
            className="text-accent underline underline-offset-4"
            href="/privacy"
          >
            política de privacidad
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
