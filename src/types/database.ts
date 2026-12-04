export type FamilyRole = "admin" | "member";
export type WorshipCategory =
  | "fard"
  | "nafilah"
  | "quran"
  | "dhikr"
  | "charity"
  | "other";
export type WorshipType = "boolean" | "quantity";
export type WorshipFrequency = "daily" | "weekly" | "custom";
export type CompletionStatus = "completed" | "cancelled";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          avatar_url: string | null;
          is_platform_owner: boolean;
          hide_from_leaderboard: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string;
          avatar_url?: string | null;
          is_platform_owner?: boolean;
          hide_from_leaderboard?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          full_name?: string;
          avatar_url?: string | null;
          hide_from_leaderboard?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      families: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          created_by: string;
          is_active: boolean;
          archived_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          created_by: string;
          is_active?: boolean;
          archived_at?: string | null;
          created_at?: string;
        };
        Update: {
          name?: string;
          description?: string | null;
          is_active?: boolean;
          archived_at?: string | null;
        };
        Relationships: [];
      };
      family_members: {
        Row: {
          id: string;
          family_id: string;
          user_id: string;
          role: FamilyRole;
          is_active: boolean;
          joined_at: string;
          left_at: string | null;
        };
        Insert: {
          id?: string;
          family_id: string;
          user_id: string;
          role?: FamilyRole;
          is_active?: boolean;
          joined_at?: string;
          left_at?: string | null;
        };
        Update: {
          role?: FamilyRole;
          is_active?: boolean;
          left_at?: string | null;
        };
        Relationships: [];
      };
      family_invites: {
        Row: {
          id: string;
          family_id: string;
          code: string;
          created_by: string;
          max_uses: number | null;
          uses_count: number;
          expires_at: string | null;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          code: string;
          created_by: string;
          max_uses?: number | null;
          uses_count?: number;
          expires_at?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          max_uses?: number | null;
          expires_at?: string | null;
          is_active?: boolean;
        };
        Relationships: [];
      };
      family_settings: {
        Row: {
          family_id: string;
          timezone: string;
          allow_48h_edit: boolean;
          show_leaderboard_points: boolean;
          updated_at: string;
        };
        Insert: {
          family_id: string;
          timezone?: string;
          allow_48h_edit?: boolean;
          show_leaderboard_points?: boolean;
          updated_at?: string;
        };
        Update: {
          timezone?: string;
          allow_48h_edit?: boolean;
          show_leaderboard_points?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      worships: {
        Row: {
          id: string;
          family_id: string;
          title: string;
          description: string | null;
          category: WorshipCategory;
          type: WorshipType;
          unit: string | null;
          target_value: number;
          points: number;
          is_private: boolean;
          created_by: string;
          is_active: boolean;
          archived_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          title: string;
          description?: string | null;
          category?: WorshipCategory;
          type?: WorshipType;
          unit?: string | null;
          target_value?: number;
          points?: number;
          is_private?: boolean;
          created_by: string;
          is_active?: boolean;
          archived_at?: string | null;
          created_at?: string;
        };
        Update: {
          title?: string;
          description?: string | null;
          category?: WorshipCategory;
          type?: WorshipType;
          unit?: string | null;
          target_value?: number;
          points?: number;
          is_active?: boolean;
          archived_at?: string | null;
        };
        Relationships: [];
      };
      worship_completions: {
        Row: {
          id: string;
          family_id: string;
          worship_id: string;
          user_id: string;
          target_date: string;
          value: number;
          status: CompletionStatus;
          idempotency_key: string;
          completed_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          worship_id: string;
          user_id: string;
          target_date: string;
          value?: number;
          status?: CompletionStatus;
          idempotency_key: string;
          completed_at?: string;
          updated_at?: string;
        };
        Update: {
          value?: number;
          status?: CompletionStatus;
          updated_at?: string;
        };
        Relationships: [];
      };
      worship_assignments: {
        Row: {
          id: string;
          worship_id: string;
          user_id: string;
          is_active: boolean;
          assigned_at: string;
        };
        Insert: {
          id?: string;
          worship_id: string;
          user_id: string;
          is_active?: boolean;
          assigned_at?: string;
        };
        Update: {
          is_active?: boolean;
        };
        Relationships: [];
      };
      worship_schedules: {
        Row: {
          id: string;
          worship_id: string;
          frequency: WorshipFrequency;
          days_of_week: number[] | null;
          start_date: string;
          end_date: string | null;
        };
        Insert: {
          id?: string;
          worship_id: string;
          frequency?: WorshipFrequency;
          days_of_week?: number[] | null;
          start_date?: string;
          end_date?: string | null;
        };
        Update: {
          frequency?: WorshipFrequency;
          days_of_week?: number[] | null;
          start_date?: string;
          end_date?: string | null;
        };
        Relationships: [];
      };
      points_ledger: {
        Row: {
          id: string;
          family_id: string;
          user_id: string;
          completion_id: string | null;
          points_delta: number;
          reason: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          user_id: string;
          completion_id?: string | null;
          points_delta: number;
          reason: string;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          family_id: string;
          actor_id: string;
          action: string;
          entity_type: string;
          entity_id: string | null;
          metadata: Record<string, unknown>;
          created_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          actor_id: string;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          metadata?: Record<string, unknown>;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          family_id: string;
          user_id: string;
          title: string;
          body: string;
          is_read: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          family_id: string;
          user_id: string;
          title: string;
          body: string;
          is_read?: boolean;
          created_at?: string;
        };
        Update: {
          is_read?: boolean;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_family_with_setup: {
        Args: {
          p_name: string;
          p_description?: string | null;
          p_timezone?: string;
        };
        Returns: {
          family_id: string;
          invite_code: string;
        };
      };
      join_family_by_invite: {
        Args: {
          p_code: string;
        };
        Returns: string;
      };
      record_worship_completion: {
        Args: {
          p_family_id: string;
          p_worship_id: string;
          p_log_date: string;
          p_idempotency_key: string;
          p_note?: string | null;
        };
        Returns: string;
      };
      cancel_worship_completion: {
        Args: {
          p_completion_id: string;
        };
        Returns: boolean;
      };
      get_family_leaderboard: {
        Args: {
          p_family_id: string;
          p_period?: string;
        };
        Returns: {
          user_id: string;
          full_name: string;
          total_points: number;
          commitment_rate: number;
          current_streak: number;
          is_hidden: boolean;
        }[];
      };
      create_faith_program: {
        Args: {
          p_family_id: string;
          p_title: string;
          p_description?: string | null;
          p_start_date?: string;
          p_end_date?: string;
          p_worship_ids?: string[];
          p_member_ids?: string[];
        };
        Returns: string;
      };
    };
  };
}
