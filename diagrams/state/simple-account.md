```mermaid
stateDiagram-v2

%% ===== STYLE DEFINITIONS =====
classDef pendingStatus fill:#F59E0B,color:white,stroke-width:1px,stroke:#F59E0B
classDef paidStatus fill:#16A34A,color:white,stroke-width:1px,stroke:#16A34A
classDef rescheduledStatus fill:#7C3AED,color:white,stroke-width:1px,stroke:#7C3AED
classDef overdueStatus fill:#DC2626,color:white,stroke-width:2px,stroke:#DC2626

%% ===== STATES =====
state "Pending" as Pending
state "Overdue" as Overdue
state "Paid" as Paid
state "Rescheduled" as Rescheduled

%% ===== INITIAL STATE =====
[*] --> Pending: simple_account_created

%% ===== TRANSITIONS =====

%% Pago total
Pending:::pendingStatus --> Paid: register_payment [remaining_balance == 0]
Overdue:::overdueStatus --> Paid: register_payment [remaining_balance == 0]

%% Pago parcial (se mantiene)
Pending --> Pending: register_payment [remaining_balance > 0]
Overdue --> Overdue: register_payment [remaining_balance > 0]

%% Overdue automático
Pending --> Overdue: due_date_passed

%% Reprogramación
Pending --> Rescheduled: reschedule_due_date
Overdue --> Rescheduled: reschedule_due_date

Rescheduled:::rescheduledStatus --> Pending: new_due_date_defined

%% ===== FINAL STATES =====
Paid:::paidStatus --> [*]
```
