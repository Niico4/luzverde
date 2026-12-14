# Páginas públicas: revisión previa al lanzamiento

Los textos en `/privacy` y `/terms` tienen versión 1, aún sin vigencia asignada.
Los enlaces en los formularios informan; no constituyen una autorización.

## Fuentes y alcance

- [Ley 1581 de 2012, Gestor Normativo de Función Pública](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981):
  arts. 4, 8–12, 14–18 y 26 (principios, derechos, autorización e información,
  consultas y reclamos, deberes y transferencias).
- [Decreto 1074 de 2015, Gestor Normativo](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=76608):
  libro 2, parte 2, título 2, capítulo 25; secciones 2–5 (prueba de autorización,
  límites temporales, contenido y comunicación de la política, derechos y transmisiones).
  [Decreto 1377 de 2013](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=53646):
  antecedente compilado, útil para contrastar las definiciones.
- Base técnica: acciones de registro y OAuth, callback y cookies de recuperación;
  migraciones de perfiles, RLS, pagos, entregas y feedback; plantillas de correo,
  `src/modules/feedback/dispatch.ts`, `docs/FEEDBACK_OPERATIONS.md` y
  `docs/REMINDER_OPERATIONS.md`. La app usa SMTP configurable; el repositorio no
  certifica qué proveedor ni región se contrataron para producción.

## Operación y decisiones pendientes

Ver [consentimiento, bajas y respaldos](LEGAL_OPERATIONS.md).
