// Generato da Supabase (generate_typescript_types) sul progetto "cantiere".
// Va rigenerato dopo ogni migrazione che cambia le tabelle.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      clients: {
        Row: {
          created_at: string;
          email: string | null;
          id: string;
          name: string;
          notes: string | null;
          owner_id: string;
          phone: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email?: string | null;
          id?: string;
          name: string;
          notes?: string | null;
          owner_id?: string;
          phone?: string | null;
        };
        Update: {
          created_at?: string;
          email?: string | null;
          id?: string;
          name?: string;
          notes?: string | null;
          owner_id?: string;
          phone?: string | null;
        };
        Relationships: [];
      };
      inspections: {
        Row: {
          closed_at: string | null;
          id: string;
          owner_id: string;
          site_id: string;
          started_at: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          closed_at?: string | null;
          id?: string;
          owner_id?: string;
          site_id: string;
          started_at?: string;
          status?: string;
        };
        Update: {
          closed_at?: string | null;
          id?: string;
          owner_id?: string;
          site_id?: string;
          started_at?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inspections_site_id_owner_id_fkey";
            columns: ["site_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "sites";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      profiles: {
        Row: {
          business_name: string | null;
          created_at: string;
          owner_id: string;
        };
        ComputedFields: never;
        Insert: {
          business_name?: string | null;
          created_at?: string;
          owner_id?: string;
        };
        Update: {
          business_name?: string | null;
          created_at?: string;
          owner_id?: string;
        };
        Relationships: [];
      };
      sites: {
        Row: {
          address: string;
          client_id: string;
          created_at: string;
          id: string;
          owner_id: string;
        };
        ComputedFields: never;
        Insert: {
          address: string;
          client_id: string;
          created_at?: string;
          id?: string;
          owner_id?: string;
        };
        Update: {
          address?: string;
          client_id?: string;
          created_at?: string;
          id?: string;
          owner_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sites_client_id_owner_id_fkey";
            columns: ["client_id", "owner_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "owner_id"];
          },
        ];
      };
      voice_notes: {
        Row: {
          created_at: string;
          duration_ms: number;
          id: string;
          inspection_id: string;
          mime_type: string;
          owner_id: string;
          size_bytes: number;
          storage_path: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          duration_ms: number;
          id?: string;
          inspection_id: string;
          mime_type: string;
          owner_id?: string;
          size_bytes: number;
          storage_path: string;
        };
        Update: {
          created_at?: string;
          duration_ms?: number;
          id?: string;
          inspection_id?: string;
          mime_type?: string;
          owner_id?: string;
          size_bytes?: number;
          storage_path?: string;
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
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
