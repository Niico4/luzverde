```mermaid
stateDiagram-v2

%% ===== STYLE DEFINITIONS =====
classDef pendingStatus fill:#F59E0B,color:white,stroke-width:1px,stroke:#F59E0B
classDef paidStatus fill:#16A34A,color:white,stroke-width:1px,stroke:#16A34A
classDef paidLaterStatus fill:#0C6A2D,color:white,stroke-width:1px,stroke:#0C6A2D
classDef overdueStatus fill:#DC2626,color:white,stroke-width:2px,stroke:#DC2626
classDef cancelledStatus fill:#6B7280,color:white,stroke-width:1px,stroke:#6B7280

%% ===== STATES =====
state "Pending" as Pending
state "Overdue" as Overdue
state "Paid" as Paid
state "Paid Late" as Paid_Late

%% ===== INITIAL STATE =====
[*] --> Pending: installment_created

%% ===== TRANSITIONS =====
Pending:::pendingStatus --> Paid: register_payment [payment_date <= due_date AND previous_installment_valid]
Pending --> Overdue: due_date_passed [payment_date > due_date]
Overdue:::overdueStatus --> Paid_Late: register_payment [payment_date > due_date AND previous_installment_valid]

%% ===== FINAL STATES =====
Paid:::paidStatus --> [*]
Paid_Late:::paidLaterStatus --> [*]
```
