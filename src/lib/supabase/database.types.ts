export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      automation_runs: {
        Row: {
          error: string | null;
          finished_at: string | null;
          id: string;
          run_date: string;
          started_at: string;
          status: string;
          summary: Json | null;
        };
        ComputedFields: never;
        Insert: {
          error?: string | null;
          finished_at?: string | null;
          id?: string;
          run_date: string;
          started_at?: string;
          status?: string;
          summary?: Json | null;
        };
        Update: {
          error?: string | null;
          finished_at?: string | null;
          id?: string;
          run_date?: string;
          started_at?: string;
          status?: string;
          summary?: Json | null;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          created_at: string;
          entity_scope: Database['public']['Enums']['entity_scope'];
          id: string;
          is_system: boolean;
          name: string;
          updated_at: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          entity_scope: Database['public']['Enums']['entity_scope'];
          id?: string;
          is_system?: boolean;
          name: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          entity_scope?: Database['public']['Enums']['entity_scope'];
          id?: string;
          is_system?: boolean;
          name?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'categories_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      credits: {
        Row: {
          amortization_type:
            | Database['public']['Enums']['amortization_type']
            | null;
          category_id: string | null;
          created_at: string;
          creditor_name: string | null;
          description: string | null;
          edit_revision: number;
          first_due_date: string;
          id: string;
          installment_count: number;
          interest_rate: number | null;
          known_installment_amount: number | null;
          mode: Database['public']['Enums']['credit_mode'];
          principal_amount: number | null;
          rate_type: Database['public']['Enums']['rate_type'] | null;
          request_id: string;
          settled_at: string | null;
          settlement_total: number | null;
          start_date: string;
          state: Database['public']['Enums']['credit_state'];
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amortization_type?:
            | Database['public']['Enums']['amortization_type']
            | null;
          category_id?: string | null;
          created_at?: string;
          creditor_name?: string | null;
          description?: string | null;
          edit_revision?: number;
          first_due_date: string;
          id?: string;
          installment_count: number;
          interest_rate?: number | null;
          known_installment_amount?: number | null;
          mode?: Database['public']['Enums']['credit_mode'];
          principal_amount?: number | null;
          rate_type?: Database['public']['Enums']['rate_type'] | null;
          request_id?: string;
          settled_at?: string | null;
          settlement_total?: number | null;
          start_date: string;
          state?: Database['public']['Enums']['credit_state'];
          title: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          amortization_type?:
            | Database['public']['Enums']['amortization_type']
            | null;
          category_id?: string | null;
          created_at?: string;
          creditor_name?: string | null;
          description?: string | null;
          edit_revision?: number;
          first_due_date?: string;
          id?: string;
          installment_count?: number;
          interest_rate?: number | null;
          known_installment_amount?: number | null;
          mode?: Database['public']['Enums']['credit_mode'];
          principal_amount?: number | null;
          rate_type?: Database['public']['Enums']['rate_type'] | null;
          request_id?: string;
          settled_at?: string | null;
          settlement_total?: number | null;
          start_date?: string;
          state?: Database['public']['Enums']['credit_state'];
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'credits_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'credits_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      email_dispatch_requests: {
        Row: {
          observed_at: string | null;
          outcome: string | null;
          request_id: number;
          requested_at: string;
          status_code: number | null;
        };
        ComputedFields: never;
        Insert: {
          observed_at?: string | null;
          outcome?: string | null;
          request_id: number;
          requested_at?: string;
          status_code?: number | null;
        };
        Update: {
          observed_at?: string | null;
          outcome?: string | null;
          request_id?: number;
          requested_at?: string;
          status_code?: number | null;
        };
        Relationships: [];
      };
      feedback_dispatch_requests: {
        Row: {
          observed_at: string | null;
          outcome: string | null;
          request_id: number;
          requested_at: string;
          status_code: number | null;
        };
        ComputedFields: never;
        Insert: {
          observed_at?: string | null;
          outcome?: string | null;
          request_id: number;
          requested_at?: string;
          status_code?: number | null;
        };
        Update: {
          observed_at?: string | null;
          outcome?: string | null;
          request_id?: number;
          requested_at?: string;
          status_code?: number | null;
        };
        Relationships: [];
      };
      feedback_reports: {
        Row: {
          area: string;
          created_at: string;
          description: string;
          id: string;
          linear_issue_id: string | null;
          next_sync_at: string;
          request_id: string;
          status: string;
          sync_attempts: number;
          sync_error: string | null;
          sync_lease: string | null;
          synced_at: string | null;
          type: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          area: string;
          created_at?: string;
          description: string;
          id?: string;
          linear_issue_id?: string | null;
          next_sync_at?: string;
          request_id: string;
          status?: string;
          sync_attempts?: number;
          sync_error?: string | null;
          sync_lease?: string | null;
          synced_at?: string | null;
          type: string;
          user_id: string;
        };
        Update: {
          area?: string;
          created_at?: string;
          description?: string;
          id?: string;
          linear_issue_id?: string | null;
          next_sync_at?: string;
          request_id?: string;
          status?: string;
          sync_attempts?: number;
          sync_error?: string | null;
          sync_lease?: string | null;
          synced_at?: string | null;
          type?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'feedback_reports_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      financial_events: {
        Row: {
          created_at: string;
          details: NonNullable<Json>;
          entity_id: string | null;
          entity_type: string | null;
          event_type: Database['public']['Enums']['financial_event_type'];
          id: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          details?: NonNullable<Json>;
          entity_id?: string | null;
          entity_type?: string | null;
          event_type: Database['public']['Enums']['financial_event_type'];
          id?: never;
          user_id: string;
        };
        Update: {
          created_at?: string;
          details?: NonNullable<Json>;
          entity_id?: string | null;
          entity_type?: string | null;
          event_type?: Database['public']['Enums']['financial_event_type'];
          id?: never;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'financial_events_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      financial_requests: {
        Row: {
          operation: string;
          parameters: NonNullable<Json>;
          request_id: string;
          result_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          operation: string;
          parameters: NonNullable<Json>;
          request_id: string;
          result_id: string;
          user_id: string;
        };
        Update: {
          operation?: string;
          parameters?: NonNullable<Json>;
          request_id?: string;
          result_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'financial_requests_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      hidden_categories: {
        Row: {
          category_id: string;
          created_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          created_at?: string;
          user_id: string;
        };
        Update: {
          category_id?: string;
          created_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'hidden_categories_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'hidden_categories_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      incomes: {
        Row: {
          amount: number;
          category_id: string | null;
          created_at: string;
          description: string | null;
          edit_revision: number;
          generated_period: string | null;
          generated_through: string | null;
          id: string;
          is_recurring: boolean;
          last_generated_at: string | null;
          parent_recurring_id: string | null;
          received_at: string | null;
          received_business_date: string | null;
          recurrence_anchor: string | null;
          recurrence_ended_at: string | null;
          recurring_frequency:
            | Database['public']['Enums']['recurring_frequency']
            | null;
          request_id: string;
          scheduled_date: string;
          state: Database['public']['Enums']['income_state'];
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          category_id?: string | null;
          created_at?: string;
          description?: string | null;
          edit_revision?: number;
          generated_period?: string | null;
          generated_through?: string | null;
          id?: string;
          is_recurring?: boolean;
          last_generated_at?: string | null;
          parent_recurring_id?: string | null;
          received_at?: string | null;
          received_business_date?: string | null;
          recurrence_anchor?: string | null;
          recurrence_ended_at?: string | null;
          recurring_frequency?:
            | Database['public']['Enums']['recurring_frequency']
            | null;
          request_id?: string;
          scheduled_date: string;
          state?: Database['public']['Enums']['income_state'];
          title: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          amount?: number;
          category_id?: string | null;
          created_at?: string;
          description?: string | null;
          edit_revision?: number;
          generated_period?: string | null;
          generated_through?: string | null;
          id?: string;
          is_recurring?: boolean;
          last_generated_at?: string | null;
          parent_recurring_id?: string | null;
          received_at?: string | null;
          received_business_date?: string | null;
          recurrence_anchor?: string | null;
          recurrence_ended_at?: string | null;
          recurring_frequency?:
            | Database['public']['Enums']['recurring_frequency']
            | null;
          request_id?: string;
          scheduled_date?: string;
          state?: Database['public']['Enums']['income_state'];
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'incomes_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'incomes_parent_recurring_id_fkey';
            columns: ['parent_recurring_id'];
            isOneToOne: false;
            referencedRelation: 'incomes';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'incomes_parent_recurring_id_fkey';
            columns: ['parent_recurring_id'];
            isOneToOne: false;
            referencedRelation: 'incomes_decimal';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'incomes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      installments: {
        Row: {
          created_at: string;
          credit_id: string;
          due_date: string;
          due_revision: number;
          id: string;
          installment_number: number;
          interest_amount: number | null;
          paid_at: string | null;
          paid_business_date: string | null;
          principal_amount: number | null;
          remaining_balance: number | null;
          state: Database['public']['Enums']['installment_state'];
          total_amount: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          credit_id: string;
          due_date: string;
          due_revision?: number;
          id?: string;
          installment_number: number;
          interest_amount?: number | null;
          paid_at?: string | null;
          paid_business_date?: string | null;
          principal_amount?: number | null;
          remaining_balance?: number | null;
          state?: Database['public']['Enums']['installment_state'];
          total_amount: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          credit_id?: string;
          due_date?: string;
          due_revision?: number;
          id?: string;
          installment_number?: number;
          interest_amount?: number | null;
          paid_at?: string | null;
          paid_business_date?: string | null;
          principal_amount?: number | null;
          remaining_balance?: number | null;
          state?: Database['public']['Enums']['installment_state'];
          total_amount?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'installments_credit_id_fkey';
            columns: ['credit_id'];
            isOneToOne: false;
            referencedRelation: 'credits';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'installments_credit_id_fkey';
            columns: ['credit_id'];
            isOneToOne: false;
            referencedRelation: 'credits_decimal';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'installments_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      notification_deliveries: {
        Row: {
          accepted_at: string | null;
          attempts: number;
          authorized_notification_ids: string[] | null;
          available_at: string;
          business_day: string | null;
          delivery_kind: string;
          destination: string;
          event_type: Database['public']['Enums']['notification_type'] | null;
          finished: boolean;
          first_attempt_at: string | null;
          id: string;
          last_error: string | null;
          lease: string | null;
          notification_ids: string[];
          sending_started_at: string | null;
          skip_reason: string | null;
          uncertain_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          attempts?: number;
          authorized_notification_ids?: string[] | null;
          available_at?: string;
          business_day?: string | null;
          delivery_kind?: string;
          destination: string;
          event_type?: Database['public']['Enums']['notification_type'] | null;
          finished?: boolean;
          first_attempt_at?: string | null;
          id?: string;
          last_error?: string | null;
          lease?: string | null;
          notification_ids: string[];
          sending_started_at?: string | null;
          skip_reason?: string | null;
          uncertain_at?: string | null;
          user_id: string;
        };
        Update: {
          accepted_at?: string | null;
          attempts?: number;
          authorized_notification_ids?: string[] | null;
          available_at?: string;
          business_day?: string | null;
          delivery_kind?: string;
          destination?: string;
          event_type?: Database['public']['Enums']['notification_type'] | null;
          finished?: boolean;
          first_attempt_at?: string | null;
          id?: string;
          last_error?: string | null;
          lease?: string | null;
          notification_ids?: string[];
          sending_started_at?: string | null;
          skip_reason?: string | null;
          uncertain_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notification_deliveries_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      notification_enqueue_keys: {
        Row: {
          notification_id: string;
        };
        ComputedFields: never;
        Insert: {
          notification_id: string;
        };
        Update: {
          notification_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notification_enqueue_keys_notification_id_fkey';
            columns: ['notification_id'];
            isOneToOne: true;
            referencedRelation: 'notifications';
            referencedColumns: ['id'];
          },
        ];
      };
      notification_preferences: {
        Row: {
          created_at: string;
          email_enabled: boolean;
          email_enabled_since: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email_enabled?: boolean;
          email_enabled_since?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          email_enabled?: boolean;
          email_enabled_since?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notification_preferences_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications: {
        Row: {
          created_at: string;
          details: NonNullable<Json>;
          due_revision: number;
          email_error: string | null;
          email_sent_at: string | null;
          id: string;
          installment_id: string | null;
          is_read: boolean;
          message: string;
          notification_type: Database['public']['Enums']['notification_type'];
          read_at: string | null;
          simple_account_id: string | null;
          title: string;
          user_id: string;
          enqueue_notification: undefined | null;
        };
        ComputedFields: 'enqueue_notification';
        Insert: {
          created_at?: string;
          details?: NonNullable<Json>;
          due_revision?: number;
          email_error?: string | null;
          email_sent_at?: string | null;
          id?: string;
          installment_id?: string | null;
          is_read?: boolean;
          message: string;
          notification_type: Database['public']['Enums']['notification_type'];
          read_at?: string | null;
          simple_account_id?: string | null;
          title: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          details?: NonNullable<Json>;
          due_revision?: number;
          email_error?: string | null;
          email_sent_at?: string | null;
          id?: string;
          installment_id?: string | null;
          is_read?: boolean;
          message?: string;
          notification_type?: Database['public']['Enums']['notification_type'];
          read_at?: string | null;
          simple_account_id?: string | null;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notifications_installment_id_fkey';
            columns: ['installment_id'];
            isOneToOne: false;
            referencedRelation: 'installments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_installment_id_fkey';
            columns: ['installment_id'];
            isOneToOne: false;
            referencedRelation: 'installments_decimal';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_simple_account_id_fkey';
            columns: ['simple_account_id'];
            isOneToOne: false;
            referencedRelation: 'simple_accounts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_simple_account_id_fkey';
            columns: ['simple_account_id'];
            isOneToOne: false;
            referencedRelation: 'simple_accounts_decimal';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      payments: {
        Row: {
          amount: number;
          business_date: string;
          created_at: string;
          credit_id: string | null;
          id: string;
          idempotency_key: string;
          installment_id: string | null;
          paid_at: string;
          recorded_at: string;
          simple_account_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          business_date?: string;
          created_at?: string;
          credit_id?: string | null;
          id?: string;
          idempotency_key: string;
          installment_id?: string | null;
          paid_at?: string;
          recorded_at?: string;
          simple_account_id?: string | null;
          user_id: string;
        };
        Update: {
          amount?: number;
          business_date?: string;
          created_at?: string;
          credit_id?: string | null;
          id?: string;
          idempotency_key?: string;
          installment_id?: string | null;
          paid_at?: string;
          recorded_at?: string;
          simple_account_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'payments_credit_id_fkey';
            columns: ['credit_id'];
            isOneToOne: false;
            referencedRelation: 'credits';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payments_credit_id_fkey';
            columns: ['credit_id'];
            isOneToOne: false;
            referencedRelation: 'credits_decimal';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payments_installment_id_fkey';
            columns: ['installment_id'];
            isOneToOne: false;
            referencedRelation: 'installments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payments_installment_id_fkey';
            columns: ['installment_id'];
            isOneToOne: false;
            referencedRelation: 'installments_decimal';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payments_simple_account_id_fkey';
            columns: ['simple_account_id'];
            isOneToOne: false;
            referencedRelation: 'simple_accounts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payments_simple_account_id_fkey';
            columns: ['simple_account_id'];
            isOneToOne: false;
            referencedRelation: 'simple_accounts_decimal';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payments_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      rescheduling_records: {
        Row: {
          created_at: string;
          id: string;
          new_due_date: string;
          previous_due_date: string;
          previous_state: Database['public']['Enums']['simple_account_state'];
          reason: string | null;
          request_id: string;
          rescheduled_at: string;
          simple_account_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          new_due_date: string;
          previous_due_date: string;
          previous_state: Database['public']['Enums']['simple_account_state'];
          reason?: string | null;
          request_id?: string;
          rescheduled_at?: string;
          simple_account_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          new_due_date?: string;
          previous_due_date?: string;
          previous_state?: Database['public']['Enums']['simple_account_state'];
          reason?: string | null;
          request_id?: string;
          rescheduled_at?: string;
          simple_account_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'rescheduling_records_simple_account_id_fkey';
            columns: ['simple_account_id'];
            isOneToOne: false;
            referencedRelation: 'simple_accounts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'rescheduling_records_simple_account_id_fkey';
            columns: ['simple_account_id'];
            isOneToOne: false;
            referencedRelation: 'simple_accounts_decimal';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'rescheduling_records_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      simple_accounts: {
        Row: {
          category_id: string | null;
          counterparty_name: string | null;
          created_at: string;
          description: string | null;
          due_date: string;
          due_revision: number;
          edit_revision: number;
          id: string;
          initial_amount: number;
          initial_due_date: string;
          paid_at: string | null;
          paid_business_date: string | null;
          remaining_balance: number;
          request_id: string;
          state: Database['public']['Enums']['simple_account_state'];
          title: string;
          type: Database['public']['Enums']['simple_account_type'];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          category_id?: string | null;
          counterparty_name?: string | null;
          created_at?: string;
          description?: string | null;
          due_date: string;
          due_revision?: number;
          edit_revision?: number;
          id?: string;
          initial_amount: number;
          initial_due_date: string;
          paid_at?: string | null;
          paid_business_date?: string | null;
          remaining_balance: number;
          request_id?: string;
          state?: Database['public']['Enums']['simple_account_state'];
          title: string;
          type: Database['public']['Enums']['simple_account_type'];
          updated_at?: string;
          user_id: string;
        };
        Update: {
          category_id?: string | null;
          counterparty_name?: string | null;
          created_at?: string;
          description?: string | null;
          due_date?: string;
          due_revision?: number;
          edit_revision?: number;
          id?: string;
          initial_amount?: number;
          initial_due_date?: string;
          paid_at?: string | null;
          paid_business_date?: string | null;
          remaining_balance?: number;
          request_id?: string;
          state?: Database['public']['Enums']['simple_account_state'];
          title?: string;
          type?: Database['public']['Enums']['simple_account_type'];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'simple_accounts_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'simple_accounts_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      users: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          email: string;
          first_name: string;
          id: string;
          last_name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          email?: string;
          first_name?: string;
          id: string;
          last_name?: string;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          email?: string;
          first_name?: string;
          id?: string;
          last_name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      credits_decimal: {
        Row: {
          amortization_type:
            | Database['public']['Enums']['amortization_type']
            | null;
          category_id: string | null;
          created_at: string;
          creditor_name: string | null;
          description: string | null;
          edit_revision: string | null;
          first_due_date: string;
          id: string;
          installment_count: number;
          interest_rate: string | null;
          known_installment_amount: string | null;
          mode: Database['public']['Enums']['credit_mode'];
          principal_amount: string | null;
          rate_type: Database['public']['Enums']['rate_type'] | null;
          request_id: string;
          settled_at: string | null;
          settlement_total: string | null;
          start_date: string;
          state: Database['public']['Enums']['credit_state'];
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amortization_type?:
            | Database['public']['Enums']['amortization_type']
            | null;
          category_id?: string | null;
          created_at?: string | null;
          creditor_name?: string | null;
          description?: string | null;
          edit_revision?: never;
          first_due_date?: string | null;
          id?: string | null;
          installment_count?: number | null;
          interest_rate?: never;
          known_installment_amount?: never;
          mode?: Database['public']['Enums']['credit_mode'] | null;
          principal_amount?: never;
          rate_type?: Database['public']['Enums']['rate_type'] | null;
          request_id?: string | null;
          settled_at?: string | null;
          settlement_total?: never;
          start_date?: string | null;
          state?: Database['public']['Enums']['credit_state'] | null;
          title?: string | null;
          updated_at?: string | null;
          user_id?: string | null;
        };
        Update: {
          amortization_type?:
            | Database['public']['Enums']['amortization_type']
            | null;
          category_id?: string | null;
          created_at?: string | null;
          creditor_name?: string | null;
          description?: string | null;
          edit_revision?: never;
          first_due_date?: string | null;
          id?: string | null;
          installment_count?: number | null;
          interest_rate?: never;
          known_installment_amount?: never;
          mode?: Database['public']['Enums']['credit_mode'] | null;
          principal_amount?: never;
          rate_type?: Database['public']['Enums']['rate_type'] | null;
          request_id?: string | null;
          settled_at?: string | null;
          settlement_total?: never;
          start_date?: string | null;
          state?: Database['public']['Enums']['credit_state'] | null;
          title?: string | null;
          updated_at?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'credits_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'credits_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      incomes_decimal: {
        Row: {
          amount: string | null;
          category_id: string | null;
          created_at: string;
          description: string | null;
          edit_revision: string | null;
          generated_period: string | null;
          generated_through: string | null;
          id: string;
          is_recurring: boolean;
          last_generated_at: string | null;
          parent_recurring_id: string | null;
          received_at: string | null;
          received_business_date: string | null;
          recurrence_anchor: string | null;
          recurrence_ended_at: string | null;
          recurring_frequency:
            | Database['public']['Enums']['recurring_frequency']
            | null;
          request_id: string;
          scheduled_date: string;
          state: Database['public']['Enums']['income_state'];
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount?: never;
          category_id?: string | null;
          created_at?: string | null;
          description?: string | null;
          edit_revision?: never;
          generated_period?: string | null;
          generated_through?: string | null;
          id?: string | null;
          is_recurring?: boolean | null;
          last_generated_at?: string | null;
          parent_recurring_id?: string | null;
          received_at?: string | null;
          received_business_date?: string | null;
          recurrence_anchor?: string | null;
          recurrence_ended_at?: string | null;
          recurring_frequency?:
            | Database['public']['Enums']['recurring_frequency']
            | null;
          request_id?: string | null;
          scheduled_date?: string | null;
          state?: Database['public']['Enums']['income_state'] | null;
          title?: string | null;
          updated_at?: string | null;
          user_id?: string | null;
        };
        Update: {
          amount?: never;
          category_id?: string | null;
          created_at?: string | null;
          description?: string | null;
          edit_revision?: never;
          generated_period?: string | null;
          generated_through?: string | null;
          id?: string | null;
          is_recurring?: boolean | null;
          last_generated_at?: string | null;
          parent_recurring_id?: string | null;
          received_at?: string | null;
          received_business_date?: string | null;
          recurrence_anchor?: string | null;
          recurrence_ended_at?: string | null;
          recurring_frequency?:
            | Database['public']['Enums']['recurring_frequency']
            | null;
          request_id?: string | null;
          scheduled_date?: string | null;
          state?: Database['public']['Enums']['income_state'] | null;
          title?: string | null;
          updated_at?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'incomes_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'incomes_parent_recurring_id_fkey';
            columns: ['parent_recurring_id'];
            isOneToOne: false;
            referencedRelation: 'incomes';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'incomes_parent_recurring_id_fkey';
            columns: ['parent_recurring_id'];
            isOneToOne: false;
            referencedRelation: 'incomes_decimal';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'incomes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      installments_decimal: {
        Row: {
          created_at: string;
          credit_id: string;
          due_date: string;
          id: string;
          installment_number: number;
          interest_amount: string | null;
          paid_at: string | null;
          paid_business_date: string | null;
          principal_amount: string | null;
          remaining_balance: string | null;
          state: Database['public']['Enums']['installment_state'];
          total_amount: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string | null;
          credit_id?: string | null;
          due_date?: string | null;
          id?: string | null;
          installment_number?: number | null;
          interest_amount?: never;
          paid_at?: string | null;
          paid_business_date?: string | null;
          principal_amount?: never;
          remaining_balance?: never;
          state?: Database['public']['Enums']['installment_state'] | null;
          total_amount?: never;
          updated_at?: string | null;
          user_id?: string | null;
        };
        Update: {
          created_at?: string | null;
          credit_id?: string | null;
          due_date?: string | null;
          id?: string | null;
          installment_number?: number | null;
          interest_amount?: never;
          paid_at?: string | null;
          paid_business_date?: string | null;
          principal_amount?: never;
          remaining_balance?: never;
          state?: Database['public']['Enums']['installment_state'] | null;
          total_amount?: never;
          updated_at?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'installments_credit_id_fkey';
            columns: ['credit_id'];
            isOneToOne: false;
            referencedRelation: 'credits';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'installments_credit_id_fkey';
            columns: ['credit_id'];
            isOneToOne: false;
            referencedRelation: 'credits_decimal';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'installments_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      payments_decimal: {
        Row: {
          amount: string | null;
          business_date: string;
          created_at: string;
          credit_id: string | null;
          id: string;
          idempotency_key: string;
          installment_id: string | null;
          paid_at: string;
          recorded_at: string;
          simple_account_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount?: never;
          business_date?: string | null;
          created_at?: string | null;
          credit_id?: string | null;
          id?: string | null;
          idempotency_key?: string | null;
          installment_id?: string | null;
          paid_at?: string | null;
          recorded_at?: string | null;
          simple_account_id?: string | null;
          user_id?: string | null;
        };
        Update: {
          amount?: never;
          business_date?: string | null;
          created_at?: string | null;
          credit_id?: string | null;
          id?: string | null;
          idempotency_key?: string | null;
          installment_id?: string | null;
          paid_at?: string | null;
          recorded_at?: string | null;
          simple_account_id?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'payments_credit_id_fkey';
            columns: ['credit_id'];
            isOneToOne: false;
            referencedRelation: 'credits';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payments_credit_id_fkey';
            columns: ['credit_id'];
            isOneToOne: false;
            referencedRelation: 'credits_decimal';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payments_installment_id_fkey';
            columns: ['installment_id'];
            isOneToOne: false;
            referencedRelation: 'installments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payments_installment_id_fkey';
            columns: ['installment_id'];
            isOneToOne: false;
            referencedRelation: 'installments_decimal';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payments_simple_account_id_fkey';
            columns: ['simple_account_id'];
            isOneToOne: false;
            referencedRelation: 'simple_accounts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payments_simple_account_id_fkey';
            columns: ['simple_account_id'];
            isOneToOne: false;
            referencedRelation: 'simple_accounts_decimal';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payments_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      simple_accounts_decimal: {
        Row: {
          category_id: string | null;
          counterparty_name: string | null;
          created_at: string;
          description: string | null;
          due_date: string;
          edit_revision: string | null;
          id: string;
          initial_amount: string | null;
          initial_due_date: string;
          paid_at: string | null;
          paid_business_date: string | null;
          remaining_balance: string | null;
          request_id: string;
          state: Database['public']['Enums']['simple_account_state'];
          title: string;
          type: Database['public']['Enums']['simple_account_type'];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          category_id?: string | null;
          counterparty_name?: string | null;
          created_at?: string | null;
          description?: string | null;
          due_date?: string | null;
          edit_revision?: never;
          id?: string | null;
          initial_amount?: never;
          initial_due_date?: string | null;
          paid_at?: string | null;
          paid_business_date?: string | null;
          remaining_balance?: never;
          request_id?: string | null;
          state?: Database['public']['Enums']['simple_account_state'] | null;
          title?: string | null;
          type?: Database['public']['Enums']['simple_account_type'] | null;
          updated_at?: string | null;
          user_id?: string | null;
        };
        Update: {
          category_id?: string | null;
          counterparty_name?: string | null;
          created_at?: string | null;
          description?: string | null;
          due_date?: string | null;
          edit_revision?: never;
          id?: string | null;
          initial_amount?: never;
          initial_due_date?: string | null;
          paid_at?: string | null;
          paid_business_date?: string | null;
          remaining_balance?: never;
          request_id?: string | null;
          state?: Database['public']['Enums']['simple_account_state'] | null;
          title?: string | null;
          type?: Database['public']['Enums']['simple_account_type'] | null;
          updated_at?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'simple_accounts_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'simple_accounts_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Functions: {
      accept_current_documents: {
        Args: {
          p_accepted: boolean;
          p_adult: boolean;
          p_authorized: boolean;
          p_privacy: string;
          p_terms: string;
        };
        Returns: undefined;
      };
      add_months: {
        Args: { p_date: string; p_months: number };
        Returns: string;
      };
      assert_category: {
        Args: {
          p_category_id: string;
          p_scope: Database['public']['Enums']['entity_scope'];
          p_user_id: string;
        };
        Returns: undefined;
      };
      authorize_email_delivery: {
        Args: { p_id: string; p_lease: string };
        Returns: Json;
      };
      build_amortization_plan: {
        Args: {
          p_first_due_date: string;
          p_installments: number;
          p_principal: number;
          p_rate_percent: number;
          p_rate_type: Database['public']['Enums']['rate_type'];
        };
        Returns: {
          due_date: string;
          installment_number: number;
          interest_amount: number;
          principal_amount: number;
          remaining_balance: number;
          total_amount: number;
        }[];
      };
      build_credit_schedule: {
        Args: {
          p_first_due_date: string;
          p_installments: number;
          p_known_installment_amount: number;
          p_mode: Database['public']['Enums']['credit_mode'];
          p_principal: number;
          p_rate_percent: number;
          p_rate_type: Database['public']['Enums']['rate_type'];
        };
        Returns: {
          due_date: string;
          installment_number: number;
          interest_amount: number;
          principal_amount: number;
          remaining_balance: number;
          total_amount: number;
        }[];
      };
      claim_notification_deliveries: {
        Args: {
          p_delivery_kind?: string;
          p_limit?: number;
          p_user_id?: string;
        };
        Returns: {
          accepted_at: string | null;
          attempts: number;
          authorized_notification_ids: string[] | null;
          available_at: string;
          business_day: string | null;
          delivery_kind: string;
          destination: string;
          event_type: Database['public']['Enums']['notification_type'] | null;
          finished: boolean;
          first_attempt_at: string | null;
          id: string;
          last_error: string | null;
          lease: string | null;
          notification_ids: string[];
          sending_started_at: string | null;
          skip_reason: string | null;
          uncertain_at: string | null;
          user_id: string;
        }[];
        SetofOptions: {
          from: '*';
          to: 'notification_deliveries';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      create_category: {
        Args: {
          p_entity_scope: Database['public']['Enums']['entity_scope'];
          p_name: string;
        };
        Returns: string;
      };
      create_credit: {
        Args: {
          p_category_id: string;
          p_creditor_name: string;
          p_description: string;
          p_first_due_date: string;
          p_historical_paid_installments?: number;
          p_historical_paid_on?: string;
          p_installment_count: number;
          p_interest_rate: number;
          p_known_installment_amount?: number;
          p_mode?: Database['public']['Enums']['credit_mode'];
          p_principal: number;
          p_rate_type: Database['public']['Enums']['rate_type'];
          p_request_id?: string;
          p_start_date: string;
          p_title: string;
        };
        Returns: string;
      };
      create_income: {
        Args: {
          p_amount: number;
          p_category_id: string;
          p_description: string;
          p_frequency?: Database['public']['Enums']['recurring_frequency'];
          p_is_recurring?: boolean;
          p_received?: boolean;
          p_request_id?: string;
          p_scheduled_date: string;
          p_title: string;
        };
        Returns: string;
      };
      create_simple_account: {
        Args: {
          p_amount: number;
          p_category_id: string;
          p_counterparty_name: string;
          p_description: string;
          p_due_date: string;
          p_historical_paid_amount?: number;
          p_historical_paid_on?: string;
          p_request_id?: string;
          p_title: string;
          p_type: Database['public']['Enums']['simple_account_type'];
        };
        Returns: string;
      };
      current_business_date: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      delete_category: { Args: { p_category_id: string }; Returns: undefined };
      delete_credit: {
        Args: { p_credit_id: string; p_expected_revision: string };
        Returns: undefined;
      };
      delete_income: {
        Args: {
          p_confirm_received?: boolean;
          p_expected_revision: string;
          p_income_id: string;
        };
        Returns: undefined;
      };
      delete_simple_account: {
        Args: { p_account_id: string; p_expected_revision: string };
        Returns: undefined;
      };
      end_income_recurrence: { Args: { p_income_id: string }; Returns: Json };
      enqueue_notification: {
        Args: {
          n: Omit<
            Database['public']['Tables']['notifications']['Row'],
            Database['public']['Tables']['notifications']['ComputedFields']
          >;
        };
        Returns: undefined;
      };
      find_financial_request: {
        Args: {
          p_key: string;
          p_operation: string;
          p_parameters: Json;
          p_user: string;
        };
        Returns: string;
      };
      finish_feedback_sync: {
        Args: {
          p_error?: string;
          p_issue_id?: string;
          p_lease: string;
          p_report_id: string;
        };
        Returns: boolean;
      };
      finish_notification_delivery: {
        Args: {
          p_accepted: boolean;
          p_error: string;
          p_id: string;
          p_lease: string;
          p_retry: boolean;
          p_uncertain: boolean;
        };
        Returns: undefined;
      };
      generate_due_notifications: {
        Args: { p_today: string; p_user_id?: string };
        Returns: number;
      };
      generate_recurring_incomes: {
        Args: { p_horizon_days?: number; p_today: string; p_user_id?: string };
        Returns: number;
      };
      get_agenda_week_snapshot: {
        Args: { p_week_start: string };
        Returns: Json;
      };
      get_credit_detail_snapshot: {
        Args: { p_credit_id: string };
        Returns: Json;
      };
      get_credit_settlement_quote: {
        Args: { p_credit_id: string };
        Returns: {
          contractual_remaining: string;
          principal_remaining: string;
        }[];
      };
      get_finance_overview_snapshot: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      get_finance_snapshot: { Args: Record<PropertyKey, never>; Returns: Json };
      get_income_list_snapshot: {
        Args: {
          p_page: number;
          p_page_size: number;
          p_state: string;
          p_type: string;
        };
        Returns: Json;
      };
      get_income_snapshot: { Args: Record<PropertyKey, never>; Returns: Json };
      get_obligations_list_snapshot: {
        Args: {
          p_direction: string;
          p_page: number;
          p_page_size: number;
          p_search: string;
          p_sort: string;
          p_status: string;
          p_view: string;
        };
        Returns: Json;
      };
      get_obligations_snapshot: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      get_simple_account_detail_snapshot: {
        Args: {
          p_account_id: string;
          p_movement_id?: string;
          p_payments_page?: number;
          p_reschedules_page?: number;
        };
        Returns: Json;
      };
      has_current_acceptance: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      mark_all_notifications_read: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      mark_financial_overdue: {
        Args: { p_today: string; p_user_id: string };
        Returns: {
          accounts_overdue: number;
          installments_overdue: number;
        }[];
      };
      mark_notification_read: {
        Args: { p_notification_id: string };
        Returns: undefined;
      };
      next_occurrence: {
        Args: {
          p_frequency: Database['public']['Enums']['recurring_frequency'];
          p_from: string;
        };
        Returns: string;
      };
      next_series_occurrence: {
        Args: {
          p_anchor: string;
          p_frequency: Database['public']['Enums']['recurring_frequency'];
          p_last: string;
        };
        Returns: string;
      };
      notification_history: { Args: { p_page: number }; Returns: Json };
      pay_installment: {
        Args: { p_idempotency_key: string; p_installment_id: string };
        Returns: string;
      };
      pay_simple_account: {
        Args: {
          p_account_id: string;
          p_amount: number;
          p_idempotency_key: string;
        };
        Returns: string;
      };
      prepare_google_registration: {
        Args: { p_subject: string; p_version: string };
        Returns: undefined;
      };
      preview_credit_plan: {
        Args: {
          p_first_due_date: string;
          p_installments: number;
          p_known_installment_amount?: string;
          p_mode?: Database['public']['Enums']['credit_mode'];
          p_principal: string;
          p_rate_percent: string;
          p_rate_type: Database['public']['Enums']['rate_type'];
        };
        Returns: {
          installment_amount: string;
          interest: string;
          total: string;
        }[];
      };
      pulse_email_deliveries: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      pulse_feedback_reports: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      receive_income: {
        Args: {
          p_expected_amount: string;
          p_idempotency_key: string;
          p_income_id: string;
        };
        Returns: string;
      };
      record_financial_event: {
        Args: {
          p_details?: Json;
          p_entity_id: string;
          p_entity_type: string;
          p_event_type: Database['public']['Enums']['financial_event_type'];
          p_user_id: string;
        };
        Returns: undefined;
      };
      refresh_my_financial_state: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      reminder_event: {
        Args: { p_days: number };
        Returns: Database['public']['Enums']['notification_type'];
      };
      require_user_id: { Args: Record<PropertyKey, never>; Returns: string };
      reschedule_simple_account: {
        Args: {
          p_account_id: string;
          p_expected_revision: string;
          p_new_due_date: string;
          p_reason: string;
          p_request_id?: string;
        };
        Returns: string;
      };
      reserve_feedback_reports: {
        Args: { p_limit?: number };
        Returns: {
          allow_create: boolean;
          area: string;
          created_at: string;
          feedback_description: string;
          feedback_type: string;
          lease_token: string;
          report_id: string;
        }[];
      };
      run_daily_maintenance: {
        Args: { p_horizon_days?: number; p_today?: string };
        Returns: Json;
      };
      set_category_hidden: {
        Args: { p_category_id: string; p_hidden: boolean };
        Returns: undefined;
      };
      settle_credit: {
        Args: {
          p_amount: number;
          p_credit_id: string;
          p_expected_contractual: string;
          p_expected_principal: string;
          p_idempotency_key: string;
        };
        Returns: string;
      };
      submit_feedback: {
        Args: {
          p_area: string;
          p_description: string;
          p_request_id: string;
          p_type: string;
        };
        Returns: string;
      };
      update_category: {
        Args: { p_category_id: string; p_name: string };
        Returns: string;
      };
      update_credit: {
        Args: {
          p_category_id: string;
          p_credit_id: string;
          p_creditor_name: string;
          p_description: string;
          p_expected_revision: string;
          p_first_due_date: string;
          p_installment_count: number;
          p_interest_rate: number;
          p_known_installment_amount: number;
          p_mode: Database['public']['Enums']['credit_mode'];
          p_principal: number;
          p_rate_type: Database['public']['Enums']['rate_type'];
          p_start_date: string;
          p_title: string;
        };
        Returns: string;
      };
      update_income: {
        Args: {
          p_amount: number;
          p_category_id: string;
          p_confirm_received?: boolean;
          p_description: string;
          p_expected_revision: string;
          p_frequency: Database['public']['Enums']['recurring_frequency'];
          p_income_id: string;
          p_is_recurring: boolean;
          p_scheduled_date: string;
          p_title: string;
        };
        Returns: string;
      };
      update_notification_preferences: {
        Args: { p_email_enabled: boolean };
        Returns: undefined;
      };
      update_profile: {
        Args: {
          p_avatar_url: string;
          p_first_name: string;
          p_last_name: string;
        };
        Returns: undefined;
      };
      update_simple_account: {
        Args: {
          p_account_id: string;
          p_amount: number;
          p_category_id: string;
          p_counterparty_name: string;
          p_description: string;
          p_due_date: string;
          p_expected_revision: string;
          p_title: string;
          p_type: Database['public']['Enums']['simple_account_type'];
        };
        Returns: string;
      };
      valid_money: { Args: { p_value: number }; Returns: boolean };
      validate_credit_mode: {
        Args: {
          p_installments: number;
          p_known_installment_amount: number;
          p_mode: Database['public']['Enums']['credit_mode'];
          p_principal: number;
          p_rate_percent: number;
          p_rate_type: Database['public']['Enums']['rate_type'];
        };
        Returns: undefined;
      };
      validate_credit_schedule_dates: {
        Args: { p_first_due_date: string; p_installments: number };
        Returns: undefined;
      };
    };
    Enums: {
      amortization_type: 'FIXED';
      credit_mode: 'CALCULATED' | 'KNOWN';
      credit_state: 'active' | 'completed' | 'liquidated';
      entity_scope: 'CREDIT' | 'SIMPLE_ACCOUNT' | 'INCOME';
      financial_event_type:
        | 'CREDIT_CREATED'
        | 'CREDIT_UPDATED'
        | 'CREDIT_DELETED'
        | 'CREDIT_COMPLETED'
        | 'CREDIT_SETTLED'
        | 'INSTALLMENT_PAID'
        | 'SIMPLE_ACCOUNT_CREATED'
        | 'SIMPLE_ACCOUNT_UPDATED'
        | 'SIMPLE_ACCOUNT_DELETED'
        | 'SIMPLE_ACCOUNT_PAYMENT'
        | 'SIMPLE_ACCOUNT_RESCHEDULED'
        | 'INCOME_CREATED'
        | 'INCOME_UPDATED'
        | 'INCOME_DELETED'
        | 'INCOME_RECEIVED'
        | 'INCOME_GENERATED'
        | 'STATUS_OVERDUE'
        | 'NOTIFICATION_CREATED';
      income_state: 'pending' | 'received';
      installment_state:
        | 'pending'
        | 'paid'
        | 'paid_late'
        | 'overdue'
        | 'cancelled'
        | 'settled';
      notification_type:
        | 'DUE_SOON'
        | 'DUE_TODAY'
        | 'OVERDUE_2_DAYS'
        | 'OVERDUE_7_DAYS'
        | 'PAYMENT_CONFIRMATION'
        | 'SYSTEM';
      rate_type: 'EA' | 'PERIODIC';
      recurring_frequency: 'WEEKLY' | 'SEMIMONTHLY' | 'MONTHLY';
      simple_account_state: 'pending' | 'overdue' | 'rescheduled' | 'paid';
      simple_account_type: 'ACCOUNT_PAYABLE' | 'ACCOUNT_RECEIVABLE';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  'public'
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] &
        DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] &
        DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema['Enums']
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      amortization_type: ['FIXED'],
      credit_mode: ['CALCULATED', 'KNOWN'],
      credit_state: ['active', 'completed', 'liquidated'],
      entity_scope: ['CREDIT', 'SIMPLE_ACCOUNT', 'INCOME'],
      financial_event_type: [
        'CREDIT_CREATED',
        'CREDIT_UPDATED',
        'CREDIT_DELETED',
        'CREDIT_COMPLETED',
        'CREDIT_SETTLED',
        'INSTALLMENT_PAID',
        'SIMPLE_ACCOUNT_CREATED',
        'SIMPLE_ACCOUNT_UPDATED',
        'SIMPLE_ACCOUNT_DELETED',
        'SIMPLE_ACCOUNT_PAYMENT',
        'SIMPLE_ACCOUNT_RESCHEDULED',
        'INCOME_CREATED',
        'INCOME_UPDATED',
        'INCOME_DELETED',
        'INCOME_RECEIVED',
        'INCOME_GENERATED',
        'STATUS_OVERDUE',
        'NOTIFICATION_CREATED',
      ],
      income_state: ['pending', 'received'],
      installment_state: [
        'pending',
        'paid',
        'paid_late',
        'overdue',
        'cancelled',
        'settled',
      ],
      notification_type: [
        'DUE_SOON',
        'DUE_TODAY',
        'OVERDUE_2_DAYS',
        'OVERDUE_7_DAYS',
        'PAYMENT_CONFIRMATION',
        'SYSTEM',
      ],
      rate_type: ['EA', 'PERIODIC'],
      recurring_frequency: ['WEEKLY', 'SEMIMONTHLY', 'MONTHLY'],
      simple_account_state: ['pending', 'overdue', 'rescheduled', 'paid'],
      simple_account_type: ['ACCOUNT_PAYABLE', 'ACCOUNT_RECEIVABLE'],
    },
  },
} as const;
