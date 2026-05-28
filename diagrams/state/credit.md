```mermaid
stateDiagram-v2

%% ===== STYLE DEFINITIONS =====
classDef activeStatus fill:#2563EB,color:white,stroke-width:1px,stroke:#2563EB
classDef completedStatus fill:#18D95D,color:white,stroke-width:1px,stroke:#18D95D
classDef liquidatedStatus fill:#6B7280,color:white,stroke-width:1px,stroke:#6B7280

%% ===== CREDIT STATES =====
state "Active" as Active
state "Completed" as Completed
state "Liquidated" as Liquidated

%% ===== INITIAL STATE =====
[*] --> Active: create credit

%% ===== TRANSITIONS =====
Active --> Completed: installment_paid [all_installments_paid]
Active:::activeStatus --> Liquidated: early_liquidation

%% ===== FINAL STATES =====
Completed:::completedStatus --> [*]
Liquidated:::liquidatedStatus --> [*]
```
