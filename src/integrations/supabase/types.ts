export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string;
          avatar_url: string | null;
          is_public: boolean;
          xp: number;
          level: number;
          story_stage: number;
          story_stars: Json;
          trophies: string[];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name: string;
          avatar_url?: string | null;
          is_public?: boolean;
          xp?: number;
          level?: number;
          story_stage?: number;
          story_stars?: Json;
          trophies?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string;
          avatar_url?: string | null;
          is_public?: boolean;
          xp?: number;
          level?: number;
          story_stage?: number;
          story_stars?: Json;
          trophies?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      rooms: {
        Row: {
          id: string;
          code: string;
          status: string;
          mode: string;
          player1_id: string;
          player2_id: string | null;
          player1_name: string;
          player2_name: string | null;
          player1_word_set: boolean;
          player2_word_set: boolean;
          turn: number;
          winner: string | null;
          match_no: number;
          rematch_p1: boolean;
          rematch_p2: boolean;
          last_move_at: string;
          turn_deadline: string | null;
          closed_reason: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          status?: string;
          mode?: string;
          player1_id: string;
          player2_id?: string | null;
          player1_name: string;
          player2_name?: string | null;
          player1_word_set?: boolean;
          player2_word_set?: boolean;
          turn?: number;
          winner?: string | null;
          match_no?: number;
          rematch_p1?: boolean;
          rematch_p2?: boolean;
          last_move_at?: string;
          turn_deadline?: string | null;
          closed_reason?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          status?: string;
          mode?: string;
          player1_id?: string;
          player2_id?: string | null;
          player1_name?: string;
          player2_name?: string | null;
          player1_word_set?: boolean;
          player2_word_set?: boolean;
          turn?: number;
          winner?: string | null;
          match_no?: number;
          rematch_p1?: boolean;
          rematch_p2?: boolean;
          last_move_at?: string;
          turn_deadline?: string | null;
          closed_reason?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      play_sessions: {
        Row: {
          id: string;
          user_id: string;
          mode: string;
          run_id: string | null;
          stage: number;
          target: string;
          guesses: Json;
          attempts: number;
          won: boolean;
          finished: boolean;
          deadline: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          mode: string;
          run_id?: string | null;
          stage: number;
          target: string;
          guesses?: Json;
          attempts?: number;
          won?: boolean;
          finished?: boolean;
          deadline?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          mode?: string;
          run_id?: string | null;
          stage?: number;
          target?: string;
          guesses?: Json;
          attempts?: number;
          won?: boolean;
          finished?: boolean;
          deadline?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      room_secrets: {
        Row: {
          room_id: string;
          player1_word: string | null;
          player2_word: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          room_id: string;
          player1_word?: string | null;
          player2_word?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          room_id?: string;
          player1_word?: string | null;
          player2_word?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      guesses: {
        Row: {
          id: string;
          room_id: string;
          player_num: number;
          guess_no: number;
          guess: string;
          result: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          room_id: string;
          player_num: number;
          guess_no: number;
          guess: string;
          result: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          room_id?: string;
          player_num?: number;
          guess_no?: number;
          guess?: string;
          result?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      matches: {
        Row: {
          id: string;
          room_id: string;
          match_no: number;
          player1_id: string | null;
          player2_id: string | null;
          player1_name: string | null;
          player2_name: string | null;
          winner: string;
          p1_guesses: number;
          p2_guesses: number;
          duration_seconds: number | null;
          finished_at: string;
        };
        Insert: {
          id?: string;
          room_id: string;
          match_no: number;
          player1_id?: string | null;
          player2_id?: string | null;
          player1_name?: string | null;
          player2_name?: string | null;
          winner: string;
          p1_guesses?: number;
          p2_guesses?: number;
          duration_seconds?: number | null;
          finished_at?: string;
        };
        Update: {
          id?: string;
          room_id?: string;
          match_no?: number;
          player1_id?: string | null;
          player2_id?: string | null;
          player1_name?: string | null;
          player2_name?: string | null;
          winner?: string;
          p1_guesses?: number;
          p2_guesses?: number;
          duration_seconds?: number | null;
          finished_at?: string;
        };
        Relationships: [];
      };
      daily_results: {
        Row: {
          id: string;
          player_key: string;
          user_id: string | null;
          day: string;
          target: string;
          guesses: Json;
          won: boolean;
          attempts: number;
          shield_used: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          player_key: string;
          user_id?: string | null;
          day: string;
          target: string;
          guesses?: Json;
          won?: boolean;
          attempts?: number;
          shield_used?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          player_key?: string;
          user_id?: string | null;
          day?: string;
          target?: string;
          guesses?: Json;
          won?: boolean;
          attempts?: number;
          shield_used?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      wallets: {
        Row: {
          user_id: string;
          gold: number;
          shields: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          gold?: number;
          shields?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          gold?: number;
          shields?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profile_avatars: {
        Row: {
          user_id: string;
          avatar_id: string;
          unlocked_at: string;
        };
        Insert: {
          user_id: string;
          avatar_id: string;
          unlocked_at?: string;
        };
        Update: {
          user_id?: string;
          avatar_id?: string;
          unlocked_at?: string;
        };
        Relationships: [];
      };
      coin_ledger: {
        Row: {
          id: string;
          user_id: string;
          gold_delta: number;
          shield_delta: number;
          reason: string;
          ref: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          gold_delta?: number;
          shield_delta?: number;
          reason: string;
          ref: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          gold_delta?: number;
          shield_delta?: number;
          reason?: string;
          ref?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      weekly_settlements: {
        Row: {
          week_start: string;
          mode: string;
          settled_at: string;
        };
        Insert: {
          week_start: string;
          mode: string;
          settled_at?: string;
        };
        Update: {
          week_start?: string;
          mode?: string;
          settled_at?: string;
        };
        Relationships: [];
      };
      weekly_awards: {
        Row: {
          id: string;
          week_start: string;
          mode: string;
          rank: number;
          user_id: string | null;
          display_name: string;
          games: number;
          wins: number;
          win_rate: number;
          gold_reward: number;
          shield_reward: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          week_start: string;
          mode: string;
          rank: number;
          user_id?: string | null;
          display_name: string;
          games: number;
          wins: number;
          win_rate: number;
          gold_reward?: number;
          shield_reward?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          week_start?: string;
          mode?: string;
          rank?: number;
          user_id?: string | null;
          display_name?: string;
          games?: number;
          wins?: number;
          win_rate?: number;
          gold_reward?: number;
          shield_reward?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      app_settings: {
        Row: {
          key: string;
          value: string;
          updated_at: string;
        };
        Insert: {
          key: string;
          value: string;
          updated_at?: string;
        };
        Update: {
          key?: string;
          value?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      leaderboard_duel: {
        Row: {
          id: string;
          display_name: string;
          avatar_url: string | null;
          level: number;
          xp: number;
          games: number;
          wins: number;
          draws: number;
          losses: number;
          win_rate: number;
          last_match_at: string | null;
        };
        Relationships: [];
      };
      leaderboard_daily: {
        Row: {
          id: string;
          display_name: string;
          avatar_url: string | null;
          level: number;
          xp: number;
          games: number;
          wins: number;
          losses: number;
          win_rate: number;
          last_day: string | null;
        };
        Relationships: [];
      };
      leaderboard_duel_weekly: {
        Row: {
          id: string;
          display_name: string;
          avatar_url: string | null;
          level: number;
          xp: number;
          games: number;
          wins: number;
          draws: number;
          losses: number;
          win_rate: number;
          last_match_at: string | null;
        };
        Relationships: [];
      };
      leaderboard_daily_weekly: {
        Row: {
          id: string;
          display_name: string;
          avatar_url: string | null;
          level: number;
          xp: number;
          games: number;
          wins: number;
          losses: number;
          win_rate: number;
          last_day: string | null;
        };
        Relationships: [];
      };
      leaderboard_marathon: {
        Row: {
          id: string;
          display_name: string;
          avatar_url: string | null;
          level: number;
          xp: number;
          runs: number;
          best_stage: number;
          total_stages: number;
          total_gold: number;
          last_played_at: string | null;
        };
        Relationships: [];
      };
      leaderboard_marathon_weekly: {
        Row: {
          id: string;
          display_name: string;
          avatar_url: string | null;
          level: number;
          xp: number;
          runs: number;
          best_stage: number;
          total_stages: number;
          total_gold: number;
          last_played_at: string | null;
        };
        Relationships: [];
      };
      weekly_champions: {
        Row: {
          week_start: string;
          mode: string;
          rank: number;
          user_id: string | null;
          display_name: string;
          games: number;
          wins: number;
          win_rate: number;
          gold_reward: number;
          shield_reward: number;
          created_at: string;
        };
        Relationships: [];
      };
    };
    Functions: {
      submit_marathon_run: {
        Args: { p_user_id: string; p_run_id: string; p_stages_passed: number };
        Returns: {
          stages_passed: number;
          gold_earned: number;
          rewarded: boolean;
          rewarded_runs_today: number;
          total_gold: number;
          total_shields: number;
          xp_earned: number;
          total_xp: number;
          level: number;
        }[];
      };
      create_room: {
        Args: { p_code: string; p_player_id: string; p_name: string };
        Returns: { room_id: string; room_code: string }[];
      };
      join_room: {
        Args: { p_code: string; p_player_id: string; p_name: string };
        Returns: { room_id: string; room_code: string }[];
      };
      submit_word: {
        Args: { p_room_id: string; p_player_id: string; p_word: string };
        Returns: undefined;
      };
      begin_guess: {
        Args: { p_room_id: string; p_player_id: string; p_guess: string };
        Returns: { target_word: string; player_num: number; guess_no: number }[];
      };
      commit_guess: {
        Args: {
          p_room_id: string;
          p_player_id: string;
          p_guess: string;
          p_result: string;
        };
        Returns: { status: string; winner: string | null; turn: number }[];
      };
      claim_timeout: {
        Args: { p_room_id: string; p_player_id: string };
        Returns: { turn: number; turn_deadline: string }[];
      };
      leave_room: {
        Args: { p_room_id: string; p_player_id: string };
        Returns: undefined;
      };
      request_rematch: {
        Args: { p_room_id: string; p_player_id: string };
        Returns: { reset: boolean }[];
      };
      append_daily_guess: {
        Args: {
          p_player_key: string;
          p_user_id: string | null;
          p_day: string;
          p_target: string;
          p_guess: string;
          p_result: string;
          p_won: boolean;
        };
        Returns: {
          attempts: number;
          won: boolean;
          finished: boolean;
          target: string;
          shield_used: boolean;
          gold_earned: number;
          gold: number;
          shields: number;
          xp_earned: number;
          total_xp: number;
          level: number;
        }[];
      };
      ensure_wallet: {
        Args: { p_user_id: string };
        Returns: { gold: number; shields: number }[];
      };
      credit_wallet: {
        Args: {
          p_user_id: string;
          p_gold: number;
          p_shields: number;
          p_reason: string;
          p_ref: string;
        };
        Returns: { gold: number; shields: number; applied: boolean }[];
      };
      buy_streak_shield: {
        Args: { p_user_id: string; p_cost?: number };
        Returns: { gold: number; shields: number }[];
      };
      buy_avatar: {
        Args: {
          p_user_id: string;
          p_avatar_id: string;
          p_avatar_src: string;
          p_cost: number;
        };
        Returns: { gold: number; shields: number; avatar_url: string }[];
      };
      consume_streak_shield: {
        Args: { p_user_id: string; p_day: string };
        Returns: boolean;
      };
      ensure_missed_daily_shields: {
        Args: {
          p_user_id: string;
          p_player_key: string;
          p_today: string;
          p_target: string;
        };
        Returns: { shields_consumed: number; protected_days: string[] | null }[];
      };
      settle_week_istanbul: {
        Args: { p_week_start?: string | null };
        Returns: number;
      };
      award_profile_xp: {
        Args: { p_user_id: string; p_xp: number; p_reason: string; p_ref: string };
        Returns: { xp: number; level: number; applied: boolean }[];
      };
      submit_story_result: {
        Args: { p_user_id: string; p_stage: number; p_won: boolean; p_guesses: number };
        Returns: {
          stage: number;
          won: boolean;
          stars: number;
          best_stars: number;
          best_guesses: number;
          story_stage: number;
          story_stars: Json;
          trophies: string[];
          xp_earned: number;
          gold_earned: number;
          total_xp: number;
          level: number;
          gold: number;
          shields: number;
        }[];
      };
      play_guess: {
        Args: { p_user_id: string; p_session_id: string; p_guess: string; p_result: string };
        Returns: Json;
      };
      finish_marathon_run: {
        Args: { p_user_id: string; p_run_id: string };
        Returns: Json;
      };
      week_start_istanbul: {
        Args: { p_at?: string };
        Returns: string;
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

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;



