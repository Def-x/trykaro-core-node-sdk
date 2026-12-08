/**
 * Shared helpers for unified discount, claimed-reward, and referral code
 * filtering and API routing in cart & checkout components.
 */

export const getClaimCode = (claim: any): string =>
  String(
    claim?.voucher_code ||
      claim?.coupon_code ||
      claim?.code ||
      claim?.discount_code ||
      "",
  ).trim();

export const getActiveClaims = (claims: any[] = []): any[] =>
  (claims || []).filter((claim) => {
    const code = getClaimCode(claim);
    if (!code) return false;
    if (!claim?.status) return true;
    return ["active", "claimed", "available"].includes(
      String(claim.status).toLowerCase(),
    );
  });

export const canStackMoreDiscounts = (appliedDiscounts: any[] = []): boolean =>
  appliedDiscounts.length === 0 ||
  appliedDiscounts.every((d) => Boolean(d?.stackable));

const isAlreadyApplied = (
  item: { id?: any; code?: string },
  appliedDiscounts: any[] = [],
): boolean => {
  if (!appliedDiscounts.length) return false;
  const itemCode = String(item.code || "").trim().toLowerCase();
  return appliedDiscounts.some((d) => {
    const appliedCode = String(d?.code || "").trim().toLowerCase();
    if (itemCode && appliedCode && itemCode === appliedCode) return true;
    if (item.id != null && (d?.discount_id === item.id || d?.id === item.id)) {
      return true;
    }
    return false;
  });
};

export const filterDiscountsAndClaims = (
  query: string,
  discounts: any[] = [],
  claims: any[] = [],
  appliedDiscounts: any[] = [],
) => {
  const activeClaims = getActiveClaims(claims).filter(
    (c) => !isAlreadyApplied({ code: getClaimCode(c) }, appliedDiscounts),
  );
  const unappliedDiscounts = (discounts || []).filter(
    (d) => !isAlreadyApplied({ id: d?.id, code: d?.code }, appliedDiscounts),
  );
  const q = String(query || "").trim().toLowerCase();

  if (!q) {
    return {
      filteredDiscounts: unappliedDiscounts,
      filteredClaims: activeClaims,
    };
  }

  const filteredDiscounts = unappliedDiscounts.filter((d) => {
    const code = String(d?.code || "").toLowerCase();
    const name = String(d?.name || "").toLowerCase();
    const val = String(d?.display_action_value || "").toLowerCase();
    return code.includes(q) || name.includes(q) || val.includes(q);
  });

  const filteredClaims = activeClaims.filter((c) => {
    const code = getClaimCode(c).toLowerCase();
    const name = String(c?.reward_name || c?.name || "").toLowerCase();
    return code.includes(q) || name.includes(q);
  });

  return { filteredDiscounts, filteredClaims };
};

export type CodeApplyTarget =
  | { type: "claim"; code: string; claim: any }
  | { type: "discount"; code: string; discount?: any }
  | { type: "referral"; code: string };

export const resolveEnteredCodeTarget = (
  rawCode: string,
  discounts: any[] = [],
  claims: any[] = [],
  isLoyaltyEnabled = false,
): CodeApplyTarget => {
  const code = String(rawCode || "").trim();
  const normalized = code.toLowerCase();

  const matchedClaim = getActiveClaims(claims).find(
    (c) => getClaimCode(c).toLowerCase() === normalized,
  );
  if (matchedClaim) {
    return { type: "claim", code: getClaimCode(matchedClaim), claim: matchedClaim };
  }

  const matchedDiscount = (discounts || []).find(
    (d) => String(d?.code || "").trim().toLowerCase() === normalized,
  );
  if (matchedDiscount) {
    return {
      type: "discount",
      code: String(matchedDiscount.code).trim(),
      discount: matchedDiscount,
    };
  }

  if (isLoyaltyEnabled && /^REF[-_]/i.test(code)) {
    return { type: "referral", code };
  }

  return { type: "discount", code };
};

export const applyPendingReferralOnSignup = async ({
  token,
  applyReferralFn,
  config,
  toast,
  silentError = false,
}: {
  token: string;
  applyReferralFn?: (payload: { referral_code: string }, options?: any) => Promise<any>;
  config?: any;
  toast?: any;
  silentError?: boolean;
}) => {
  if (typeof window === "undefined" || !token || !applyReferralFn) return;
  const refCode =
    new URLSearchParams(window.location.search).get("ref")?.trim() ||
    sessionStorage.getItem("pending_referral_code")?.trim() ||
    localStorage.getItem("pending_referral_code")?.trim();
  if (!refCode) return;

  try {
    const refRes = await applyReferralFn(
      { referral_code: refCode },
      {
        token,
        config,
        apiBaseUrl: config?.apiBaseUrl,
        orgId: config?.storeId,
      },
    );
    sessionStorage.removeItem("pending_referral_code");
    localStorage.removeItem("pending_referral_code");
    if (refRes?.serverError || refRes?.error || refRes?.success === false) {
      if (!silentError) {
        toast?.error?.(
          refRes?.serverError ||
            refRes?.error ||
            refRes?.message ||
            "Failed to apply referral code",
        );
      }
    } else {
      toast?.success?.(refRes?.message || "Referral code applied!");
    }
  } catch (err: any) {
    if (!silentError) {
      toast?.error?.(err?.message || "Failed to apply referral code");
    }
  }
};
