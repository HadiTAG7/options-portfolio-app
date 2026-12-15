// Auto-generated types matching the Supabase SQL schema.
// Regenerate with: npx supabase gen types typescript --local > src/types/database.ts

import type { ProfitReallocation } from "@/types";

export interface BalanceHistoryEntry {
  date: string;
  balance: number;
}

export interface Database {
  public: {
    Tables: {
      partners: {
        Row: {
          id: string;
          name: string;
          code: string | null;
          initials: string | null;
          avatar_url: string | null;
          total_balance: number;
          ownership_percentage: number;
          management_fee_rate: number;
          performance_24h: number;
          performance_trend: "up" | "down";
          joined_at: string;
          entry_date: string | null;
          created_at: string;
          updated_at: string;
          isAdmin: boolean;
          totalDeposits: number;
          totalWithdrawals: number;
          currentBalance: number;
          totalNetProfit: number;
          managementFeesPaid: number;
          managementFeePercent: number | null;
          baseCapital: number;
          balanceHistory: BalanceHistoryEntry[];
          last_settlement_date: string | null;
          archived_at: string | null;
          email: string | null;
          phone?: string | null;
          sect?: string | null;
          // Supabase Auth linkage (migration 013) — absent before it runs.
          auth_user_id?: string | null;
          // GP commission pot + partial-withdrawal offset. Firestore is
          // schemaless so these need no migration; absent → treated as 0.
          gpFeesAccrued?: number | null;
          profitTakenGross?: number | null;
          profitReallocations?: ProfitReallocation[];
        };
        Insert: {
          id?: string;
          name: string;
          total_balance?: number;
          currentBalance?: number;
          totalDeposits?: number;
          baseCapital?: number;
          managementFeePercent?: number | null;
          balanceHistory?: BalanceHistoryEntry[];
          isAdmin?: boolean;
          code?: string | null;
          initials?: string | null;
          avatar_url?: string | null;
          ownership_percentage?: number;
          management_fee_rate?: number;
          performance_24h?: number;
          performance_trend?: "up" | "down";
          joined_at?: string;
          entry_date?: string | null;
          created_at?: string;
          updated_at?: string;
          totalWithdrawals?: number;
          totalNetProfit?: number;
          managementFeesPaid?: number;
          last_settlement_date?: string | null;
          archived_at?: string | null;
          email?: string | null;
          phone?: string | null;
          sect?: string | null;
          auth_user_id?: string | null;
          gpFeesAccrued?: number | null;
          profitTakenGross?: number | null;
          profitReallocations?: ProfitReallocation[];
        };
        Update: Partial<Database["public"]["Tables"]["partners"]["Insert"]>;
        Relationships: [];
      };
      trades: {
        Row: {
          id: string;
          ticker: string;
          type: string;
          quantity: number;
          premium: number;
          strike: number;
          result: number;
          expiration: string;
          date: string;
          status: "open" | "closed";
          autoClosed: boolean;
          // Nullable + optional: rows created before migration 011 are
          // backfilled to midnight of their trade date, and the column
          // is entirely absent on un-migrated environments.
          created_at?: string | null;
          // Covered-call linkage (migration 012): the active stock lot
          // this Sell Call is written against.
          linked_stock_id?: string | null;
          // Raised by the expiration sweep when an expiry looks assigned
          // and a human has to settle it. Absent on older rows.
          needsReview?: boolean | null;
          // "Buy Close" rows only: the short-option row they closed.
          linked_trade_id?: string | null;
        };
        Insert: {
          id?: string;
          ticker: string;
          type: string;
          quantity: number;
          premium?: number;
          strike?: number;
          result?: number;
          expiration?: string;
          date: string;
          status?: "open" | "closed";
          autoClosed?: boolean;
          created_at?: string | null;
          linked_stock_id?: string | null;
          needsReview?: boolean | null;
          linked_trade_id?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["trades"]["Insert"]>;
        Relationships: [];
      };
      active_stocks: {
        Row: {
          id: string;
          ticker: string;
          quantity: number;
          purchasePrice: number;
          targetSellPrice: number;
          purchaseDate: string;
          currentPrice: number | null;
          currentPriceUpdatedAt: string | null;
          dailyQuote?: import("@/types").DailyQuote | null;
          // Every buy merged into this position (one row per ticker).
          purchases?: { date: string; quantity: number; price: number }[] | null;
        };
        Insert: {
          id?: string;
          ticker: string;
          quantity: number;
          purchasePrice: number;
          targetSellPrice?: number;
          purchaseDate?: string;
          currentPrice?: number | null;
          currentPriceUpdatedAt?: string | null;
          dailyQuote?: import("@/types").DailyQuote | null;
          purchases?: { date: string; quantity: number; price: number }[] | null;
        };
        Update: Partial<Database["public"]["Tables"]["active_stocks"]["Insert"]>;
        Relationships: [];
      };
      transactions: {
        Row: {
          id: string;
          investorId: string;
          amount: number;
          type: "Deposit" | "Withdrawal" | "Fee" | "Capitalize";
          date: string;
          created_at: string;
          // Context columns from migration 012 — absent on
          // un-migrated environments.
          note?: string | null;
          related_partner_id?: string | null;
          // Groups rows created by one undoable operation (schemaless).
          opId?: string | null;
        };
        Insert: {
          id?: string;
          investorId: string;
          amount: number;
          type: "Deposit" | "Withdrawal" | "Fee" | "Capitalize";
          date?: string;
          created_at?: string;
          note?: string | null;
          related_partner_id?: string | null;
          opId?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["transactions"]["Insert"]>;
        Relationships: [];
      };
      // Undo journal — one doc per reversible money operation. Firestore
      // collection (no SQL equivalent); typed here so the shimmed client
      // stays type-checked.
      operations: {
        Row: {
          id: string;
          at: string;
          kind: string;
          label: string;
          partnerIds: string[];
          snapshots: unknown[];
          reversedAt: string | null;
          created_at?: string;
          roundId?: string | null;
          priorOpIds?: string[] | null;
        };
        Insert: {
          id?: string;
          at: string;
          kind: string;
          label: string;
          partnerIds: string[];
          snapshots: unknown[];
          reversedAt?: string | null;
          created_at?: string;
          roundId?: string | null;
          priorOpIds?: string[] | null;
        };
        Update: Partial<Database["public"]["Tables"]["operations"]["Insert"]>;
        Relationships: [];
      };
      // Daily snapshot of the open stock book (one doc per date) so
      // day-over-day mark-to-market moves are recoverable. Firestore
      // collection; no SQL equivalent.
      daily_snapshots: {
        Row: {
          id: string; // YYYY-MM-DD
          date: string;
          stockUnrealized: number;
          stockValue: number;
          updated_at?: string | null;
          created_at?: string;
        };
        Insert: {
          id?: string;
          date: string;
          stockUnrealized: number;
          stockValue: number;
          updated_at?: string | null;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["daily_snapshots"]["Insert"]
        >;
        Relationships: [];
      };
      // Frozen monthly-profit records (one doc per month+partner) so the
      // profit log is stored, not re-computed. GP-editable. Firestore
      // collection; no SQL equivalent.
      monthly_profits: {
        Row: {
          id: string;
          month: string;
          partnerId: string;
          gross: number;
          fee: number;
          net: number;
          updated_at?: string | null;
          created_at?: string;
        };
        Insert: {
          id?: string;
          month: string;
          partnerId: string;
          gross: number;
          fee: number;
          net: number;
          updated_at?: string | null;
          created_at?: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["monthly_profits"]["Insert"]
        >;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      recalculate_ownership: {
        Args: Record<string, never>;
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

// Convenience aliases
export type PartnerRow = Database["public"]["Tables"]["partners"]["Row"];
export type TradeRow = Database["public"]["Tables"]["trades"]["Row"];
export type ActiveStockRow = Database["public"]["Tables"]["active_stocks"]["Row"];
export type TransactionRow = Database["public"]["Tables"]["transactions"]["Row"];
export type OperationRow = Database["public"]["Tables"]["operations"]["Row"];
export type MonthlyProfitRow =
  Database["public"]["Tables"]["monthly_profits"]["Row"];

export type DailySnapshotRow =
  Database["public"]["Tables"]["daily_snapshots"]["Row"];
