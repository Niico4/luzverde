```mermaid
stateDiagram-v2

%% ===== STYLE DEFINITIONS =====
classDef pendingStatus fill:#F59E0B,color:white,stroke-width:1px,stroke:#F59E0B
classDef receivedStatus fill:#16A34A,color:white,stroke-width:1px,stroke:#16A34A

%% ===== INCOME STATES =====
state "Pending" as Pending
state "Received" as Received

%% ===== INITIAL STATE =====
[*] --> Pending: income_created

%% ===== TRANSITIONS =====
Pending:::pendingStatus --> Received: mark_as_received

%% ===== OPTIONAL FLOWS =====
Pending --> Pending: edit_income
Received:::receivedStatus --> Received: edit_income

%% ===== FINAL STATES =====
Received --> [*]
```
