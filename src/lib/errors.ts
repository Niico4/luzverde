const MESSAGES: Record<string, string> = {
  AUTH_REQUIRED: 'Tu sesión ya no es válida. Vuelve a iniciar sesión.',
  SESSION_INVALID: 'Tu sesión ya no es válida. Vuelve a iniciar sesión.',
  LEGAL_ACCEPTANCE_REQUIRED: 'Revisa y acepta los términos para continuar.',
  TITLE_REQUIRED: 'Ingresa un nombre para continuar.',
  INVALID_PRINCIPAL: 'Ingresa un monto mayor a $0.',
  INVALID_AMOUNT: 'Ingresa un monto mayor a $0.',
  INVALID_RATE: 'Ingresa una tasa válida.',
  INVALID_INSTALLMENT_COUNT: 'El número de cuotas debe estar entre 1 y 360.',
  INVALID_DATES:
    'Revisa las fechas: el primer vencimiento debe ser posterior al inicio.',
  INVALID_START_DATE: 'La fecha de inicio no es válida.',
  INVALID_DUE_DATE: 'Ingresa una fecha de vencimiento válida.',
  TYPE_REQUIRED: 'Selecciona si la cuenta es por pagar o por cobrar.',
  INVALID_CATEGORY: 'La categoría seleccionada no es válida para este tipo.',
  INVALID_HISTORICAL_INSTALLMENTS:
    'El número de cuotas ya pagadas no es válido.',
  INVALID_HISTORICAL_PAYMENT:
    'El pago histórico no puede superar el monto total.',
  HISTORICAL_PAYMENT_DATE_REQUIRED: 'Indica la fecha del pago histórico.',
  HISTORICAL_PAYMENT_DATE_MUST_BE_PAST:
    'La fecha del pago histórico no puede ser futura.',
  HISTORICAL_PAYMENT_DATE_BEFORE_START:
    'El pago histórico no puede ser anterior al inicio del crédito.',
  CREDIT_NOT_FOUND: 'No encontramos este crédito.',
  CREDIT_EDIT_CONFLICT:
    'El crédito cambió desde que abriste el formulario. Consulta la versión vigente antes de volver a editarlo.',
  CREDIT_DELETE_CONFLICT:
    'El crédito cambió desde que abriste la confirmación. Consulta la versión vigente antes de volver a eliminarlo.',
  CREDIT_NOT_ACTIVE: 'Este crédito ya está cerrado.',
  CREDIT_NOT_EDITABLE:
    'No puedes editar un crédito que ya tiene pagos o está cerrado.',
  CREDIT_NOT_DELETABLE:
    'No puedes eliminar un crédito que ya tiene pagos o está cerrado.',
  CREDIT_HAS_PAYMENTS:
    'No puedes cambiar este crédito porque ya tiene pagos registrados.',
  CREDIT_HAS_NO_PENDING_BALANCE: 'Este crédito no tiene saldo pendiente.',
  INVALID_AMORTIZATION_PLAN:
    'El monto y la tasa no permiten generar esa cantidad de cuotas válidas.',
  INVALID_KNOWN_CREDIT_AMOUNT:
    'Revisa el importe: la cuota y el total comprometido deben estar dentro del límite monetario.',
  INVALID_CREDIT_MODE_TERMS:
    'Ingresa únicamente las condiciones correspondientes a la modalidad del crédito.',
  CREDIT_MODE_IMMUTABLE:
    'No puedes cambiar la modalidad de un crédito registrado.',
  SETTLEMENT_QUOTE_CHANGED:
    'El saldo cambió. Actualiza el crédito antes de confirmar la liquidación.',
  INSTALLMENT_NOT_FOUND: 'No encontramos esta cuota.',
  INSTALLMENT_NOT_PAYABLE: 'Esta cuota ya fue pagada.',
  CHRONOLOGICAL_PAYMENT_REQUIRED: 'Primero debes pagar las cuotas anteriores.',
  IDEMPOTENCY_KEY_REUSED: 'Ya registramos esta operación. Actualiza la página.',
  LEGACY_IDEMPOTENCY_KEY_REUSED:
    'La llave corresponde a una operación anterior. Actualiza la página.',
  SIMPLE_ACCOUNT_NOT_FOUND: 'No encontramos esta cuenta.',
  SIMPLE_ACCOUNT_EDIT_CONFLICT:
    'La cuenta cambió desde que abriste el formulario. Consulta la versión vigente antes de volver a editarla.',
  SIMPLE_ACCOUNT_DELETE_CONFLICT:
    'La cuenta cambió desde que abriste la confirmación. Consulta la versión vigente antes de volver a eliminarla.',
  SIMPLE_ACCOUNT_RESCHEDULE_CONFLICT:
    'La cuenta cambió desde que abriste la reprogramación. Consulta la versión vigente antes de confirmar otra fecha.',
  SIMPLE_ACCOUNT_ALREADY_PAID: 'Esta cuenta ya está pagada.',
  SIMPLE_ACCOUNT_HAS_PAYMENTS:
    'No puedes cambiar esta cuenta porque ya tiene pagos registrados.',
  SIMPLE_ACCOUNT_NOT_RESCHEDULABLE: 'Esta cuenta no se puede reprogramar.',
  INVALID_PAYMENT_AMOUNT: 'Ingresa un monto mayor a $0.',
  PAYMENT_EXCEEDS_REMAINING_BALANCE:
    'El pago no puede ser mayor al saldo pendiente.',
  NEW_DUE_DATE_MUST_BE_FUTURE: 'La nueva fecha debe ser futura.',
  NEW_DUE_DATE_MUST_DIFFER: 'La nueva fecha debe ser diferente a la actual.',
  USE_RESCHEDULE_FOR_DUE_DATE_CHANGE:
    'Para cambiar la fecha usa la opción Reprogramar.',
  RESCHEDULED_ACCOUNT_TERMS_IMMUTABLE:
    'Esta cuenta ya fue reprogramada. Solo puedes editar sus datos descriptivos.',
  INVALID_SIMPLE_ACCOUNT_DATA: 'Revisa los datos de la cuenta.',
  INCOME_NOT_FOUND: 'No encontramos este ingreso.',
  INCOME_EDIT_CONFLICT:
    'El ingreso cambió desde que abriste el formulario. Revisa la versión vigente antes de volver a editar.',
  INCOME_DELETE_CONFLICT:
    'El ingreso cambió desde que abriste la confirmación (por ejemplo, su importe, fecha, recepción o recurrencia). Consulta la versión vigente antes de volver a eliminarlo.',
  INCOME_AMOUNT_CHANGED:
    'El importe cambió. Actualiza el ingreso y vuelve a confirmar.',
  INCOME_ALREADY_RECEIVED:
    'El ingreso ya fue recibido. Actualiza para consultar su estado.',
  END_INCOME_RECURRENCE_FIRST:
    'Termina la serie antes de eliminar este ingreso.',
  INCOME_NOT_RECURRING_ROOT: 'Este ingreso no inicia una serie activa.',
  FUTURE_INCOME_CANNOT_BE_RECEIVED:
    'Un ingreso futuro no puede marcarse como recibido.',
  RECEIVED_INCOME_REQUIRES_CONFIRMATION:
    'Este ingreso ya fue recibido. Confirma que quieres ajustar tus métricas.',
  FREQUENCY_REQUIRED: 'Selecciona una frecuencia para el ingreso recurrente.',
  FREQUENCY_NOT_ALLOWED: 'Los ingresos únicos no llevan frecuencia.',
  RECURRENCE_CHANGE_REQUIRES_NEW_SERIES:
    'Para cambiar el tipo o la frecuencia, crea un nuevo ingreso con la configuración deseada.',
  INVALID_INCOME_DATA: 'Revisa los datos del ingreso.',
  CATEGORY_NAME_REQUIRED: 'Ingresa un nombre para la categoría.',
  CATEGORY_SCOPE_REQUIRED: 'Selecciona el tipo de entidad.',
  CATEGORY_DUPLICATE: 'Ya tienes una categoría con ese nombre para este tipo.',
  CATEGORY_NOT_FOUND: 'No encontramos esta categoría.',
  CATEGORY_IN_USE: 'No puedes eliminar una categoría que está en uso.',
  SYSTEM_CATEGORY_NOT_EDITABLE: 'Las categorías predeterminadas no se editan.',
  SYSTEM_CATEGORY_NOT_DELETABLE:
    'Las categorías predeterminadas no se eliminan, solo se ocultan.',
  ONLY_SYSTEM_CATEGORIES_CAN_BE_HIDDEN:
    'Solo las categorías predeterminadas se pueden ocultar.',
  PAYMENT_IMMUTABLE: 'Los pagos no se pueden editar ni eliminar.',
  IMMUTABLE_RECORD:
    'Este registro hace parte del historial financiero y no se puede modificar.',
};

export function toUserMessage(
  error: unknown,
  fallback = 'No pudimos completar la acción. Inténtalo nuevamente.',
): string {
  const message =
    typeof error === 'string'
      ? error
      : error && typeof error === 'object' && 'message' in error
        ? String((error as { message: unknown }).message)
        : '';

  for (const [code, spanish] of Object.entries(MESSAGES)) {
    if (message.includes(code)) return spanish;
  }

  if (
    message.includes('duplicate key') ||
    message.includes('unique constraint')
  ) {
    return 'Ese registro ya existe. Actualiza la página e inténtalo de nuevo.';
  }

  return fallback;
}
