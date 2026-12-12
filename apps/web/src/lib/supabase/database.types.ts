// Generato da Supabase (generate_typescript_types) sul progetto "dexsite".
// Va rigenerato dopo ogni migrazione che cambia le tabelle.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      app_errors: {
        Row: {
          context: Json;
          created_at: string;
          digest: string | null;
          id: string;
          message: string;
          owner_id: string;
          page: string | null;
          source: string;
        };
        ComputedFields: never;
        Insert: {
          context?: Json;
          created_at?: string;
          digest?: string | null;
          id?: string;
          message: string;
          owner_id?: string;
          page?: string | null;
          source: string;
        };
        Update: {
          context?: Json;
          created_at?: string;
          digest?: string | null;
          id?: string;
          message?: string;
          owner_id?: string;
          page?: string | null;
          source?: string;
        };
        Relationships: [];
      };
      feedback: {
        Row: {
          body: string | null;
          context: Json;
          created_at: string;
          id: string;
          kind: string;
          owner_id: string;
          prompt: string | null;
          rating: number | null;
          screenshot_path: string | null;
        };
        ComputedFields: never;
        Insert: {
          body?: string | null;
          context?: Json;
          created_at?: string;
          id?: string;
          kind: string;
          owner_id?: string;
          prompt?: string | null;
          rating?: number | null;
          screenshot_path?: string | null;
        };
        Update: {
          body?: string | null;
          context?: Json;
          created_at?: string;
          id?: string;
          kind?: string;
          owner_id?: string;
          prompt?: string | null;
          rating?: number | null;
          screenshot_path?: string | null;
        };
        Relationships: [];
      };
      billing: {
        Row: {
          owner_id: string;
          trial_ends_at: string;
          free: boolean;
          stripe_customer_id: string | null;
          stripe_subscription_id: string | null;
          status: string | null;
          cancel_at_period_end: boolean;
          cancel_at: string | null;
          current_period_end: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          owner_id: string;
          trial_ends_at?: string;
          free?: boolean;
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          status?: string | null;
          cancel_at_period_end?: boolean;
          cancel_at?: string | null;
          current_period_end?: string | null;
          updated_at?: string;
        };
        Update: {
          owner_id?: string;
          trial_ends_at?: string;
          free?: boolean;
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          status?: string | null;
          cancel_at_period_end?: boolean;
          cancel_at?: string | null;
          current_period_end?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      billing_details: {
        Row: {
          address_line: string;
          city: string;
          company_name: string | null;
          first_name: string | null;
          kind: string;
          last_name: string | null;
          owner_id: string;
          pec: string | null;
          postal_code: string;
          province: string;
          sdi_code: string | null;
          tax_code: string | null;
          updated_at: string;
          vat_number: string | null;
        };
        Insert: {
          address_line: string;
          city: string;
          company_name?: string | null;
          first_name?: string | null;
          kind: string;
          last_name?: string | null;
          owner_id: string;
          pec?: string | null;
          postal_code: string;
          province: string;
          sdi_code?: string | null;
          tax_code?: string | null;
          updated_at?: string;
          vat_number?: string | null;
        };
        Update: {
          address_line?: string;
          city?: string;
          company_name?: string | null;
          first_name?: string | null;
          kind?: string;
          last_name?: string | null;
          owner_id?: string;
          pec?: string | null;
          postal_code?: string;
          province?: string;
          sdi_code?: string | null;
          tax_code?: string | null;
          updated_at?: string;
          vat_number?: string | null;
        };
        Relationships: [];
      };
      billing_invoices: {
        Row: {
          amount_cents: number;
          attempts: number;
          created_at: string;
          error: string | null;
          fic_document_id: number | null;
          fic_number: string | null;
          id: string;
          owner_id: string;
          paid_at: string;
          pdf_url: string | null;
          sdi_status: string | null;
          status: string;
          stripe_invoice_id: string;
          updated_at: string;
        };
        Insert: {
          amount_cents: number;
          attempts?: number;
          created_at?: string;
          error?: string | null;
          fic_document_id?: number | null;
          fic_number?: string | null;
          id?: string;
          owner_id: string;
          paid_at: string;
          pdf_url?: string | null;
          sdi_status?: string | null;
          status?: string;
          stripe_invoice_id: string;
          updated_at?: string;
        };
        Update: {
          amount_cents?: number;
          attempts?: number;
          created_at?: string;
          error?: string | null;
          fic_document_id?: number | null;
          fic_number?: string | null;
          id?: string;
          owner_id?: string;
          paid_at?: string;
          pdf_url?: string | null;
          sdi_status?: string | null;
          status?: string;
          stripe_invoice_id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      catalog_items: {
        Row: {
          created_at: string;
          id: string;
          material_cost: number | null;
          kind: string;
          included_material: string | null;
          material_included: boolean;
          name: string;
          owner_id: string;
          price: number | null;
          synonyms: string[];
          unit: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          material_cost?: number | null;
          kind?: string;
          included_material?: string | null;
          material_included?: boolean;
          name: string;
          owner_id?: string;
          price?: number | null;
          synonyms?: string[];
          unit?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          material_cost?: number | null;
          kind?: string;
          included_material?: string | null;
          material_included?: boolean;
          name?: string;
          owner_id?: string;
          price?: number | null;
          synonyms?: string[];
          unit?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      clients: {
        Row: {
          address: string | null;
          created_at: string;
          email: string | null;
          id: string;
          name: string;
          notes: string | null;
          owner_id: string;
          phone: string | null;
          tax_code: string | null;
          vat_number: string | null;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          created_at?: string;
          email?: string | null;
          id?: string;
          name: string;
          notes?: string | null;
          owner_id?: string;
          phone?: string | null;
          tax_code?: string | null;
          vat_number?: string | null;
        };
        Update: {
          address?: string | null;
          created_at?: string;
          email?: string | null;
          id?: string;
          name?: string;
          notes?: string | null;
          owner_id?: string;
          phone?: string | null;
          tax_code?: string | null;
          vat_number?: string | null;
        };
        Relationships: [];
      };
      inspection_items: {
        Row: {
          blocks_price: boolean;
          client_id: string | null;
          due_date: string | null;
          due_time: string | null;
          catalog_guess_id: string | null;
          catalog_item_id: string | null;
          material_cost: number | null;
          spoken_price: number | null;
          kind: string | null;
          labor_qty: number | null;
          labor_unit: string | null;
          labor_included: boolean;
          spoken_title: string | null;
          included_material: string | null;
          material_included: boolean;
          unit_price: number | null;
          created_at: string;
          detail: string | null;
          done: boolean;
          excluded: boolean;
          id: string;
          inspection_id: string | null;
          linked_item_id: string | null;
          owner_id: string;
          quantity: number | null;
          room: string | null;
          sort_order: number;
          source_note_id: string | null;
          title: string;
          touched: boolean;
          unit: string | null;
          updated_at: string;
          visibility: string;
          zone: string;
        };
        ComputedFields: never;
        Insert: {
          blocks_price?: boolean;
          client_id?: string | null;
          due_date?: string | null;
          due_time?: string | null;
          catalog_guess_id?: string | null;
          catalog_item_id?: string | null;
          material_cost?: number | null;
          spoken_price?: number | null;
          kind?: string | null;
          labor_qty?: number | null;
          labor_unit?: string | null;
          labor_included?: boolean;
          spoken_title?: string | null;
          included_material?: string | null;
          material_included?: boolean;
          unit_price?: number | null;
          created_at?: string;
          detail?: string | null;
          done?: boolean;
          excluded?: boolean;
          id?: string;
          inspection_id?: string | null;
          linked_item_id?: string | null;
          owner_id?: string;
          quantity?: number | null;
          room?: string | null;
          sort_order?: number;
          source_note_id?: string | null;
          title: string;
          touched?: boolean;
          unit?: string | null;
          updated_at?: string;
          visibility?: string;
          zone: string;
        };
        Update: {
          blocks_price?: boolean;
          client_id?: string | null;
          due_date?: string | null;
          due_time?: string | null;
          catalog_guess_id?: string | null;
          catalog_item_id?: string | null;
          material_cost?: number | null;
          spoken_price?: number | null;
          kind?: string | null;
          labor_qty?: number | null;
          labor_unit?: string | null;
          labor_included?: boolean;
          spoken_title?: string | null;
          included_material?: string | null;
          material_included?: boolean;
          unit_price?: number | null;
          created_at?: string;
          detail?: string | null;
          done?: boolean;
          excluded?: boolean;
          id?: string;
          inspection_id?: string | null;
          linked_item_id?: string | null;
          owner_id?: string;
          quantity?: number | null;
          room?: string | null;
          sort_order?: number;
          source_note_id?: string | null;
          title?: string;
          touched?: boolean;
          unit?: string | null;
          updated_at?: string;
          visibility?: string;
          zone?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inspection_items_client_id_owner_id_fkey";
            columns: ["client_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "owner_id"];
          },
          {
            foreignKeyName: "inspection_items_catalog_guess_id_owner_id_fkey";
            columns: ["catalog_guess_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "catalog_items";
            referencedColumns: ["id", "owner_id"];
          },
          {
            foreignKeyName: "inspection_items_catalog_item_id_owner_id_fkey";
            columns: ["catalog_item_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "catalog_items";
            referencedColumns: ["id", "owner_id"];
          },
          {
            foreignKeyName: "inspection_items_inspection_id_owner_id_fkey";
            columns: ["inspection_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "inspections";
            referencedColumns: ["id", "owner_id"];
          },
          {
            foreignKeyName: "inspection_items_linked_item_id_owner_id_fkey";
            columns: ["linked_item_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "inspection_items";
            referencedColumns: ["id", "owner_id"];
          },
          {
            foreignKeyName: "inspection_items_source_note_id_owner_id_fkey";
            columns: ["source_note_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "voice_notes";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      inspection_photos: {
        Row: {
          created_at: string;
          id: string;
          inspection_id: string;
          item_id: string | null;
          owner_id: string;
          size_bytes: number;
          storage_path: string;
        };
        Insert: {
          created_at?: string;
          id: string;
          inspection_id: string;
          item_id?: string | null;
          owner_id?: string;
          size_bytes: number;
          storage_path: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          inspection_id?: string;
          item_id?: string | null;
          owner_id?: string;
          size_bytes?: number;
          storage_path?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inspection_photos_inspection_id_owner_id_fkey";
            columns: ["inspection_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "inspections";
            referencedColumns: ["id", "owner_id"];
          },
          {
            foreignKeyName: "inspection_photos_item_id_inspection_id_owner_id_fkey";
            columns: ["item_id", "inspection_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "inspection_items";
            referencedColumns: ["id", "inspection_id", "owner_id"];
          },
        ];
      };
      inspections: {
        Row: {
          closed_at: string | null;
          id: string;
          owner_id: string;
          client_id: string | null;
          address: string | null;
          lat: number | null;
          lng: number | null;
          labor_total_qty: number | null;
          labor_total_unit: string | null;
          labor_total_price: number | null;
          labor_seen_hours: number | null;
          labor_seen_days: number | null;
          location_accuracy: number | null;
          started_at: string;
          status: string;
          client_hint: Json | null;
          title: string | null;
          title_source: string | null;
        };
        ComputedFields: never;
        Insert: {
          closed_at?: string | null;
          id?: string;
          owner_id?: string;
          client_id?: string | null;
          address?: string | null;
          lat?: number | null;
          lng?: number | null;
          labor_total_qty?: number | null;
          labor_total_unit?: string | null;
          labor_total_price?: number | null;
          labor_seen_hours?: number | null;
          labor_seen_days?: number | null;
          location_accuracy?: number | null;
          started_at?: string;
          status?: string;
          client_hint?: Json | null;
          title?: string | null;
          title_source?: string | null;
        };
        Update: {
          closed_at?: string | null;
          id?: string;
          owner_id?: string;
          client_id?: string | null;
          address?: string | null;
          lat?: number | null;
          lng?: number | null;
          labor_total_qty?: number | null;
          labor_total_unit?: string | null;
          labor_total_price?: number | null;
          labor_seen_hours?: number | null;
          labor_seen_days?: number | null;
          location_accuracy?: number | null;
          started_at?: string;
          status?: string;
          client_hint?: Json | null;
          title?: string | null;
          title_source?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "inspections_client_fk";
            columns: ["client_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      profiles: {
        Row: {
          business_name: string | null;
          created_at: string;
          default_conditions: string | null;
          default_markup: number | null;
          price_rounding: string;
          default_included_notes: string | null;
          default_excluded_notes: string | null;
          default_price_view: string;
          default_group_mode: string;
          pdf_brand: boolean;
          pdf_signature: boolean;
          guide_step: string;
          first_name: string | null;
          last_name: string | null;
          start_hidden: boolean;
          default_vat_rate: number;
          hourly_cost: number | null;
          hourly_rate: number | null;
          daily_rate: number | null;
          owner_id: string;
          theme_bg: string;
          vat_number: string | null;
          phone: string | null;
          contact_email: string | null;
          address: string | null;
          logo_path: string | null;
          terms_accepted_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          business_name?: string | null;
          created_at?: string;
          default_conditions?: string | null;
          default_markup?: number | null;
          price_rounding?: string;
          default_included_notes?: string | null;
          default_excluded_notes?: string | null;
          default_price_view?: string;
          default_group_mode?: string;
          pdf_brand?: boolean;
          pdf_signature?: boolean;
          guide_step?: string;
          first_name?: string | null;
          last_name?: string | null;
          start_hidden?: boolean;
          default_vat_rate?: number;
          hourly_cost?: number | null;
          hourly_rate?: number | null;
          daily_rate?: number | null;
          owner_id?: string;
          theme_bg?: string;
          vat_number?: string | null;
          phone?: string | null;
          contact_email?: string | null;
          address?: string | null;
          logo_path?: string | null;
          terms_accepted_at?: string | null;
        };
        Update: {
          business_name?: string | null;
          created_at?: string;
          default_conditions?: string | null;
          default_markup?: number | null;
          price_rounding?: string;
          default_included_notes?: string | null;
          default_excluded_notes?: string | null;
          default_price_view?: string;
          default_group_mode?: string;
          pdf_brand?: boolean;
          pdf_signature?: boolean;
          guide_step?: string;
          first_name?: string | null;
          last_name?: string | null;
          start_hidden?: boolean;
          default_vat_rate?: number;
          hourly_cost?: number | null;
          hourly_rate?: number | null;
          daily_rate?: number | null;
          owner_id?: string;
          theme_bg?: string;
          vat_number?: string | null;
          phone?: string | null;
          contact_email?: string | null;
          address?: string | null;
          logo_path?: string | null;
          terms_accepted_at?: string | null;
        };
        Relationships: [];
      };
      quotes: {
        Row: {
          conditions: string | null;
          created_at: string;
          discount: number | null;
          excluded_notes: string | null;
          group_mode: string;
          group_settings: NonNullable<Json>;
          id: string;
          included_notes: string | null;
          hourly_rate: number | null;
          daily_rate: number | null;
          material_markup: number | null;
          price_rounding: string;
          status: string;
          sent_at: string | null;
          decided_at: string | null;
          lost_reason: string | null;
          number: number | null;
          number_year: number | null;
          sent_snapshot: Json | null;
          inspection_id: string;
          owner_id: string;
          updated_at: string;
          vat_rate: number;
        };
        ComputedFields: never;
        Insert: {
          conditions?: string | null;
          created_at?: string;
          discount?: number | null;
          excluded_notes?: string | null;
          group_mode?: string;
          group_settings?: NonNullable<Json>;
          id?: string;
          included_notes?: string | null;
          hourly_rate?: number | null;
          daily_rate?: number | null;
          material_markup?: number | null;
          price_rounding?: string;
          status?: string;
          sent_at?: string | null;
          decided_at?: string | null;
          lost_reason?: string | null;
          number?: number | null;
          number_year?: number | null;
          sent_snapshot?: Json | null;
          inspection_id: string;
          owner_id?: string;
          updated_at?: string;
          vat_rate?: number;
        };
        Update: {
          conditions?: string | null;
          created_at?: string;
          discount?: number | null;
          excluded_notes?: string | null;
          group_mode?: string;
          group_settings?: NonNullable<Json>;
          id?: string;
          included_notes?: string | null;
          hourly_rate?: number | null;
          daily_rate?: number | null;
          material_markup?: number | null;
          price_rounding?: string;
          status?: string;
          sent_at?: string | null;
          decided_at?: string | null;
          lost_reason?: string | null;
          number?: number | null;
          number_year?: number | null;
          sent_snapshot?: Json | null;
          inspection_id?: string;
          owner_id?: string;
          updated_at?: string;
          vat_rate?: number;
        };
        Relationships: [
          {
            foreignKeyName: "quotes_inspection_id_owner_id_fkey";
            columns: ["inspection_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "inspections";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      removed_items: {
        Row: {
          created_at: string;
          id: string;
          inspection_id: string;
          owner_id: string;
          title_key: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          inspection_id: string;
          owner_id?: string;
          title_key: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          inspection_id?: string;
          owner_id?: string;
          title_key?: string;
        };
        Relationships: [];
      };
      stripe_events: {
        Row: {
          id: string;
          type: string;
          received_at: string;
        };
        ComputedFields: never;
        Insert: {
          id: string;
          type: string;
          received_at?: string;
        };
        Update: {
          id?: string;
          type?: string;
          received_at?: string;
        };
        Relationships: [];
      };
      voice_notes: {
        Row: {
          claimed_at: string | null;
          created_at: string;
          duration_ms: number;
          error: string | null;
          id: string;
          inspection_id: string;
          mime_type: string;
          owner_id: string;
          processed_at: string | null;
          size_bytes: number;
          status: string;
          storage_path: string;
          transcript: string | null;
        };
        ComputedFields: never;
        Insert: {
          claimed_at?: string | null;
          created_at?: string;
          duration_ms: number;
          error?: string | null;
          id?: string;
          inspection_id: string;
          mime_type: string;
          owner_id?: string;
          processed_at?: string | null;
          size_bytes: number;
          status?: string;
          storage_path: string;
          transcript?: string | null;
        };
        Update: {
          claimed_at?: string | null;
          created_at?: string;
          duration_ms?: number;
          error?: string | null;
          id?: string;
          inspection_id?: string;
          mime_type?: string;
          owner_id?: string;
          processed_at?: string | null;
          size_bytes?: number;
          status?: string;
          storage_path?: string;
          transcript?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "voice_notes_inspection_id_owner_id_fkey";
            columns: ["inspection_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "inspections";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      reserve_quote_number: {
        Args: { p_quote_id: string };
        Returns: { number: number; number_year: number }[];
      };
      reopen_inspection: {
        Args: { p_id: string };
        Returns: boolean;
      };
      search_inspections: {
        Args: { q: string };
        Returns: string[];
      };
      set_inspection_title: {
        Args: { p_id: string; p_title: string | null; p_source: string | null };
        Returns: boolean;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
