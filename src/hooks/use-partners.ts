"use client";

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import type { Partner, PartnerSect } from "@/types";
import { rowToPartner } from "@/lib/fund-rows";


// Recompute ownership client-side from totalDeposits so same Investment
// always yields same ownership share, regardless of small balance drift.
function withDerivedOwnership(partners: Partner[]): Partner[] {
  const totalInvestment = partners.reduce(
    (sum, p) => sum + (p.totalDeposits || p.baseCapital || p.currentBalance || 0),
    0
  );
  if (totalInvestment <= 0) {
    return partners.map((p) => ({ ...p, ownershipPercentage: 0 }));
  }
  return partners.map((p) => {
    const investment =
      p.totalDeposits || p.baseCapital || p.currentBalance || 0;
    return {
      ...p,
      ownershipPercentage: (investment / totalInvestment) * 100,
    };
  });
}

export function usePartners() {
  const [partners, setPartners] = useState<Partner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchPartners = useCallback(async () => {
    setLoading(true);
    setError(null);

    const { data, error: fetchError } = await supabase
      .from("partners")
      .select("*")
      .is("archived_at", null)
      .order("total_balance", { ascending: false });

    console.log(
      "[fetchPartners] Supabase response:",
      fetchError ? `ERROR: ${fetchError.message}` : `${(data ?? []).length} rows returned`
    );

    if (fetchError) {
      console.error("[fetchPartners] Error details:", fetchError);
      setError(fetchError.message);
      setPartners([]);
    } else {
      const mapped = withDerivedOwnership((data ?? []).map(rowToPartner));
      console.log("[fetchPartners] Partners loaded:", mapped.map(p => `${p.name} (${p.id})`));
      setPartners(mapped);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    fetchPartners();
  }, [fetchPartners]);

  const deletePartner = useCallback(
    async (id: string) => {
      setError(null);

      // Soft-delete: mark as archived instead of permanent removal
      const { error: deleteError } = await supabase
        .from("partners")
        .update({ archived_at: new Date().toISOString() })
        .eq("id", id);

      if (deleteError) {
        setError(deleteError.message);
        return;
      }

      // 2. Recalculate ownership percentages server-side
      const { error: rpcError } = await supabase.rpc("recalculate_ownership");

      if (rpcError) {
        setError(rpcError.message);
      }

      // 3. Refetch to get fresh data with recalculated percentages
      await fetchPartners();
    },
    [fetchPartners]
  );

  const addPartner = useCallback(
    async (name: string, initialCapital: number) => {
      setError(null);

      const trimmedName = name.trim();
      const capital = Number(initialCapital);

      if (!trimmedName) {
        const msg = "يرجى إدخال اسم الشريك";
        setError(msg);
        throw new Error(msg);
      }
      // 0 is allowed: a partner added now and funded later through يوم
      // التمويل. With totalDeposits 0 they weigh 0% in every trade, so
      // nobody else's share moves until their deposit lands.
      if (!Number.isFinite(capital) || capital < 0) {
        const msg = "المبلغ لا يمكن أن يكون سالباً";
        setError(msg);
        throw new Error(msg);
      }
      const funded = capital > 0;

      const nowIso = new Date().toISOString();
      const today = nowIso.split("T")[0];

      try {
        const payload = {
          name: trimmedName,
          currentBalance: capital,
          totalDeposits: capital,
          baseCapital: capital,
          total_balance: capital,
          managementFeePercent: 20,
          balanceHistory: funded ? [{ date: nowIso, balance: capital }] : [],
          isAdmin: false,
          entry_date: today,
        };

        console.log("[addPartner] Supabase insert payload:", JSON.stringify(payload));

        const { data: insertedRow, error: insertError } = await supabase
          .from("partners")
          .insert(payload)
          .select()
          .single();

        if (insertError) {
          console.error("[addPartner] Supabase Insert Error:", insertError);
          setError(insertError.message);
          throw insertError;
        }

        console.log("[addPartner] Insert succeeded, returned row:", insertedRow);

        // Log the initial deposit (non-fatal). An unfunded partner has none
        // yet — their first deposit is booked by the funding day.
        if (funded) {
          const { error: txError } = await supabase.from("transactions").insert({
            investorId: insertedRow?.id ?? trimmedName,
            amount: capital,
            type: "Deposit" as const,
            date: today,
            note: "إيداع رأس المال الأولي",
          });
          if (txError) {
            console.warn("[addPartner] Transaction insert failed (non-fatal):", txError.message);
          }
        }

        // Recalculate ownership server-side (non-fatal)
        const { error: rpcError } = await supabase.rpc(
          "recalculate_ownership"
        );
        if (rpcError) {
          console.warn("[addPartner] recalculate_ownership RPC failed (non-fatal):", rpcError.message);
        }

        console.log("[addPartner] Refetching partners list...");
        await fetchPartners();
      } catch (err) {
        console.error("[addPartner] Failed:", err);
        throw err;
      }
    },
    [fetchPartners]
  );

  const updatePartner = useCallback(
    async (
      id: string,
      payload: {
        name: string;
        email: string;
        phone: string;
        sect: PartnerSect;
        managementFeePercent: number;
        entryDate: string; // YYYY-MM-DD
      }
    ) => {
      setError(null);

      const updatePayload = {
        name: payload.name,
        email: payload.email || null,
        phone: payload.phone || null,
        sect: payload.sect,
        managementFeePercent: Number(payload.managementFeePercent),
        entry_date: payload.entryDate,
      };

      const { error: updateError } = await supabase
        .from("partners")
        .update(updatePayload)
        .eq("id", id);

      if (updateError) {
        console.error("Supabase Update Error (partners):", updateError);
        setError(updateError.message);
        throw updateError;
      }

      // Mirror into local state so the UI reflects changes instantly,
      // even if the refetch below is rate-limited or delayed.
      setPartners((prev) =>
        prev.map((p) =>
          p.id === id
            ? {
                ...p,
                name: updatePayload.name,
                email: updatePayload.email,
                phone: updatePayload.phone,
                sect: updatePayload.sect,
                managementFeeRate: updatePayload.managementFeePercent,
                entryDate: updatePayload.entry_date,
              }
            : p
        )
      );

      await fetchPartners();
    },
    [fetchPartners]
  );

  // Use currentBalance (the live working balance) for ownership math; fall
  // back to totalBalance if currentBalance was never populated.
  const totalAssets = partners.reduce(
    (sum, p) => sum + (p.currentBalance || p.totalBalance),
    0
  );

  // Writes ONLY the phone. The WhatsApp dialog saves a missing number
  // in place; going through updatePartner would rewrite name, fee and
  // entry date from client state too — values it has no reason to touch.
  const updatePartnerPhone = useCallback(
    async (id: string, phone: string) => {
      setError(null);
      const value = phone.trim() || null;
      const { error: updateError } = await supabase
        .from("partners")
        .update({ phone: value })
        .eq("id", id);
      if (updateError) {
        setError(updateError.message);
        throw updateError;
      }
      setPartners((prev) =>
        prev.map((p) => (p.id === id ? { ...p, phone: value } : p))
      );
    },
    []
  );

  return {
    partners,
    loading,
    error,
    totalAssets,
    deletePartner,
    addPartner,
    updatePartner,
    updatePartnerPhone,
    refetch: fetchPartners,
  };
}
