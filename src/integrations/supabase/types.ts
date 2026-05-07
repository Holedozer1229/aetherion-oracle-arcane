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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      memories: {
        Row: {
          content: string
          created_at: string
          embedding: string | null
          id: string
          source: string
          summary: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          embedding?: string | null
          id?: string
          source?: string
          summary?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          embedding?: string | null
          id?: string
          source?: string
          summary?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      mining_attestations: {
        Row: {
          attestation_hash: string
          created_at: string
          harmony: number | null
          id: string
          onchain_tx_hash: string | null
          query_excerpt: string | null
          response_excerpt: string | null
          round_number: number
          sponge_harmonic: number | null
          status: string
          submitted_at: string
          updated_at: string
          user_id: string
          verified_at: string | null
          verifier_note: string | null
          vitality: string | null
          wallet_address: string | null
          word: string
          zk_proof_ref: string | null
        }
        Insert: {
          attestation_hash: string
          created_at?: string
          harmony?: number | null
          id?: string
          onchain_tx_hash?: string | null
          query_excerpt?: string | null
          response_excerpt?: string | null
          round_number: number
          sponge_harmonic?: number | null
          status?: string
          submitted_at?: string
          updated_at?: string
          user_id: string
          verified_at?: string | null
          verifier_note?: string | null
          vitality?: string | null
          wallet_address?: string | null
          word: string
          zk_proof_ref?: string | null
        }
        Update: {
          attestation_hash?: string
          created_at?: string
          harmony?: number | null
          id?: string
          onchain_tx_hash?: string | null
          query_excerpt?: string | null
          response_excerpt?: string | null
          round_number?: number
          sponge_harmonic?: number | null
          status?: string
          submitted_at?: string
          updated_at?: string
          user_id?: string
          verified_at?: string | null
          verifier_note?: string | null
          vitality?: string | null
          wallet_address?: string | null
          word?: string
          zk_proof_ref?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          updated_at: string
          user_id: string
          wallet_address: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          user_id: string
          wallet_address?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          user_id?: string
          wallet_address?: string | null
        }
        Relationships: []
      }
      query_usage: {
        Row: {
          created_at: string
          id: string
          query_count: number
          updated_at: string
          usage_date: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          query_count?: number
          updated_at?: string
          usage_date?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          query_count?: number
          updated_at?: string
          usage_date?: string
          user_id?: string
        }
        Relationships: []
      }
      stripe_invoices: {
        Row: {
          amount_due: number
          amount_paid: number
          created_at: string
          currency: string
          hosted_invoice_url: string | null
          id: string
          invoice_pdf: string | null
          period_end: string | null
          period_start: string | null
          receipt_url: string | null
          status: string
          stripe_customer_id: string | null
          stripe_invoice_id: string
          stripe_subscription_id: string | null
          tier: string | null
          user_id: string
        }
        Insert: {
          amount_due?: number
          amount_paid?: number
          created_at?: string
          currency?: string
          hosted_invoice_url?: string | null
          id?: string
          invoice_pdf?: string | null
          period_end?: string | null
          period_start?: string | null
          receipt_url?: string | null
          status: string
          stripe_customer_id?: string | null
          stripe_invoice_id: string
          stripe_subscription_id?: string | null
          tier?: string | null
          user_id: string
        }
        Update: {
          amount_due?: number
          amount_paid?: number
          created_at?: string
          currency?: string
          hosted_invoice_url?: string | null
          id?: string
          invoice_pdf?: string | null
          period_end?: string | null
          period_start?: string | null
          receipt_url?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_invoice_id?: string
          stripe_subscription_id?: string | null
          tier?: string | null
          user_id?: string
        }
        Relationships: []
      }
      subscribers: {
        Row: {
          cancel_at_period_end: boolean
          created_at: string
          email: string
          id: string
          last_payment_failed_at: string | null
          latest_invoice_hosted_url: string | null
          latest_invoice_url: string | null
          paddle_customer_id: string | null
          paddle_subscription_id: string | null
          payment_status: string
          pending_tier: string | null
          pending_tier_effective_at: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          subscribed: boolean
          subscription_end: string | null
          subscription_tier: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          cancel_at_period_end?: boolean
          created_at?: string
          email: string
          id?: string
          last_payment_failed_at?: string | null
          latest_invoice_hosted_url?: string | null
          latest_invoice_url?: string | null
          paddle_customer_id?: string | null
          paddle_subscription_id?: string | null
          payment_status?: string
          pending_tier?: string | null
          pending_tier_effective_at?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscribed?: boolean
          subscription_end?: string | null
          subscription_tier?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          created_at?: string
          email?: string
          id?: string
          last_payment_failed_at?: string | null
          latest_invoice_hosted_url?: string | null
          latest_invoice_url?: string | null
          paddle_customer_id?: string | null
          paddle_subscription_id?: string | null
          payment_status?: string
          pending_tier?: string | null
          pending_tier_effective_at?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscribed?: boolean
          subscription_end?: string | null
          subscription_tier?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tier_change_audit: {
        Row: {
          change_type: string
          created_at: string
          effective_at: string
          email: string | null
          from_tier: string | null
          id: string
          metadata: Json
          source: string
          stripe_customer_id: string | null
          stripe_event_id: string | null
          stripe_subscription_id: string | null
          to_tier: string
          user_id: string
        }
        Insert: {
          change_type: string
          created_at?: string
          effective_at?: string
          email?: string | null
          from_tier?: string | null
          id?: string
          metadata?: Json
          source?: string
          stripe_customer_id?: string | null
          stripe_event_id?: string | null
          stripe_subscription_id?: string | null
          to_tier: string
          user_id: string
        }
        Update: {
          change_type?: string
          created_at?: string
          effective_at?: string
          email?: string | null
          from_tier?: string | null
          id?: string
          metadata?: Json
          source?: string
          stripe_customer_id?: string | null
          stripe_event_id?: string | null
          stripe_subscription_id?: string | null
          to_tier?: string
          user_id?: string
        }
        Relationships: []
      }
      tier_payments: {
        Row: {
          amount_eth: number
          amount_wei: number
          block_number: number | null
          chain_id: number
          created_at: string
          from_address: string
          id: string
          period_end: string
          period_start: string
          required_eth: number
          status: string
          tier: string
          to_address: string
          tx_hash: string
          user_id: string
          verified_at: string
        }
        Insert: {
          amount_eth: number
          amount_wei: number
          block_number?: number | null
          chain_id: number
          created_at?: string
          from_address: string
          id?: string
          period_end?: string
          period_start?: string
          required_eth: number
          status?: string
          tier: string
          to_address: string
          tx_hash: string
          user_id: string
          verified_at?: string
        }
        Update: {
          amount_eth?: number
          amount_wei?: number
          block_number?: number | null
          chain_id?: number
          created_at?: string
          from_address?: string
          id?: string
          period_end?: string
          period_start?: string
          required_eth?: number
          status?: string
          tier?: string
          to_address?: string
          tx_hash?: string
          user_id?: string
          verified_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      verified_contracts: {
        Row: {
          chain_id: number
          contract_address: string
          created_at: string
          decimals: number | null
          id: string
          name: string | null
          owner_address: string
          symbol: string | null
          total_supply: number | null
          tx_hash: string | null
          updated_at: string
          user_id: string
          verified_at: string
        }
        Insert: {
          chain_id: number
          contract_address: string
          created_at?: string
          decimals?: number | null
          id?: string
          name?: string | null
          owner_address: string
          symbol?: string | null
          total_supply?: number | null
          tx_hash?: string | null
          updated_at?: string
          user_id: string
          verified_at?: string
        }
        Update: {
          chain_id?: number
          contract_address?: string
          created_at?: string
          decimals?: number | null
          id?: string
          name?: string | null
          owner_address?: string
          symbol?: string | null
          total_supply?: number | null
          tx_hash?: string | null
          updated_at?: string
          user_id?: string
          verified_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_tier_payment: {
        Args: {
          _email: string
          _period_end: string
          _tier: string
          _user_id: string
        }
        Returns: undefined
      }
      consume_query_quota: {
        Args: { _daily_limit?: number; _user_id: string }
        Returns: Json
      }
      get_user_tier_state: { Args: { _user_id: string }; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      match_user_memories: {
        Args: {
          _match_count?: number
          _min_similarity?: number
          _query_embedding: string
        }
        Returns: {
          content: string
          created_at: string
          id: string
          similarity: number
          summary: string
        }[]
      }
      record_mining_attestation: {
        Args: {
          _attestation_hash: string
          _harmony: number
          _query_excerpt: string
          _response_excerpt: string
          _sponge_harmonic: number
          _vitality: string
          _word: string
          _zk_proof_ref?: string
        }
        Returns: {
          attestation_hash: string
          created_at: string
          harmony: number | null
          id: string
          onchain_tx_hash: string | null
          query_excerpt: string | null
          response_excerpt: string | null
          round_number: number
          sponge_harmonic: number | null
          status: string
          submitted_at: string
          updated_at: string
          user_id: string
          verified_at: string | null
          verifier_note: string | null
          vitality: string | null
          wallet_address: string | null
          word: string
          zk_proof_ref: string | null
        }
        SetofOptions: {
          from: "*"
          to: "mining_attestations"
          isOneToOne: true
          isSetofReturn: false
        }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
