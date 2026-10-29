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
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      app_user_connections: {
        Row: {
          connection_key_ciphertext: string
          connector_id: string
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          connection_key_ciphertext: string
          connector_id: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          connection_key_ciphertext?: string
          connector_id?: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      chat_conversations: {
        Row: {
          created_at: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          role: string
          user_id: string
        }
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_conversation_owner_fkey"
            columns: ["conversation_id", "user_id"]
            isOneToOne: false
            referencedRelation: "chat_conversations"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      courses: {
        Row: {
          category: string | null
          completed_at: string | null
          created_at: string
          hours_spent: number
          id: string
          next_lesson: string | null
          notes: string | null
          platform: string | null
          progress: number
          start_date: string | null
          status: Database["public"]["Enums"]["course_status"]
          tags: string[]
          title: string
          topic: string | null
          updated_at: string
          url: string | null
          user_id: string
        }
        Insert: {
          category?: string | null
          completed_at?: string | null
          created_at?: string
          hours_spent?: number
          id?: string
          next_lesson?: string | null
          notes?: string | null
          platform?: string | null
          progress?: number
          start_date?: string | null
          status?: Database["public"]["Enums"]["course_status"]
          tags?: string[]
          title: string
          topic?: string | null
          updated_at?: string
          url?: string | null
          user_id: string
        }
        Update: {
          category?: string | null
          completed_at?: string | null
          created_at?: string
          hours_spent?: number
          id?: string
          next_lesson?: string | null
          notes?: string | null
          platform?: string | null
          progress?: number
          start_date?: string | null
          status?: Database["public"]["Enums"]["course_status"]
          tags?: string[]
          title?: string
          topic?: string | null
          updated_at?: string
          url?: string | null
          user_id?: string
        }
        Relationships: []
      }
      internships: {
        Row: {
          apply_url: string | null
          company: string
          created_at: string
          deadline: string | null
          id: string
          location: string | null
          match_score: number
          mode: string | null
          role: string
          skills: string[]
          status: Database["public"]["Enums"]["internship_status"]
          stipend: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          apply_url?: string | null
          company: string
          created_at?: string
          deadline?: string | null
          id?: string
          location?: string | null
          match_score?: number
          mode?: string | null
          role: string
          skills?: string[]
          status?: Database["public"]["Enums"]["internship_status"]
          stipend?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          apply_url?: string | null
          company?: string
          created_at?: string
          deadline?: string | null
          id?: string
          location?: string | null
          match_score?: number
          mode?: string | null
          role?: string
          skills?: string[]
          status?: Database["public"]["Enums"]["internship_status"]
          stipend?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          branch: string | null
          created_at: string
          focus_hours: number
          id: string
          name: string
          primary_goal: string | null
          streak: number
          updated_at: string
          year: string | null
        }
        Insert: {
          branch?: string | null
          created_at?: string
          focus_hours?: number
          id: string
          name?: string
          primary_goal?: string | null
          streak?: number
          updated_at?: string
          year?: string | null
        }
        Update: {
          branch?: string | null
          created_at?: string
          focus_hours?: number
          id?: string
          name?: string
          primary_goal?: string | null
          streak?: number
          updated_at?: string
          year?: string | null
        }
        Relationships: []
      }
      projects: {
        Row: {
          created_at: string
          description: string | null
          figma_url: string | null
          github_url: string | null
          id: string
          live_url: string | null
          name: string
          next_step: string | null
          notes: string | null
          progress: number
          status: Database["public"]["Enums"]["project_status"]
          tech_stack: string[]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          figma_url?: string | null
          github_url?: string | null
          id?: string
          live_url?: string | null
          name: string
          next_step?: string | null
          notes?: string | null
          progress?: number
          status?: Database["public"]["Enums"]["project_status"]
          tech_stack?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          figma_url?: string | null
          github_url?: string | null
          id?: string
          live_url?: string | null
          name?: string
          next_step?: string | null
          notes?: string | null
          progress?: number
          status?: Database["public"]["Enums"]["project_status"]
          tech_stack?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      routine_tasks: {
        Row: {
          actual_end_time: string | null
          actual_start_time: string | null
          bucket: Database["public"]["Enums"]["routine_bucket"]
          category: string | null
          completed: boolean
          created_at: string
          end_time: string | null
          id: string
          note: string | null
          position: number
          priority: Database["public"]["Enums"]["task_priority"]
          start_time: string | null
          task_date: string
          task_name: string
          time_label: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          actual_end_time?: string | null
          actual_start_time?: string | null
          bucket?: Database["public"]["Enums"]["routine_bucket"]
          category?: string | null
          completed?: boolean
          created_at?: string
          end_time?: string | null
          id?: string
          note?: string | null
          position?: number
          priority?: Database["public"]["Enums"]["task_priority"]
          start_time?: string | null
          task_date?: string
          task_name: string
          time_label?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          actual_end_time?: string | null
          actual_start_time?: string | null
          bucket?: Database["public"]["Enums"]["routine_bucket"]
          category?: string | null
          completed?: boolean
          created_at?: string
          end_time?: string | null
          id?: string
          note?: string | null
          position?: number
          priority?: Database["public"]["Enums"]["task_priority"]
          start_time?: string | null
          task_date?: string
          task_name?: string
          time_label?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      trends: {
        Row: {
          blurb: string | null
          created_at: string
          id: string
          momentum: Database["public"]["Enums"]["trend_momentum"]
          tags: string[]
          topic: string
          updated_at: string
          user_id: string
        }
        Insert: {
          blurb?: string | null
          created_at?: string
          id?: string
          momentum?: Database["public"]["Enums"]["trend_momentum"]
          tags?: string[]
          topic: string
          updated_at?: string
          user_id: string
        }
        Update: {
          blurb?: string | null
          created_at?: string
          id?: string
          momentum?: Database["public"]["Enums"]["trend_momentum"]
          tags?: string[]
          topic?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      course_status: "Not Started" | "In Progress" | "Completed"
      internship_status: "New" | "Applied" | "Shortlisted"
      project_status: "Planning" | "Building" | "Review" | "Shipped"
      routine_bucket: "morning" | "afternoon" | "evening"
      task_priority: "Low" | "Medium" | "High"
      trend_momentum: "Hot" | "Rising" | "Steady"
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
      course_status: ["Not Started", "In Progress", "Completed"],
      internship_status: ["New", "Applied", "Shortlisted"],
      project_status: ["Planning", "Building", "Review", "Shipped"],
      routine_bucket: ["morning", "afternoon", "evening"],
      task_priority: ["Low", "Medium", "High"],
      trend_momentum: ["Hot", "Rising", "Steady"],
    },
  },
} as const
