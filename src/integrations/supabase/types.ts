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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      bible_highlights: {
        Row: {
          book: string
          chapter: number
          color: string | null
          created_at: string
          end_offset: number
          id: string
          start_offset: number
          text: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          book: string
          chapter: number
          color?: string | null
          created_at?: string
          end_offset: number
          id?: string
          start_offset: number
          text: string
          user_id: string
        }
        Update: {
          book?: string
          chapter?: number
          color?: string | null
          created_at?: string
          end_offset?: number
          id?: string
          start_offset?: number
          text?: string
          user_id?: string
        }
        Relationships: []
      }
      bible_notes: {
        Row: {
          book: string
          chapter: number
          content: string
          created_at: string
          id: string
          position_offset: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          book: string
          chapter: number
          content: string
          created_at?: string
          id?: string
          position_offset: number
          updated_at?: string
          user_id: string
        }
        Update: {
          book?: string
          chapter?: number
          content?: string
          created_at?: string
          id?: string
          position_offset?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      commentaries: {
        Row: {
          author: string | null
          cover_image_url: string | null
          created_at: string
          extracted_text: string | null
          id: string
          pdf_url: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          cover_image_url?: string | null
          created_at?: string
          extracted_text?: string | null
          id?: string
          pdf_url: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          author?: string | null
          cover_image_url?: string | null
          created_at?: string
          extracted_text?: string | null
          id?: string
          pdf_url?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      commentary_highlights: {
        Row: {
          color: string | null
          commentary_id: string
          created_at: string
          end_offset: number
          id: string
          start_offset: number
          text: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          commentary_id: string
          created_at?: string
          end_offset: number
          id?: string
          start_offset: number
          text: string
          user_id: string
        }
        Update: {
          color?: string | null
          commentary_id?: string
          created_at?: string
          end_offset?: number
          id?: string
          start_offset?: number
          text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "commentary_highlights_commentary_id_fkey"
            columns: ["commentary_id"]
            isOneToOne: false
            referencedRelation: "commentaries"
            referencedColumns: ["id"]
          },
        ]
      }
      commentary_notes: {
        Row: {
          commentary_id: string
          content: string
          created_at: string
          id: string
          position_offset: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          commentary_id: string
          content: string
          created_at?: string
          id?: string
          position_offset: number
          updated_at?: string
          user_id: string
        }
        Update: {
          commentary_id?: string
          content?: string
          created_at?: string
          id?: string
          position_offset?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notes: {
        Row: {
          bookmarks: NonNullable<Json>
          content: string | null
          created_at: string
          id: string
          tags: string[] | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bookmarks?: NonNullable<Json>
          content?: string | null
          created_at?: string
          id?: string
          tags?: string[] | null
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bookmarks?: NonNullable<Json>
          content?: string | null
          created_at?: string
          id?: string
          tags?: string[] | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          hero_dimming: number | null
          hero_image: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          hero_dimming?: number | null
          hero_image?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          hero_dimming?: number | null
          hero_image?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      sermons: {
        Row: {
          blocks: NonNullable<Json>
          created_at: string
          id: string
          pages: Json | null
          subtitle: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          blocks?: NonNullable<Json>
          created_at?: string
          id?: string
          pages?: Json | null
          subtitle?: string | null
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          blocks?: NonNullable<Json>
          created_at?: string
          id?: string
          pages?: Json | null
          subtitle?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sermons_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
