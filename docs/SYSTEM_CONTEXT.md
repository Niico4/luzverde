## Product Overview

El sistema es una aplicación de finanzas personales orientada inicialmente a uso móvil, diseñada para ayudar a las personas a organizar, monitorear y proyectar sus obligaciones financieras e ingresos.

Su propósito es centralizar en un solo lugar la gestión de:

- Créditos y sus cuotas.
- Cuentas simples por pagar.
- Cuentas simples por cobrar.
- Ingresos únicos y recurrentes.
- Recordatorios financieros.
- Métricas de disponibilidad y proyección financiera.

El producto busca ofrecer claridad, trazabilidad y control sobre el estado financiero personal del usuario.

## Problem Statement

Muchas personas gestionan sus finanzas personales de forma manual mediante notas, agendas, recordatorios informales o cálculos aislados.

Esto genera problemas como:

- Falta de visibilidad sobre obligaciones pendientes.
- Retrasos en pagos o cobros.
- Pérdida de información financiera.
- Inconsistencias en cálculos manuales.
- Dificultad para saber cuánto dinero queda disponible.
- Ausencia de historial confiable.
- Falta de recordatorios oportunos.
- Desorden entre cuentas por cobrar, cuentas por pagar e ingresos.

El sistema resuelve este problema proporcionando una estructura clara para registrar, consultar, pagar, proyectar y dar seguimiento a la información financiera personal.

## System Goals

Los objetivos principales del sistema son:

- Organizar obligaciones financieras personales de forma clara y trazable.
- Diferenciar entre activos por cobrar, pasivos por pagar e ingresos.
- Automatizar el seguimiento de vencimientos y estados.
- Facilitar el registro rápido de pagos.
- Mantener historial financiero confiable e inmutable.
- Calcular métricas financieras útiles para la toma de decisiones.
- Proyectar disponibilidad financiera futura.
- Reducir olvidos, retrasos y errores manuales.
- Preparar el sistema para una evolución futura hacia un producto multiusuario más robusto.

## Target Users

El usuario principal es una persona que necesita gestionar sus finanzas personales de manera práctica y organizada.

Puede incluir usuarios que:

- Tienen créditos activos.
- Manejan deudas personales o familiares.
- Prestan dinero y necesitan controlar cuentas por cobrar.
- Tienen pagos recurrentes o compromisos periódicos.
- Reciben ingresos fijos, variables o recurrentes.
- Quieren saber cuánto dinero tienen realmente disponible después de pagar.
- Necesitan recordatorios para evitar vencimientos.

En el MVP, cada usuario gestiona únicamente su propia información financiera.

## Core Domain Concepts

### Usuario

Persona autenticada que administra su información financiera personal dentro del sistema. Todos los datos financieros pertenecen a un usuario específico.

### Crédito

Obligación financiera estructurada en cuotas. Representa un préstamo o crédito adquirido, normalmente con monto, tasa, plazo y plan de pagos.

Un crédito genera automáticamente sus cuotas desde el inicio y permite dar seguimiento a su progreso.

### Cuota

Unidad de pago asociada a un crédito. Cada cuota tiene monto, fecha límite, estado y fecha de pago cuando corresponda.

Las cuotas deben pagarse en orden cronológico y no permiten pagos parciales.

### Cuenta Simple

Obligación directa sin estructura de cuotas. Puede representar dinero que el usuario debe pagar o dinero que debe cobrar.

A diferencia de un crédito, permite pagos parciales y mantiene un saldo pendiente.

### Cuenta por Pagar

Cuenta simple que representa dinero que el usuario debe a otra persona, entidad o compromiso.

### Cuenta por Cobrar

Cuenta simple que representa dinero que otra persona o entidad debe al usuario.

### Pago

Registro histórico de dinero pagado sobre una cuota o cuenta simple.

Los pagos son inmutables: no pueden editarse ni eliminarse. Son la fuente principal para calcular egresos reales.

### Ingreso

Entrada de dinero del usuario. Puede ser única o recurrente.

Los ingresos permiten calcular disponibilidad actual y proyección financiera futura.

### Categoría

Clasificación utilizada para organizar créditos, cuentas simples e ingresos.

Existen categorías predeterminadas del sistema y categorías personalizadas creadas por el usuario.

### Notificación

Recordatorio generado para alertar al usuario sobre obligaciones próximas a vencer o vencidas.

### Métrica Financiera

Cálculo resumido que ayuda al usuario a entender su situación financiera, como total pagado, total pendiente, total vencido, saldo disponible y proyección futura.

## Functional Scope (MVP)

El MVP incluye las siguientes capacidades funcionales:

### Autenticación

- Registro de usuario.
- Inicio de sesión.
- Cierre de sesión.
- Recuperación de contraseña.
- Inicio de sesión con proveedores externos.
- Vinculación de métodos de autenticación.

### Créditos y Cuotas

- Crear créditos con cálculo automático de cuotas.
- Generar plan completo de cuotas desde el inicio.
- Consultar listado y detalle de créditos.
- Registrar pago completo de cuotas.
- Actualizar cuotas vencidas automáticamente.
- Finalizar créditos cuando todas sus cuotas estén pagadas.
- Liquidar créditos anticipadamente conservando trazabilidad.
- Editar o eliminar créditos únicamente cuando no tienen pagos asociados.

### Cuentas Simples

- Crear cuentas por pagar o por cobrar.
- Consultar listado y detalle.
- Registrar pagos parciales o totales.
- Mantener saldo pendiente actualizado.
- Reprogramar fecha sin perder la fecha original.
- Marcar cuentas vencidas automáticamente.
- Editar o eliminar cuentas solo si no tienen pagos asociados.

### Pagos

- Registrar pagos asociados a cuotas o cuentas simples.
- Registrar fecha real del pago automáticamente.
- Impedir edición o eliminación de pagos.
- Usar pagos como fuente confiable de egresos reales.

### Ingresos

- Registrar ingresos únicos o recurrentes.
- Generar ingresos recurrentes futuros.
- Marcar ingresos esperados como recibidos.
- Editar o eliminar ingresos manteniendo consistencia financiera.
- Usar ingresos para disponibilidad y proyección.

### Categorías

- Usar categorías predeterminadas.
- Crear categorías personalizadas.
- Editar categorías personalizadas.
- Eliminar categorías personalizadas solo si no están en uso.
- Ocultar categorías predeterminadas por usuario.
- Evitar duplicados dentro del mismo tipo de entidad.

### Notificaciones

- Generar recordatorios automáticos:
  - 2 días antes del vencimiento.
  - El día del vencimiento.
  - 2 días después del vencimiento.
  - 7 días después del vencimiento.
- Enviar notificaciones por canales habilitados.
- Mostrar notificaciones dentro de la aplicación.
- Marcar notificaciones como leídas.
- Configurar preferencias de notificación.
- Agrupar notificaciones similares para evitar saturación.

### Métricas y Dashboard

- Mostrar resumen financiero general.
- Calcular total pagado.
- Calcular total pendiente.
- Calcular total vencido.
- Mostrar obligaciones próximas a vencer.
- Mostrar obligaciones vencidas.
- Calcular saldo disponible real.
- Calcular saldo disponible proyectado.
- Mostrar proyección financiera futura.

## Future Vision

La visión futura del sistema es evolucionar desde una herramienta personal hacia una plataforma financiera más amplia y escalable.

Posibles líneas de evolución:

- Soporte multiusuario avanzado.
- Mejoras en colaboración o gestión compartida de obligaciones.
- Proyecciones financieras más inteligentes.
- Indicadores de riesgo financiero.
- Mayor personalización de categorías, periodos y reportes.
- Análisis histórico de comportamiento financiero.
- Automatizaciones más completas alrededor de ingresos, pagos y recordatorios.
- Experiencia optimizada en múltiples dispositivos.

Toda evolución futura debe preservar la trazabilidad, consistencia financiera y claridad del dominio.

## UX & Product Philosophy

La experiencia del producto debe ser simple, clara y orientada a la acción.

Principios generales:

- Priorizar una experiencia mobile-first.
- Reducir fricción en tareas frecuentes, especialmente registrar pagos.
- Mostrar estados financieros de forma visual y comprensible.
- Ayudar al usuario a tomar decisiones rápidas.
- Evitar saturación de información.
- Usar lenguaje claro, no técnico.
- Mostrar errores accionables y entendibles.
- Diferenciar claramente entre dinero real y dinero proyectado.
- Hacer visible lo urgente: vencimientos, atrasos y saldo disponible.
- Mantener consistencia visual en estados, montos y fechas.

El sistema debe sentirse como una herramienta de control financiero personal, no como un sistema contable complejo.

## Core Functional Principles

### Trazabilidad Histórica

La información financiera histórica no debe perderse. Los pagos registrados, fechas reales y estados relevantes deben conservarse para mantener confianza en el sistema.

### Inmutabilidad de Pagos

Un pago registrado representa un hecho financiero histórico. Por esta razón, no puede editarse ni eliminarse.

### Consistencia Financiera

Toda operación que afecte saldos, estados o métricas debe mantener coherencia entre obligaciones, pagos, ingresos y proyecciones.

### Separación entre Flujo Real y Proyectado

El sistema debe diferenciar explícitamente:

- Flujo real: ingresos recibidos y pagos realizados.
- Flujo proyectado: ingresos esperados y obligaciones pendientes.

### No Doble Conteo

Los cálculos financieros no deben contar dos veces el mismo impacto económico. Los pagos realizados y las obligaciones pendientes deben tratarse como conceptos separados.

### Estados Automáticos

El sistema debe actualizar automáticamente estados derivados del tiempo o de pagos, como vencimientos, cuotas pagadas, cuentas vencidas y créditos completados.

### Orden Cronológico en Créditos

Las cuotas de un crédito deben pagarse en orden. No se permite pagar una cuota posterior si existe una anterior pendiente.

### Edición Controlada

Las entidades financieras pueden editarse o eliminarse solo cuando hacerlo no compromete la trazabilidad histórica ni la consistencia del sistema.

### Privacidad por Usuario

Cada usuario solo puede acceder a su propia información financiera. No debe existir acceso cruzado entre usuarios.

### Prevención de Duplicados

El sistema debe evitar duplicidad en pagos, ingresos recurrentes y notificaciones automáticas.

## Important Business Terminology

### Active

Estado de un crédito que aún tiene cuotas pendientes o vencidas.

### Completed

Estado de un crédito cuando todas sus cuotas han sido pagadas.

### Liquidated

Estado conceptual asociado a una liquidación anticipada de crédito, cuando el crédito se cierra antes de completar naturalmente todas sus cuotas, conservando trazabilidad.

### Pending

Estado de una obligación o ingreso esperado que aún no ha sido pagado, cobrado o recibido.

### Paid

Estado de una cuota o cuenta pagada dentro de las condiciones esperadas.

### Paid Late

Estado de una cuota pagada después de su fecha límite.

### Overdue

Estado de una obligación vencida que sigue pendiente.

### Rescheduled

Estado de una cuenta simple cuya fecha fue reprogramada sin perder la fecha original.

### Cancelled

Estado usado para cuotas que dejan de ser exigibles por una finalización anticipada, sin impactar egresos como pagos reales.

### Received

Estado de un ingreso que ya fue recibido y forma parte del flujo real.

### Saldo Pendiente

Monto restante por pagar o cobrar en una obligación.

### Saldo Disponible Real

Resultado basado en ingresos recibidos y pagos ya realizados.

### Saldo Disponible Proyectado

Resultado estimado considerando ingresos esperados y obligaciones pendientes dentro de un periodo evaluado.

### Obligación

Compromiso financiero que puede requerir pago, cobro, seguimiento o recordatorio.

### Egreso Real

Salida de dinero confirmada mediante un pago registrado.

### Ingreso Recurrente

Ingreso que se repite con una frecuencia definida y genera instancias futuras independientes.

### Amortización de Cuota Fija

Modelo usado para calcular cuotas de crédito con pagos periódicos constantes, separando capital, interés y saldo restante.

## Constraints & Assumptions

- El MVP maneja montos en COP.
- El sistema está orientado inicialmente a dispositivos móviles.
- Cada usuario administra únicamente su propia información.
- Los pagos no pueden editarse ni eliminarse bajo ninguna circunstancia.
- Los créditos no pueden modificarse ni eliminarse si ya tienen pagos asociados.
- Las cuentas simples no pueden modificarse ni eliminarse si ya tienen pagos asociados.
- Las categorías predeterminadas no pueden eliminarse, solo ocultarse.
- Las categorías personalizadas no pueden eliminarse si están asociadas a obligaciones.
- Las fechas originales de vencimiento deben conservarse cuando una cuenta se reprograme.
- Las métricas deben ser determinísticas y reproducibles.
- Los ingresos recurrentes no deben duplicarse en un mismo periodo.
- Las notificaciones automáticas no deben duplicarse para el mismo evento.
- Las operaciones críticas deben preservar consistencia financiera.
- El sistema debe evitar mostrar información sensible en contextos inseguros.
- La claridad funcional tiene prioridad sobre la complejidad o funcionalidades avanzadas.
