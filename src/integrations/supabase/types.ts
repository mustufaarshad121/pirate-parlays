export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      app_config: {
        Row: {
          key: string
          needs_client_confirmation: boolean
          note: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          needs_client_confirmation?: boolean
          note?: string | null
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          needs_client_confirmation?: boolean
          note?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      entries: {
        Row: {
          created_at: string
          group_id: string | null
          group_size: number
          id: string
          slate_id: string
          status: string
          submitted_at: string
          updated_at: string
          user_id: string
          wager_amount: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id?: string | null
          group_size: number
          id?: string
          slate_id: string
          status?: string
          submitted_at?: string
          updated_at?: string
          user_id: string
          wager_amount: number
        }
        Update: {
          created_at?: string
          group_id?: string | null
          group_size?: number
          id?: string
          slate_id?: string
          status?: string
          submitted_at?: string
          updated_at?: string
          user_id?: string
          wager_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "entries_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entries_slate_id_fkey"
            columns: ["slate_id"]
            isOneToOne: false
            referencedRelation: "slates"
            referencedColumns: ["id"]
          },
        ]
      }
      entry_picks: {
        Row: {
          created_at: string
          entry_id: string
          event_id: string
          id: string
          selection: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entry_id: string
          event_id: string
          id?: string
          selection: string
        }
        Update: {
          created_at?: string
          entry_id?: string
          event_id?: string
          id?: string
          selection?: string
        }
        Relationships: [
          {
            foreignKeyName: "entry_picks_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entry_picks_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "slate_events"
            referencedColumns: ["id"]
          },
        ]
      }
      group_members: {
        Row: {
          group_id: string
          id: string
          joined_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          id?: string
          joined_at?: string
          user_id: string
        }
        Update: {
          group_id?: string
          id?: string
          joined_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      group_messages: {
        Row: {
          body: string
          created_at: string
          group_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          group_id: string
          id?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          group_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_messages_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          entry_amount: number
          group_size: number
          id: string
          is_private: boolean
          locked_at: string | null
          name: string | null
          slate_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          entry_amount: number
          group_size: number
          id?: string
          is_private?: boolean
          locked_at?: string | null
          name?: string | null
          slate_id: string
          status?: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          entry_amount?: number
          group_size?: number
          id?: string
          is_private?: boolean
          locked_at?: string | null
          name?: string | null
          slate_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "groups_slate_id_fkey"
            columns: ["slate_id"]
            isOneToOne: false
            referencedRelation: "slates"
            referencedColumns: ["id"]
          },
        ]
      }
      picks: {
        Row: {
          event_id: string
          group_id: string
          id: string
          selection: string
          submitted_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          group_id: string
          id?: string
          selection: string
          submitted_at?: string
          user_id: string
        }
        Update: {
          event_id?: string
          group_id?: string
          id?: string
          selection?: string
          submitted_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "picks_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "slate_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "picks_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          balance: number
          created_at: string
          display_name: string | null
          id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          created_at?: string
          display_name?: string | null
          id: string
          username: string
        }
        Update: {
          balance?: number
          created_at?: string
          display_name?: string | null
          id?: string
          username?: string
        }
        Relationships: []
      }
      slate_events: {
        Row: {
          away_team: string
          created_at: string
          home_team: string
          id: string
          result: string | null
          slate_id: string
          sort_order: number
          starts_at: string | null
        }
        ComputedFields: never
        Insert: {
          away_team: string
          created_at?: string
          home_team: string
          id?: string
          result?: string | null
          slate_id: string
          sort_order?: number
          starts_at?: string | null
        }
        Update: {
          away_team?: string
          created_at?: string
          home_team?: string
          id?: string
          result?: string | null
          slate_id?: string
          sort_order?: number
          starts_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "slate_events_slate_id_fkey"
            columns: ["slate_id"]
            isOneToOne: false
            referencedRelation: "slates"
            referencedColumns: ["id"]
          },
        ]
      }
      slates: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          league: string
          lock_at: string
          name: string
          starts_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          league: string
          lock_at: string
          name: string
          starts_at: string
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          league?: string
          lock_at?: string
          name?: string
          starts_at?: string
          status?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      group_visible_profiles: {
        Row: {
          display_name: string | null
          id: string | null
          username: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      app_config_has_number: {
        Args: { _key: string; _val: number }
        Returns: boolean
      }
      create_grouping_game: {
        Args: {
          _events: Json
          _league: string
          _lock_at: string
          _name: string
        }
        Returns: string
      }
      current_user_group_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      gen_group_code: { Args: Record<PropertyKey, never>; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      join_group_internal: {
        Args: { _group_id: string; _user_id: string }
        Returns: string
      }
      lock_due_groups: { Args: Record<PropertyKey, never>; Returns: number }
      quick_match: {
        Args: { _entry: number; _size: number; _slate_id: string }
        Returns: string
      }
      submit_entry: {
        Args: { _picks: Json; _size: number; _slate_id: string; _wager: number }
        Returns: string
      }
      submit_picks: {
        Args: { _group_id: string; _picks: Json }
        Returns: number
      }
      try_form_group: {
        Args: { _size: number; _slate_id: string; _wager: number }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
