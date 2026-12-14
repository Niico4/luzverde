## 0. Propósito del documento

Este documento define cómo debe verse, sentirse y comportarse la interfaz de LuzVerde. No es una exploración creativa ni una propuesta visual nueva: es una formalización del sistema observado en los prototipos actuales.

Debe usarse para:

- Diseñar nuevas pantallas sin romper la identidad visual existente.
- Implementar componentes con criterios consistentes.
- Revisar PRs de interfaz y experiencia.
- Dar contexto a futuras IAs o contributors.
- Resolver decisiones de UX cuando haya ambigüedad.
- Evitar que el producto derive hacia una app bancaria fría, una hoja de cálculo o un dashboard financiero sobrecargado.

LuzVerde es una app de finanzas personales enfocada en créditos, cuentas simples, ingresos, recordatorios, categorías y métricas. Su objetivo no es mostrar todos los datos posibles, sino ayudar al usuario a entender qué está pasando con su dinero y qué acción puede tomar ahora.

---

## 1. Principio rector de diseño

LuzVerde debe hacer que el usuario sienta:

```text
Tengo claridad.
Tengo control.
Sé qué hacer después.
No necesito ser experto en finanzas.
```

La experiencia debe organizar información financiera sensible sin juzgar, alarmar ni saturar. El producto acompaña al usuario, no lo presiona.

### 1.1 Atributos de marca del producto

| Atributo   | Traducción en UI                                                                     |
| ---------- | ------------------------------------------------------------------------------------ |
| Claro      | Jerarquía fuerte, montos legibles, estados explícitos.                               |
| Humano     | Microcopy cercano, confirmaciones amables, ausencia de lenguaje técnico innecesario. |
| Sobrio     | Paleta contenida, bajo ruido visual, uso moderado de color.                          |
| Confiable  | Consistencia en montos, estados, fechas y acciones financieras.                      |
| Accionable | Cada card relevante ofrece una acción contextual.                                    |
| Calmado    | Espacio suficiente, fondos blancos, sombras suaves y alertas no agresivas.           |

### 1.2 Lo que LuzVerde no debe ser

LuzVerde no debe parecer:

- Una app bancaria corporativa.
- Una app de trading o inversión.
- Una hoja de cálculo.
- Un sistema contable profesional.
- Un dashboard lleno de KPIs.
- Un producto que castiga visualmente al usuario por deber dinero.

La app debe ser financiera, pero no intimidante; precisa, pero no compleja; moderna, pero no decorativa.

---

## 2. Hallazgos de refinamiento

Durante la revisión del documento y los prototipos se detectaron varios puntos que requerían precisión para que el sistema funcione como un Design System mantenible.

### 2.1 Inconsistencias corregidas

| Tema                      | Problema detectado                                                                                           | Decisión refinada                                                                                    |
| ------------------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| Jerarquía de headings     | La sección de componentes mezclaba niveles `##` y `###`, dificultando navegación del documento.              | Se normaliza la estructura: secciones mayores con `##`, componentes con `###`, subpartes con `####`. |
| Color verde               | Se usaban nombres genéricos como verde primario, verde oscuro y menta sin separar marca, acción y categoría. | Se separan roles: `Brand / Action`, `Credit`, `Simple Account`, `Income`, `Success`.                 |
| Estados financieros       | `Pendiente`, `Por cobrar`, `Para hoy`, `Vencido` y `Activo` podían confundirse como estados equivalentes.    | Se define una taxonomía: estado de entidad, estado temporal, tipo financiero y acción disponible.    |
| Rojo                      | Podía interpretarse como error general.                                                                      | Rojo queda reservado para vencimiento, riesgo o acción destructiva; nunca para decoración.           |
| Amarillo                  | Se usaba como pendiente y hoy.                                                                               | Amarillo/ámbar representa atención próxima o pendiente accionable; no debe comunicar error.          |
| Azul                      | Se observaba en “Para hoy”, pero no estaba claramente definido.                                              | Azul queda como información temporal neutral: obligaciones de hoy o resumen informativo.             |
| Toasts                    | El ejemplo visual oscurece toda la pantalla, lo que puede sentirse modal.                                    | Los toasts no deben bloquear interacción salvo que el sistema requiera confirmación explícita.       |
| Bottom navigation         | La navegación flotante puede tapar contenido inferior.                                                       | Toda lista debe reservar `bottom-safe-space` suficiente para nav + FAB + home indicator.             |
| Inputs                    | Los campos grises con placeholder interno pueden perder claridad si el usuario escribe.                      | Se recomienda label persistente o helper text cuando el campo sea financiero o requerido.            |
| Dinero real vs proyectado | Estaba mencionado, pero no tenía reglas visuales suficientes.                                                | Se definen patrones estrictos de etiquetado y prioridad visual.                                      |

### 2.2 Ambigüedades resueltas a nivel UX

| Ambigüedad                                                | Decisión de diseño                                                                                                                                                                                                                                                              |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| “Cuenta simple · Préstamo” con acción “Registrar ingreso” | Cuando una cuenta simple es **por cobrar**, la acción correcta es `Registrar ingreso` o `Registrar cobro`. Mantener una sola etiqueta por producto. Recomendación: usar `Registrar ingreso` si impacta disponibilidad; usar `Registrar cobro` si se quiere enfatizar la cuenta. |
| “Por cobrar” en ingresos vs cuentas simples               | En ingresos, usar `Por recibir`. En cuentas simples, usar `Por cobrar`. Esto reduce confusión.                                                                                                                                                                                  |
| “Saldo disponible hoy” vs “Saldo proyectado”              | El saldo de hoy comunica dinero actual estimado; el proyectado debe incluir periodo visible y aclarar que es estimación.                                                                                                                                                        |
| “Activo” en crédito                                       | `Activo` es estado de entidad, no estado de urgencia. Debe verse sobrio, no como éxito exagerado.                                                                                                                                                                               |
| “Pendiente”                                               | Puede significar pendiente de pago, pendiente de cobro o pendiente de recepción. Siempre acompañar con contexto.                                                                                                                                                                |
| Gráficos tipo donut                                       | El gráfico resume obligaciones, pero no debe reemplazar los valores textuales. Siempre debe tener leyenda y total central.                                                                                                                                                      |

### 2.3 Reglas que dejaron de ser genéricas

Antes, varias reglas decían “usar claridad”, “evitar saturación” o “usar feedback”. Ahora se traducen en decisiones verificables:

- Una pantalla debe tener **una métrica dominante** y **una acción primaria dominante**.
- Un monto principal siempre debe tener etiqueta, periodo o estado.
- Una acción financiera que afecte saldo, estado o métricas siempre debe confirmar resultado.
- Una card de obligación siempre debe mostrar: tipo, nombre, contexto, monto, fecha y acción.
- Una lista con navegación inferior flotante siempre debe tener padding inferior adicional.
- Un estado visual no puede depender solo del color: debe incluir texto.

---

## 3. Modelo mental del producto

LuzVerde organiza la experiencia alrededor de cuatro preguntas del usuario:

1. **¿Cómo estoy hoy?**  
   Home, saldo disponible, saldo proyectado, resumen general.

2. **¿Qué debo atender?**  
   Obligaciones, vencidas, por vencer, para hoy, créditos y cuentas simples.

3. **¿Qué dinero entra?**  
   Ingresos del mes, próximos ingresos, recurrentes, únicos, por recibir.

4. **¿Cómo organizo mi sistema?**  
   Categorías, notificaciones, perfil y preferencias.

Cada pantalla debe responder principalmente a una de estas preguntas. Cuando una pantalla intenta responder varias al mismo tiempo, debe priorizar visualmente la más urgente.

---

## 4. Principios UX

### 4.1 Claridad antes que densidad

Una pantalla de resumen ayuda a decidir. Una pantalla de detalle ayuda a entender. Una pantalla de acción ayuda a completar.

| Tipo de pantalla | Objetivo                      | Nivel de detalle |
| ---------------- | ----------------------------- | ---------------- |
| Home             | Estado financiero general     | Bajo-medio       |
| Obligaciones     | Priorizar pagos/cobros        | Medio            |
| Detalle          | Entender una entidad y actuar | Alto             |
| Formulario       | Crear o editar sin fricción   | Progresivo       |
| Settings         | Configurar sin complejidad    | Bajo             |

No se deben poner cálculos financieros complejos en pantallas de resumen si no cambian una decisión inmediata.

### 4.2 Jerarquía financiera

Toda pieza financiera debe seguir esta jerarquía:

1. **Nombre o concepto**: qué es.
2. **Estado o tipo**: qué significa financieramente.
3. **Monto**: cuánto impacta.
4. **Fecha**: cuándo importa.
5. **Acción**: qué puede hacer el usuario.
6. **Detalle secundario**: cuota, categoría, entidad, interés, capital, descripción.

Ejemplo correcto:

```text
Crédito · Banco
Banco Bancolombia
Cuota 05 de 24
$250.000 · 30 de junio
[Registrar pago]
```

Ejemplo incorrecto:

```text
Banco Bancolombia
$250.000
05/24
```

El segundo ejemplo no explica si el monto es deuda, cuota, saldo o pago.

### 4.3 Separación entre flujo real y proyectado

Esta es una regla crítica de diseño financiero.

| Concepto   | Significado                                                  | Cómo debe verse                                                                                       |
| ---------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Real       | Ya ocurrió: ingresos recibidos y pagos registrados.          | Etiquetas directas: `Disponible hoy`, `Recibido`, `Pagado`.                                           |
| Proyectado | Aún no ocurre: ingresos esperados y obligaciones pendientes. | Etiquetas con periodo o expectativa: `Saldo proyectado · Septiembre`, `Próximo ingreso`, `Por pagar`. |
| Riesgo     | Algo vencido o que requiere atención.                        | Color semántico + texto explícito: `Vencida`, `hace 2 días`.                                          |

Nunca mostrar un monto proyectado con la misma jerarquía y etiqueta que un monto real. Si ambos aparecen cerca, deben tener etiquetas explícitas.

### 4.4 Fricción mínima en acciones frecuentes

Las acciones frecuentes son:

- Registrar pago.
- Registrar ingreso / cobro.
- Marcar ingreso como recibido.
- Crear crédito, cuenta simple o ingreso.
- Filtrar obligaciones.
- Ver historial.

Reglas:

- La acción debe estar dentro o inmediatamente debajo del contexto financiero.
- No enviar al usuario a una pantalla genérica si la acción puede resolverse con un bottom sheet contextual.
- No pedir datos que el sistema ya conoce.
- No esconder acciones críticas detrás de menús secundarios.

### 4.5 Feedback financiero explícito

Cuando una acción modifica saldo, estado, historial o métricas, la app debe confirmar dos cosas:

1. Qué se hizo.
2. Qué cambió para el usuario.

Ejemplo recomendado:

```text
¡Listo! Pago registrado
Actualizamos la cuota y ajustamos tu saldo disponible.
```

Ejemplo débil:

```text
Operación exitosa.
```

### 4.6 Estados vacíos útiles

Un estado vacío no debe ser decorativo. Debe explicar qué está pasando y ofrecer la siguiente acción cuando aplique.

| Escenario                     | Título                                    | Texto                                                                               | Acción                   |
| ----------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------ |
| Sin créditos                  | `Aún no tienes créditos`                  | `Cuando agregues uno, podrás ver sus cuotas y próximos pagos aquí.`                 | `Crear crédito`          |
| Sin vencidas                  | `Todo está al día`                        | `No tienes obligaciones vencidas en este momento.`                                  | Ninguna o `Ver próximas` |
| Sin ingresos                  | `Aún no tienes ingresos registrados`      | `Agrega ingresos únicos o recurrentes para proyectar tu disponibilidad.`            | `Crear ingreso`          |
| Sin categorías personalizadas | `Tus categorías están listas para crecer` | `Puedes crear una categoría propia cuando las predeterminadas no sean suficientes.` | `Crear categoría`        |

### 4.7 Navegación predecible

La navegación observada usa un patrón mobile-first con bottom navigation flotante, FAB y pantallas de detalle.

Reglas:

- Home debe ser el punto de orientación.
- Obligaciones e Ingresos deben ser destinos principales, no submenús ocultos.
- Settings debe ser simple y no competir con acciones financieras.
- El FAB debe abrir creación contextual o selector de creación.
- Las pantallas de detalle deben tener navegación de regreso visible.
- Los bottom sheets deben poder cerrarse sin guardar cambios.

---

## 5. Taxonomía financiera de interfaz

El producto necesita separar visualmente cuatro conceptos que suelen confundirse.

### 5.1 Tipo de entidad

Define qué clase de objeto financiero es.

| Tipo          | Uso en UI                          |
| ------------- | ---------------------------------- |
| Crédito       | Obligación estructurada en cuotas. |
| Cuenta simple | Obligación directa sin cuotas.     |
| Ingreso       | Dinero esperado o recibido.        |
| Categoría     | Clasificación organizacional.      |

### 5.2 Dirección financiera

Define si el dinero sale o entra.

| Dirección           | Etiqueta recomendada | Uso                                                         |
| ------------------- | -------------------- | ----------------------------------------------------------- |
| Salida              | `Por pagar`          | Créditos y cuentas simples que el usuario debe pagar.       |
| Entrada por cuenta  | `Por cobrar`         | Cuentas simples donde otra persona debe pagarle al usuario. |
| Entrada por ingreso | `Por recibir`        | Ingresos esperados.                                         |
| Entrada confirmada  | `Recibido`           | Ingresos ya marcados como recibidos.                        |

### 5.3 Estado de entidad

Define el ciclo de vida del objeto.

| Estado         | Color recomendado                | Nota UX                                          |
| -------------- | -------------------------------- | ------------------------------------------------ |
| `Activo`       | Verde sobrio                     | Estado normal de crédito; no es éxito final.     |
| `Pendiente`    | Ámbar suave                      | Requiere acción futura, no error.                |
| `Vencido`      | Rojo                             | Requiere atención.                               |
| `Pagado`       | Verde éxito                      | Estado final positivo.                           |
| `Pagado tarde` | Verde oscuro o neutral con texto | No celebrar; mostrar trazabilidad.               |
| `Reprogramado` | Morado/neutral si se incorpora   | Usar solo si existe en UI futura.                |
| `Recibido`     | Verde éxito                      | Ingreso confirmado.                              |
| `Liquidado`    | Gris/neutral                     | Estado final cerrado; no éxito visual exagerado. |

### 5.4 Estado temporal

Define urgencia por fecha.

| Estado temporal     | Color       | Ejemplo                   |
| ------------------- | ----------- | ------------------------- |
| Para hoy            | Azul        | `hoy`, `Para hoy`         |
| Próximo             | Ámbar suave | `Por vencer`, `en 2 días` |
| Vencido             | Rojo        | `hace 2 días`             |
| Futuro sin urgencia | Gris        | `30 abr 2026`             |

### 5.5 Acción disponible

No todos los estados admiten las mismas acciones.

| Contexto                  | Acción primaria                         |
| ------------------------- | --------------------------------------- |
| Cuota pendiente o vencida | `Registrar pago`                        |
| Cuenta simple por pagar   | `Registrar pago`                        |
| Cuenta simple por cobrar  | `Registrar ingreso` o `Registrar cobro` |
| Ingreso pendiente         | `Marcar como recibido`                  |
| Crédito cerrado           | `Ver historial`                         |
| Cuenta pagada             | `Ver historial de pagos`                |

---

## 6. Sistema visual

### 6.1 Dirección visual

El sistema visual actual se basa en:

- Fondo general blanco o casi blanco.
- Cards blancas con borde sutil y sombra baja.
- Radios amplios.
- Iconografía lineal.
- Tipografía tipo sistema iOS/SF Pro.
- Montos grandes y claros.
- Colores semánticos usados con moderación.
- Navegación inferior flotante.
- Bottom sheets con fondo blanco y overlay suave.

La interfaz debe sentirse nativa, limpia y ligera.

### 6.2 Tipografía

Usar una familia de sistema:

```text
font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Segoe UI", sans-serif;
```

#### Escala tipográfica

| Token            | Tamaño |    Peso | Uso                                |
| ---------------- | -----: | ------: | ---------------------------------- |
| `display.amount` |  28–32 | 500/600 | Monto principal en dashboard.      |
| `title.screen`   |  24–28 |     700 | Título de detalle.                 |
| `title.section`  |  16–18 | 500/600 | Secciones: `Próximos ingresos`.    |
| `title.card`     |  15–16 | 600/700 | Nombre principal en card.          |
| `body.default`   |  15–16 |     400 | Descripciones y contenido.         |
| `body.compact`   |  13–14 | 400/500 | Metadatos y textos secundarios.    |
| `caption`        |  11–12 | 400/500 | Badges, fechas, labels auxiliares. |
| `button`         |  14–16 | 500/600 | Botones y CTAs.                    |

#### Reglas tipográficas

- Los montos no deben usar pesos excesivamente pesados; deben ser claros, no agresivos.
- Los nombres de entidades financieras deben tener más peso que los metadatos.
- Los labels financieros (`Saldo pendiente`, `Por pagar`, `Próximo ingreso`) deben ser secundarios pero visibles.
- No usar mayúsculas sostenidas en labels o botones.
- No usar textos menores a 11 px.
- En montos grandes, preferir saltos de línea antes que reducir demasiado el tamaño.

### 6.3 Formato de montos

El MVP usa COP. En interfaz, el formato observado es:

```text
$10.345.000
$999.999.999
$396.533
```

Reglas:

- Usar símbolo `$` sin espacio.
- Usar punto como separador de miles.
- No mostrar decimales en COP salvo que el dominio lo requiera explícitamente.
- Nunca abreviar montos críticos como `$10.3M` en acciones de pago, detalle o confirmaciones.
- En gráficos o resúmenes compactos se puede abreviar solo si existe tooltip o equivalente textual.
- Un monto siempre debe estar acompañado de contexto: `Saldo pendiente`, `Valor de la cuota`, `Por recibir`, etc.

### 6.4 Espaciado

#### Tokens base

| Token       | Valor | Uso                                            |
| ----------- | ----: | ---------------------------------------------- |
| `space.2xs` |     4 | Separación mínima interna.                     |
| `space.xs`  |     8 | Badges, iconos, microseparaciones.             |
| `space.sm`  |    12 | Padding compacto, separación de labels.        |
| `space.md`  |    16 | Margen horizontal base y padding de cards.     |
| `space.lg`  |    24 | Separación entre bloques mayores.              |
| `space.xl`  |    32 | Separación superior en pantallas de detalle.   |
| `space.2xl` | 40–48 | Espacio antes de navegación o bloques finales. |

#### Reglas

- Margen horizontal móvil base: `16px`.
- Padding de card: `16px`.
- Separación entre cards: `12–16px`.
- Separación entre secciones: `20–24px`.
- Separación inferior para listas con bottom nav: mínimo `112px`.
- El contenido nunca debe quedar debajo del FAB o la navegación.

### 6.5 Radios

| Token         | Valor | Uso                                     |
| ------------- | ----: | --------------------------------------- |
| `radius.xs`   |     8 | Badges pequeños.                        |
| `radius.sm`   | 10–12 | Pills, chips, inputs compactos.         |
| `radius.md`   | 14–16 | Cards pequeñas.                         |
| `radius.lg`   | 18–20 | Cards principales e inputs grandes.     |
| `radius.xl`   | 24–28 | Bottom sheets y contenedores flotantes. |
| `radius.full` |   999 | Icon buttons circulares/pills.          |

Regla: la app usa radios amplios para comunicar calma. No usar esquinas cuadradas en componentes principales.

### 6.6 Elevación y bordes

Las sombras deben ser sutiles. LuzVerde no debe verse como una interfaz “pesada”.

| Token           | Uso                                    |
| --------------- | -------------------------------------- |
| `border.subtle` | Cards, inputs, secciones en settings.  |
| `shadow.card`   | Cards financieras.                     |
| `shadow.float`  | Bottom navigation, FAB, bottom sheets. |
| `shadow.none`   | Chips, badges, contenido plano.        |

Recomendación CSS:

```css
--shadow-card:
  0 1px 2px rgba(16, 24, 40, 0.06), 0 1px 3px rgba(16, 24, 40, 0.04);
--shadow-float: 0 8px 24px rgba(16, 24, 40, 0.1);
--border-subtle: 1px solid #eceef1;
```

### 6.7 Iconografía

- Estilo lineal, simple y consistente.
- Stroke recomendado: `1.75–2px`.
- Tamaño base: `20–24px`.
- Icon buttons: área táctil mínima `44x44px`.
- Los iconos financieros deben apoyar el reconocimiento, no sustituir texto.
- No mezclar iconos filled y outline en la misma navegación salvo estado activo.

Uso observado:

- Home.
- Obligaciones.
- Ingresos.
- Settings.
- Notificaciones.
- Filtro.
- Flechas de acción.
- Plus/FAB.

### 6.8 Grid y composición

La app usa layout móvil vertical.

Reglas:

- Base de pantalla: una columna.
- Cards dobles solo cuando ambas tienen peso similar.
- En dos columnas, gap mínimo `12px`.
- No usar tres columnas en móvil para datos financieros.
- Las gráficas deben convivir con resumen textual.
- Evitar alinear montos importantes demasiado cerca del borde.

---

## 7. Sistema de color

### 7.1 Principio cromático

El color en LuzVerde comunica significado. No debe usarse como decoración libre.

Roles principales:

1. Identidad y acción.
2. Categoría financiera.
3. Estado temporal.
4. Riesgo o alerta.
5. Superficie y jerarquía.

### 7.2 Paleta base recomendada

> Los valores son tokens recomendados a partir del comportamiento visual observado. Pueden ajustarse tras extracción exacta desde Figma, pero los roles no deben cambiar.

| Token                  | Hex aproximado    | Uso                                                     |
| ---------------------- | ----------------- | ------------------------------------------------------- |
| `color.brand.primary`  | `#00866A`         | Botones primarios, acción principal.                    |
| `color.brand.dark`     | `#005345`         | Créditos, segmentos principales, énfasis financiero.    |
| `color.brand.mint`     | `#17C3A5`         | Cuentas simples, apoyo positivo, segmentos secundarios. |
| `color.income`         | `#007F6D`         | Montos de ingreso y recibido.                           |
| `color.info`           | `#2D9CDB`         | Para hoy, información temporal neutral.                 |
| `color.warning`        | `#F4B740`         | Pendiente, por vencer, hoy en badge compacto.           |
| `color.danger`         | `#EF3340`         | Vencido, atraso, dot de riesgo.                         |
| `color.success`        | `#16A34A`         | Confirmación positiva y recibido/pagado.                |
| `color.text.primary`   | `#24262D`         | Texto principal.                                        |
| `color.text.secondary` | `#6F727A`         | Metadatos y labels.                                     |
| `color.text.tertiary`  | `#9A9DA5`         | Información auxiliar.                                   |
| `color.surface.base`   | `#FFFFFF`         | Fondo principal.                                        |
| `color.surface.subtle` | `#F7F7F8`         | Pills, campos, nav flotante.                            |
| `color.surface.input`  | `#F0F0F2`         | Inputs.                                                 |
| `color.border.subtle`  | `#E8E9EC`         | Divisores y bordes.                                     |
| `color.overlay`        | `rgba(0,0,0,.25)` | Fondo detrás de bottom sheets/modales.                  |

### 7.3 Reglas de uso semántico

#### Verde / brand

Usar para:

- Botón primario.
- Acciones principales positivas o neutrales.
- Indicadores de avance financiero saludable.
- Segmentos de créditos o ingresos cuando corresponda.

No usar para:

- Todos los montos por defecto.
- Estados que no sean positivos o de marca.
- Decoración sin significado.

#### Rojo / danger

Usar solo para:

- Vencido.
- Atrasado.
- Acción destructiva.
- Error de validación.

No usar para:

- Notificaciones neutrales.
- Elementos decorativos.
- Estados pendientes no vencidos.

#### Ámbar / warning

Usar para:

- Pendiente.
- Por vencer.
- Atención próxima.
- Badge `hoy` cuando funciona como recordatorio accionable.

No usar para:

- Errores críticos.
- Éxito.
- Categorías permanentes sin urgencia.

#### Azul / info

Usar para:

- `Para hoy` como estado informativo.
- Resúmenes neutrales.
- Métricas que requieren atención pero no riesgo.

No usar para:

- Acciones primarias.
- Estados de deuda vencida.

#### Grises

Usar para:

- Texto secundario.
- Superficies suaves.
- Estados cerrados o inactivos.
- Divisores.

No usar grises demasiado claros para información financiera crítica.

### 7.4 Color por entidad financiera

| Entidad         | Color principal                | Notas                                               |
| --------------- | ------------------------------ | --------------------------------------------------- |
| Créditos        | Verde oscuro                   | Comunica obligación estructurada y peso financiero. |
| Cuentas simples | Menta/turquesa                 | Comunica flexibilidad y movimiento directo.         |
| Ingresos        | Verde/teal                     | Comunica entrada de dinero.                         |
| Vencidas        | Rojo                           | Prioridad temporal, no categoría.                   |
| Para hoy        | Azul o ámbar según contexto    | Azul para resumen, ámbar para badge accionable.     |
| Por cobrar      | Verde/teal con texto explícito | No confundir con ingreso recurrente.                |

### 7.5 Contraste

- Texto principal debe tener contraste mínimo AA.
- Badges con fondos suaves deben usar texto suficientemente oscuro.
- No usar amarillo con texto blanco en componentes pequeños.
- Rojo debe ir acompañado de texto o icono, no solo color.
- Gráficos deben tener leyenda textual.

---

## 8. Componentes UI

### 8.1 App Header

#### Propósito

Orientar al usuario, mostrar identidad básica y dar acceso a notificaciones.

#### Estructura

- Avatar circular a la izquierda.
- Saludo breve y nombre.
- Botón de notificaciones a la derecha.
- Dot rojo cuando hay notificaciones no leídas o alertas.

#### Reglas

- El saludo no debe competir con la métrica principal.
- El nombre puede truncarse si es largo.
- El botón de notificaciones debe tener área táctil mínima `44x44px`.
- El dot rojo debe indicar novedad real, no decoración.

---

### 8.2 Cards financieras

#### Propósito

Agrupar información financiera accionable o resumida.

#### Anatomía base

```text
[Tipo / metadata]        [Badge opcional]
Título principal
Descripción / contexto
Monto + fecha
Divider opcional
Acción contextual        Flecha
```

#### Estilo

- Fondo blanco.
- Borde sutil.
- Radius `16–20px`.
- Padding `16px`.
- Sombra baja.
- Separación vertical `12–16px`.

#### Reglas

- Una card debe tener un propósito claro: resumir, priorizar o permitir acción.
- No mezclar dos acciones primarias dentro de la misma card.
- Si la card representa una obligación urgente, puede usar barra lateral de estado.
- Si la card es meramente informativa, no debe parecer presionable salvo que navegue.
- Una card accionable debe tener affordance: flecha, botón o CTA textual.

#### Errores comunes

- Card con monto sin contexto.
- Card con badge de color sin texto.
- Card con acción desconectada del estado.
- Card demasiado alta para información secundaria.
- Card con más de 2 niveles de énfasis visual.

---

### 8.3 Card de saldo principal

#### Propósito

Mostrar el estado financiero más importante de la pantalla.

Ejemplos:

- `Saldo disponible hoy`.
- `Ingresos del mes`.
- `Total por pagar`.

#### Reglas

- Debe aparecer cerca del inicio de la pantalla.
- Debe tener un único monto dominante.
- Debe explicar periodo o base de cálculo.
- Si incluye proyección, debe estar visualmente subordinada.
- No incluir más de 3 datos secundarios.

#### Patrón recomendado

```text
Saldo disponible hoy
$999.999.999
────────────────────
Saldo proyectado · Septiembre
$1.234.567
```

---

### 8.4 Cards comparativas

#### Propósito

Comparar categorías o grupos financieros relacionados.

Ejemplos observados:

- Créditos vs cuentas simples.
- Recurrentes vs únicos.

#### Reglas

- Máximo 2 columnas en móvil.
- Ambas cards deben tener la misma altura cuando estén juntas.
- Los títulos deben ser comparables.
- No mezclar métricas con distinta naturaleza sin aclaración.

---

### 8.5 Cards de obligación

#### Propósito

Mostrar una obligación pagable, cobrable o vencida con acción directa.

#### Elementos obligatorios

- Tipo: `Crédito`, `Cuenta simple`.
- Clasificación o entidad: banco, persona, categoría.
- Nombre principal.
- Estado/contexto: cuota, por cobrar, por pagar.
- Monto.
- Fecha o estado temporal.
- Acción.

#### Indicadores visuales

| Indicador             | Uso                               |
| --------------------- | --------------------------------- |
| Barra roja izquierda  | Obligación vencida.               |
| Barra ámbar izquierda | Obligación para hoy o por vencer. |
| Badge `hace X días`   | Atraso.                           |
| Badge `hoy`           | Vence hoy.                        |
| Flecha                | Acción directa o navegación.      |

#### Reglas

- La barra lateral no debe usarse en cards neutrales.
- `Registrar pago` solo cuando se paga una salida de dinero.
- `Registrar ingreso`/`Registrar cobro` solo cuando entra dinero por cuenta simple.
- Las obligaciones vencidas deben priorizarse sobre próximas.
- No ocultar fecha y monto detrás de un tap.

---

### 8.6 Detail Header

#### Propósito

Presentar una entidad financiera con suficiente contexto antes de mostrar acciones.

#### Estructura

```text
[Back]
Título de entidad
Estado · contraparte · categoría
Descripción
Divider
Datos clave
Monto principal
```

#### Reglas

- El estado debe ir al inicio de la línea secundaria.
- La descripción debe ser breve y humana.
- Los datos clave deben escanearse rápido.
- El monto principal de detalle debe tener label.
- No poner la acción primaria antes de que el usuario entienda qué está pagando o cobrando.

---

### 8.7 Detail Payment Card

#### Propósito

Presentar la siguiente acción financiera relevante dentro de una entidad.

Ejemplo:

```text
Cuota 03/24                         Pendiente
Vence: 30 mar 2026
Interés        Capital       Saldo tras pago
$140.040       $256.493      $6.745.510
Valor de la cuota
$396.533
[Registrar pago]
[Ver historial de cuotas]
```

#### Reglas

- El valor a pagar debe ser más visible que interés/capital.
- El CTA primario debe ocupar ancho completo cuando es la acción principal.
- El historial es secundario.
- No permitir registrar pagos parciales de cuotas de crédito.
- Si la cuota no es pagable por reglas cronológicas, explicar por qué.

---

### 8.8 Botones

#### Botón primario

Uso:

- Continuar.
- Registrar pago.
- Marcar como recibido.
- Crear nueva categoría.
- Confirmar acción principal.

Estilo:

- Fondo `color.brand.primary`.
- Texto blanco.
- Radius `8–10px` en botones dentro de cards; `10–12px` en forms.
- Altura mínima `44–48px`.
- Peso 500/600.

Estados:

| Estado   | Comportamiento                                                   |
| -------- | ---------------------------------------------------------------- |
| Default  | Acción disponible.                                               |
| Pressed  | Ligero scale o darken.                                           |
| Disabled | Fondo gris suave, texto gris, no sombra.                         |
| Loading  | Spinner + texto si tarda más de 500 ms.                          |
| Success  | Confirmación externa; no convertir el botón en éxito permanente. |

#### Botón secundario

Uso:

- Cancelar.
- Cerrar.
- Ver historial.
- Editar perfil.

Estilo:

- Texto oscuro o superficie gris suave.
- Sin competir con primario.
- Altura mínima `40–44px`.

#### Botón destructivo

Uso:

- Cerrar sesión.
- Eliminar entidad permitida.
- Desactivar o remover.

Reglas:

- Usar rojo suave o texto rojo.
- Requiere confirmación cuando afecta datos.
- No usar en la misma jerarquía visual que el CTA primario financiero.

---

### 8.9 Inputs y formularios

#### Propósito

Capturar información financiera con mínima fricción y máxima claridad.

#### Estilo observado

- Campos con fondo gris claro.
- Radius amplio.
- Label/placeholder interno.
- Asterisco para requerido.
- Selects con chevron.
- CTA primario al final.

#### Reglas refinadas

- Campos financieros deben mantener label visible o helper text cuando hay valor escrito.
- Los placeholders no reemplazan labels en datos críticos.
- Los requeridos se marcan con `*`, pero el error debe explicar qué falta.
- Agrupar formularios largos en pasos.
- No pedir datos técnicos de amortización con lenguaje bancario si puede traducirse.
- Usar ejemplos reales: `Ej: Crédito moto`, `Ej: Salario`, `Ej: Préstamo Juanito`.

#### Estados

| Estado   | Reglas                                          |
| -------- | ----------------------------------------------- |
| Default  | Fondo suave, texto placeholder secundario.      |
| Focus    | Borde o sombra sutil con brand.                 |
| Filled   | Label persistente, texto principal.             |
| Error    | Borde rojo + mensaje debajo.                    |
| Disabled | Fondo gris, texto atenuado, explicar si aplica. |

#### Error de input

```text
Ingresa un monto válido mayor a $0.
```

No usar:

```text
Invalid amount.
```

---

### 8.10 Bottom Sheets

#### Propósito

Crear, editar o configurar sin abandonar el contexto principal.

#### Anatomía

```text
Overlay suave
Sheet con radius superior
Handle
Título
Descripción breve
Formulario / lista
CTA primario
Acción secundaria
Safe area inferior
```

#### Reglas

- Usar para formularios cortos o decisiones contextuales.
- No usar para flujos muy largos sin pasos.
- Debe cerrar con `Cancelar`, gesto descendente o botón explícito si la plataforma lo permite.
- Debe preservar datos si el usuario cierra accidentalmente solo cuando el flujo sea largo o crítico.
- El overlay no debe sentirse punitivo; opacidad moderada.

---

### 8.11 Modales y confirmaciones

Usar confirmación cuando:

- La acción es irreversible.
- La acción afecta métricas históricas.
- La acción cambia saldo, estado o trazabilidad.
- El usuario puede estar confundiendo una acción similar.

Ejemplos:

- Liquidar crédito.
- Editar ingreso recibido.
- Eliminar categoría personalizada.
- Cerrar sesión.

Patrón:

```text
Título claro
Consecuencia concreta
[Acción principal]
[Cancelar]
```

Evitar confirmaciones para acciones reversibles o de bajo impacto.

---

### 8.12 Tabs, chips y filtros

#### Tipos observados

- Tabs de estado: `Todas`, `Hoy`, `Vencidos`, `Por vencer`.
- Tabs de tipo: `Todos`, `Créditos`, `Por cobrar`, `Por pagar`.
- Tabs de ingresos: `Todos`, `Recurrentes`, `Únicos`.
- Botón de filtro con icono.

#### Reglas

- Tab activo usa fondo gris suave y texto oscuro.
- Tabs inactivos usan texto secundario.
- No usar color fuerte para tab activo salvo que sea necesario.
- Los filtros deben mantener el contexto visible.
- Si un tab tiene conteo, el conteo debe actualizarse con el filtro real.
- No mezclar tipo de entidad y estado temporal en la misma fila si complica lectura.

---

### 8.13 Bottom Navigation

#### Propósito

Dar acceso persistente a las secciones principales.

#### Estructura observada

- Contenedor flotante tipo pill.
- Iconos: Home, Obligaciones, Ingresos, Settings.
- Estado activo con círculo oscuro.
- FAB separado a la derecha.

#### Reglas

- Máximo 4 destinos principales + FAB.
- El icono activo debe ser inequívoco.
- No usar labels si el diseño actual mantiene solo iconos, pero considerar labels para accesibilidad.
- El FAB no debe reemplazar navegación.
- Reservar espacio inferior para no tapar contenido.
- En pantallas de detalle, la bottom nav puede permanecer si no interfiere con el foco; si la acción principal está abajo, evaluar ocultarla.

---

### 8.14 FAB

#### Propósito

Crear una nueva entidad financiera o abrir un menú de creación.

#### Reglas

- Debe ser un círculo separado visualmente de la nav.
- Icono `+` centrado.
- No debe tapar CTAs ni cards.
- Al tocar, debe abrir opciones claras si hay múltiples entidades:

```text
Nuevo crédito
Nueva cuenta simple
Nuevo ingreso
```

- Si el usuario está en Ingresos, puede priorizar `Nuevo ingreso`, pero debe mantener acceso al resto si el FAB es global.

---

### 8.15 Toasts / Alerts

#### Propósito

Confirmar acciones o comunicar información breve.

#### Tipos

| Tipo    | Uso                                                     |
| ------- | ------------------------------------------------------- |
| Success | Pago registrado, ingreso actualizado, categoría creada. |
| Info    | Cambio guardado, recordatorio configurado.              |
| Warning | Acción no disponible por regla de negocio.              |
| Error   | Fallo de validación o guardado.                         |

#### Reglas

- Duración: `3–5s`.
- Deben aparecer arriba o en zona visible sin tapar CTA crítico.
- No bloquear interacción salvo error crítico.
- Deben poder cerrarse.
- Texto máximo: título + una línea explicativa.
- Cuando afecten saldo o métricas, mencionar el efecto.

Ejemplo:

```text
¡Listo! Ingreso actualizado
Ya guardamos los cambios y tu disponible se ajustó.
```

---

### 8.16 Badges y pills

#### Propósito

Comunicar estado compacto.

#### Ejemplos

- `Pendiente`
- `Por recibir`
- `hoy`
- `hace 2 días`
- `en 10 días`
- `10 activos`

#### Reglas

- Radius full.
- Padding horizontal `8–10px`.
- Altura mínima `24px`.
- Texto 11–12 px.
- Color + texto explícito.
- No usar badges para información larga.
- No usar más de 2 badges en una card móvil.

---

### 8.17 Indicadores financieros y gráficos

#### Donut chart

Uso: distribución de obligaciones por tipo.

Reglas:

- Total central obligatorio.
- Leyenda textual obligatoria.
- Máximo 3 segmentos en móvil.
- No usar si los segmentos son demasiado similares o pequeños para interpretarse.
- No depender solo del color.

#### Barras de progreso

Uso: proporción de ingresos recurrentes/únicos o progreso financiero.

Reglas:

- Debe tener valores a ambos lados o debajo.
- La barra no reemplaza montos.
- No usar múltiples barras en una card compacta si no hay espacio.

---

### 8.18 Settings y categorías

#### Settings

Debe sentirse tranquilo y administrativo, no financiero pesado.

Reglas:

- Perfil centrado.
- Preferencias en grupos simples.
- Toggles claros.
- Acciones de cuenta agrupadas.
- Cerrar sesión separado y con estilo destructivo suave.

#### Categorías

Reglas:

- Cada categoría muestra nombre, tipo y cantidad de elementos.
- Usar navegación con flecha circular.
- No saturar con iconos o colores por categoría si aún no existe un sistema formal.
- `Crear nueva categoría` debe ser acción primaria.
- `Cerrar` debe ser secundario.

---

## 9. Motion & Animations

### 9.1 Principios

El motion de LuzVerde debe comunicar continuidad, feedback y calma. No debe sentirse lúdico ni excesivo.

### 9.2 Duraciones

| Interacción              |   Duración |
| ------------------------ | ---------: |
| Tap feedback             |  80–120 ms |
| Cambio de tab            | 150–200 ms |
| Entrada de toast         | 180–240 ms |
| Bottom sheet             | 250–320 ms |
| Transición de pantalla   | 220–300 ms |
| Actualización de gráfico | 300–500 ms |

### 9.3 Easing

Usar curvas suaves tipo iOS:

```text
ease-out para entradas
ease-in para salidas
ease-in-out para transiciones
```

### 9.4 Cuándo animar

Animar:

- Apertura/cierre de bottom sheets.
- Cambio de tab.
- Feedback de botón.
- Aparición de toast.
- Actualización de valores después de acción.
- Entrada suave de cards al cargar.

### 9.5 Cuándo no animar

No animar:

- Montos críticos de forma que dificulten lectura.
- Estados vencidos de manera alarmista.
- Cada scroll item individualmente si genera ruido.
- Acciones financieras irreversibles sin confirmación.
- Alertas con rebotes o vibración visual excesiva.

### 9.6 Accesibilidad de motion

Si el usuario reduce movimiento:

- Reemplazar slides por fades rápidos.
- Evitar animaciones de conteo en montos.
- Mantener feedback con cambios de opacidad o estado.

---

## 10. UX Writing

### 10.1 Tono

El tono de LuzVerde es:

- Claro.
- Humano.
- Cercano.
- Profesional.
- Tranquilo.
- No técnico.
- No alarmista.

La app debe hablar como una herramienta financiera amable, no como un banco ni como un amigo demasiado informal.

### 10.2 Principios de escritura

1. Explicar consecuencias, no procesos internos.
2. Usar verbos de acción.
3. Evitar jerga contable.
4. Nombrar estados con palabras del usuario.
5. No culpar al usuario por atrasos.
6. Ser breve en cards y más explicativo en confirmaciones.
7. Mantener consistencia entre etiquetas.

### 10.3 Vocabulario recomendado

| Usar                       | Evitar                               |
| -------------------------- | ------------------------------------ |
| `Registrar pago`           | `Procesar egreso`                    |
| `Marcar como recibido`     | `Confirmar entrada financiera`       |
| `Saldo pendiente`          | `Balance remanente`                  |
| `Por recibir`              | `Ingreso proyectado entrante`        |
| `Por cobrar`               | `Activo exigible`                    |
| `Vencida`                  | `Mora crítica`                       |
| `Reprogramación`           | `Refinanciación` cuando no aplica    |
| `Ya guardamos los cambios` | `Transacción ejecutada exitosamente` |

### 10.4 Acciones

| Contexto               | CTA recomendado                                      |
| ---------------------- | ---------------------------------------------------- |
| Cuota de crédito       | `Registrar pago`                                     |
| Cuenta por pagar       | `Registrar pago`                                     |
| Cuenta por cobrar      | `Registrar ingreso` o `Registrar cobro`              |
| Ingreso esperado       | `Marcar como recibido`                               |
| Formulario de creación | `Continuar` o `Crear` según paso                     |
| Historial              | `Ver historial de pagos` / `Ver historial de cuotas` |
| Categoría              | `Crear nueva categoría`                              |

Decisión recomendada: si el producto usa `Registrar ingreso` para cuentas por cobrar, mantenerlo en toda la app. No alternar con `Registrar cobro` sin una decisión formal.

### 10.5 Mensajes positivos

Buenos ejemplos:

```text
¡Listo! Pago registrado
Actualizamos la cuota y tu saldo disponible.
```

```text
¡Listo! Ingreso actualizado
Ya guardamos los cambios y tu disponible se ajustó.
```

```text
Categoría creada
Ya puedes usarla para organizar tus movimientos.
```

Evitar:

```text
Operación completada exitosamente.
```

### 10.6 Mensajes de error

Los errores deben decir qué pasó y cómo resolverlo.

| Caso                           | Mensaje recomendado                                                      |
| ------------------------------ | ------------------------------------------------------------------------ |
| Monto inválido                 | `Ingresa un monto mayor a $0.`                                           |
| Pago mayor al saldo            | `El pago no puede ser mayor al saldo pendiente.`                         |
| Cuota no cronológica           | `Primero debes pagar las cuotas anteriores.`                             |
| Categoría duplicada            | `Ya tienes una categoría con ese nombre para este tipo.`                 |
| Sin conexión en acción crítica | `No pudimos guardar el cambio. Revisa tu conexión e inténtalo de nuevo.` |
| Error genérico                 | `No pudimos completar la acción. Inténtalo nuevamente.`                  |

No usar códigos técnicos ni exponer detalles internos.

### 10.7 Confirmaciones críticas

#### Pago irreversible

```text
¿Registrar este pago?
Después de guardarlo no podrás editarlo ni eliminarlo, porque hará parte de tu historial financiero.
```

#### Editar ingreso recibido

```text
¿Actualizar este ingreso?
Este ingreso ya fue marcado como recibido. Si lo cambias, también se ajustarán tus métricas.
```

#### Liquidar crédito

```text
¿Liquidar este crédito?
Registraremos el pago de liquidación y cerraremos el crédito conservando su historial.
```

### 10.8 Fechas y tiempos

Reglas:

- Usar `hoy` para fechas del día actual.
- Usar `mañana` solo si el contexto es cercano y claro.
- Usar `hace X días` para vencidas.
- Usar `en X días` para próximas.
- En detalles, usar fecha completa abreviada: `30 mar 2026`.
- En cards, usar fecha compacta: `30/05` o `30 de junio` según espacio.

---

## 11. Layouts & Responsiveness

### 11.1 Base mobile

El diseño actual está optimizado para móviles tipo iPhone moderno.

Reglas base:

- Ancho objetivo: `360–430px`.
- Margen horizontal: `16px`.
- Contenido superior respeta safe area.
- Bottom nav y FAB flotan sobre contenido.
- Las listas tienen padding inferior extendido.

### 11.2 Estructura base de pantalla

```text
Safe area top
Header / Back
Métrica o título principal
Resumen / filtros
Lista o detalle
Espacio inferior seguro
Bottom nav + FAB
Home indicator
```

### 11.3 Safe areas

- Nunca colocar texto crítico bajo Dynamic Island/notch.
- Back button debe tener zona táctil suficiente.
- Bottom sheets deben respetar home indicator.
- FAB no debe acercarse demasiado al borde inferior.

### 11.4 Scroll

- Las listas de obligaciones e ingresos deben scrollar debajo del header.
- Los filtros pueden permanecer arriba si la pantalla es densa, pero no es obligatorio en MVP.
- Evitar scroll horizontal para información financiera crítica.
- Si hay muchas cards, priorizar orden por urgencia/fecha.

### 11.5 Pantallas grandes futuras

En tablets o desktop futuro:

- No escalar cards hasta ocupar anchos enormes.
- Usar columnas máximas controladas.
- Mantener línea de lectura corta para descripciones.
- Dashboard puede usar layout 2 columnas, pero el modelo mental debe seguir siendo simple.

---

## 12. Accesibilidad

### 12.1 Principios

Accesibilidad en LuzVerde significa que el usuario puede entender su situación financiera incluso bajo estrés, baja visión, fatiga o poca experiencia financiera.

### 12.2 Contraste

- Texto principal AA mínimo.
- Montos y fechas críticas con contraste alto.
- Badges con texto legible.
- No usar solo color para estados.

### 12.3 Tamaños táctiles

- Mínimo recomendado: `44x44px`.
- FAB: `52–56px`.
- Icon buttons: `44px`.
- Tabs: altura mínima `32–36px`.
- Botones principales: `44–48px`.

### 12.4 Screen readers

Los elementos financieros deben tener labels completos.

Ejemplos:

```text
Saldo disponible hoy: 999 millones 999 mil 999 pesos.
```

```text
Crédito Banco Bancolombia. Cuota 5 de 24. Valor 250 mil pesos. Vence el 30 de junio. Acción: registrar pago.
```

No leer solo:

```text
250000, 30/05, botón.
```

### 12.5 Legibilidad financiera

- No esconder explicación de saldos proyectados.
- No mezclar montos sin labels.
- Permitir que el usuario entienda si un monto es por pagar, por cobrar o recibido.
- Evitar abreviaturas técnicas.

---

## 13. Patrones por pantalla

### 13.1 Home

#### Objetivo

Responder: “¿Cómo estoy hoy?”

#### Componentes

- Header con saludo y notificaciones.
- Card de saldo disponible.
- Saldo proyectado.
- Cards comparativas de créditos y cuentas simples.
- Sección de obligaciones pendientes.
- Tabs rápidos.
- Cards de obligación.
- Bottom nav + FAB.

#### Reglas

- La métrica principal debe ser `Saldo disponible hoy`.
- El saldo proyectado debe tener periodo.
- Las obligaciones se ordenan por urgencia.
- No mostrar demasiadas cards antes de que el usuario vea acciones.

### 13.2 Obligaciones financieras

#### Objetivo

Responder: “¿Qué debo atender?”

#### Componentes

- Header.
- Donut chart con total por pagar.
- Cards de resumen: para hoy, vencidas, por cobrar.
- Filtros por tipo/estado.
- Cards de obligación.

#### Reglas

- Donut siempre con total y leyenda.
- Vencidas deben ser visibles y filtrables.
- Por cobrar no debe mezclarse visualmente con por pagar sin etiqueta.
- El filtro no debe ocultar la urgencia sin indicar estado activo.

### 13.3 Detalle de crédito

#### Objetivo

Responder: “¿Qué crédito es, cuánto falta y qué cuota debo pagar?”

#### Componentes

- Back.
- Título.
- Estado + entidad + categoría.
- Descripción.
- Datos clave.
- Saldo pendiente.
- Card de cuota actual.
- CTA `Registrar pago`.
- Historial de cuotas.

#### Reglas

- No ocultar cuota actual.
- Explicar si el pago no está disponible por orden cronológico.
- Diferenciar saldo pendiente de valor de cuota.
- Historial siempre secundario a la acción actual.

### 13.4 Nuevo crédito

#### Objetivo

Crear crédito sin abrumar.

#### Componentes

- Bottom sheet.
- Título humano.
- Descripción breve.
- Inputs.
- Selects.
- CTA `Continuar`.
- Acción `Cancelar`.

#### Reglas

- Formularios largos deben dividirse en pasos.
- Los campos requeridos deben ser evidentes.
- Usar ejemplos reales.
- Validar antes de avanzar.
- No mostrar cálculos de cuotas hasta que existan datos suficientes.

### 13.5 Detalle de cuenta simple

#### Objetivo

Responder: “¿Qué cuenta es, cuánto falta y qué puedo hacer?”

#### Componentes

- Back.
- Título.
- Estado + dirección financiera + contraparte + categoría.
- Descripción.
- Datos clave.
- Card de reprogramación o saldo pendiente.
- CTA contextual.
- Historial de pagos.

#### Reglas

- Si es por cobrar, la acción debe comunicar entrada de dinero.
- Si está reprogramada, mostrar fecha original y nueva fecha.
- No perder motivo de reprogramación si existe.

### 13.6 Ingresos

#### Objetivo

Responder: “¿Qué dinero entra y cuándo?”

#### Componentes

- Header.
- Card `Ingresos del mes`.
- Desglose recurrentes/únicos.
- Resumen rápido.
- Próximos ingresos.
- Tabs.
- Cards de ingreso.

#### Reglas

- `Marcar como recibido` debe ser acción primaria de ingreso pendiente.
- Montos de ingreso pueden usar verde, pero no todos deben competir con el total.
- Distinguir `Recurrente` y `Único`.
- Mostrar fecha próxima con claridad.

### 13.7 Settings

#### Objetivo

Gestionar preferencias sin complejidad.

#### Componentes

- Perfil.
- Botón editar perfil.
- Preferencias de notificación.
- Cuenta.
- Gestión de categorías.
- Método de inicio.
- Reportar problema.
- Cerrar sesión.

#### Reglas

- No mezclar métricas financieras en settings.
- Toggles deben indicar estado real.
- Cerrar sesión debe estar separado visualmente.

---

## 14. Anti-patterns

### 14.1 Visuales

No hacer:

- Usar fondos oscuros principales sin rediseñar contraste completo.
- Usar gradientes llamativos en cards financieras.
- Usar rojo para decorar.
- Usar verde en todos los montos.
- Añadir sombras fuertes tipo material pesado.
- Usar bordes gruesos en cards.
- Mezclar iconografía outline y filled sin regla.
- Poner tres columnas de datos financieros en móvil.

### 14.2 UX

No hacer:

- Ocultar `Registrar pago` en menús secundarios.
- Pedir confirmaciones para todo.
- No confirmar acciones que afectan saldo.
- Mezclar dinero real y proyectado sin etiqueta.
- Mostrar gráficos sin valores textuales.
- Dejar que bottom nav tape contenido.
- Crear nuevas variantes de card para cada pantalla sin necesidad.

### 14.3 Writing

No hacer:

- Usar jerga bancaria innecesaria.
- Culpar al usuario por vencimientos.
- Usar mensajes genéricos como `Error 400`.
- Decir `transacción` cuando se puede decir `pago` o `ingreso`.
- Alternar etiquetas para la misma acción.

### 14.4 Producto financiero

No hacer:

- Permitir acciones visuales que contradigan reglas de dominio.
- Mostrar pagos como editables si son inmutables.
- Mostrar cuotas futuras como pagables si hay cuotas anteriores pendientes.
- Mostrar una categoría eliminable si está en uso.
- Mostrar saldo proyectado como saldo real.
- Ocultar impacto de una acción financiera irreversible.

---

## 15. Design tokens sugeridos

```css
:root {
  /* Brand */
  --color-brand-primary: #00866a;
  --color-brand-dark: #005345;
  --color-brand-mint: #17c3a5;

  /* Semantic */
  --color-success: #16a34a;
  --color-info: #2d9cdb;
  --color-warning: #f4b740;
  --color-danger: #ef3340;

  /* Text */
  --color-text-primary: #24262d;
  --color-text-secondary: #6f727a;
  --color-text-tertiary: #9a9da5;

  /* Surface */
  --color-surface-base: #ffffff;
  --color-surface-subtle: #f7f7f8;
  --color-surface-input: #f0f0f2;
  --color-border-subtle: #e8e9ec;

  /* Spacing */
  --space-2xs: 4px;
  --space-xs: 8px;
  --space-sm: 12px;
  --space-md: 16px;
  --space-lg: 24px;
  --space-xl: 32px;
  --space-2xl: 48px;

  /* Radius */
  --radius-xs: 8px;
  --radius-sm: 12px;
  --radius-md: 16px;
  --radius-lg: 20px;
  --radius-xl: 28px;
  --radius-full: 999px;

  /* Elevation */
  --shadow-card:
    0 1px 2px rgba(16, 24, 40, 0.06), 0 1px 3px rgba(16, 24, 40, 0.04);
  --shadow-float: 0 8px 24px rgba(16, 24, 40, 0.1);

  /* Layout */
  --screen-padding-x: 16px;
  --bottom-nav-safe-space: 112px;
}
```

---

## 16. Checklist de revisión para nuevas pantallas

### Claridad

- [ ] La pantalla responde una pregunta principal.
- [ ] Hay una métrica o acción dominante.
- [ ] Todo monto importante tiene contexto.
- [ ] Se diferencia dinero real vs proyectado.
- [ ] Los estados son legibles sin depender solo del color.

### Consistencia visual

- [ ] Usa tokens existentes.
- [ ] Respeta padding, radius y sombra de cards.
- [ ] No introduce una variante innecesaria.
- [ ] El color tiene significado semántico.
- [ ] La bottom nav/FAB no tapa contenido.

### UX financiera

- [ ] La acción permitida respeta reglas de negocio.
- [ ] Las acciones irreversibles tienen confirmación.
- [ ] Las acciones que afectan saldo tienen feedback.
- [ ] No se mezclan pagos realizados con obligaciones pendientes.
- [ ] La trazabilidad no se oculta.

### Accesibilidad

- [ ] Targets táctiles mínimo 44px.
- [ ] Contraste suficiente.
- [ ] Gráficos con texto equivalente.
- [ ] Labels comprensibles para screen reader.
- [ ] El usuario puede entender la pantalla bajo estrés.

### Writing

- [ ] El tono es humano y claro.
- [ ] No hay jerga técnica innecesaria.
- [ ] Los errores explican solución.
- [ ] Las confirmaciones explican consecuencia.
- [ ] Las etiquetas son consistentes en toda la app.

---

## 17. Reglas para futuras IAs y contributors

Cuando una IA, diseñador o developer proponga cambios de UI para LuzVerde, debe seguir estas reglas:

1. No inventar componentes si un patrón existente resuelve el caso.
2. No cambiar el rol semántico de colores sin decisión de sistema.
3. No mezclar `Por cobrar`, `Por recibir` y `Recibido`.
4. No usar verde como decoración universal.
5. No usar rojo salvo vencimiento, error o acción destructiva.
6. No mostrar saldo proyectado como saldo real.
7. No convertir la app en dashboard contable.
8. No ocultar acciones frecuentes detrás de menús.
9. No proponer acciones que contradigan reglas financieras.
10. No usar lenguaje de backend en UI.
11. Mantener mobile-first.
12. Mantener calma emocional.
13. Confirmar acciones financieras irreversibles.
14. Dar feedback cuando cambien saldo, estado o métricas.
15. Proteger la trazabilidad como parte de la confianza del producto.

---

## 18. Criterio final de calidad

Una pantalla de LuzVerde está lista cuando el usuario puede decir:

```text
Sé qué estoy viendo.
Sé cuánto importa.
Sé si es real o proyectado.
Sé qué acción puedo tomar.
No me siento abrumado.
Confío en que mi información está ordenada.
```

Ese es el estándar de diseño del producto.
