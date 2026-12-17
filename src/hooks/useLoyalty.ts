"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useCore } from "../context/CoreProvider";
import {
  getLoyaltyProfileAction,
  getLoyaltyRewardsAction,
  getLoyaltyTransactionsAction,
  calculateLoyaltyCheckoutAction,
  applyLoyaltyPointsAction,
  removeLoyaltyPointsAction,
  claimLoyaltyRewardAction,
  getLoyaltyClaimsAction,
  applyLoyaltyReferralAction,
} from "../actions/loyaltyActions";
import type {
  LoyaltyCustomer,
  LoyaltyProfileResponse,
  LoyaltyRewardItem,
  LoyaltyRewardsResponse,
  LoyaltyTransaction,
  LoyaltyClaimItem,
  LoyaltyCheckoutCalculation,
  CalculateLoyaltyCheckoutResponse,
  ApplyLoyaltyPointsPayload,
  ApplyLoyaltyPointsResponse,
  RemoveLoyaltyPointsResponse,
  ClaimLoyaltyRewardResponse,
  ApplyLoyaltyReferralResponse,
} from "../types/loyalty";

export interface UseLoyaltyOptions {
  autoFetch?: boolean;
}

/**
 * Checks whether the Loyalty & Rewards marketplace application is installed
 * and enabled for the merchant organization.
 *
 * Inspects:
 * 1. Explicit config/env override:
 *    - config?.enableLoyalty (true/false)
 *    - process.env.NEXT_PUBLIC_ENABLE_LOYALTY ("true"/"false")
 * 2. Organization feature exposure:
 *    - orgData?.expose_json?.loyalty?.enabled
 * 3. Organization marketplace installations:
 *    - orgData?.organization_marketplaces (array or stringified JSON)
 *      Matches records with slug/name/appName matching loyalty / reward / loyalty-rewards
 *      where is_installed is true and market_place_json.enabled is not false.
 */
export function isLoyaltyMarketplaceActive(orgData?: any, config?: any): boolean {
  // 1. Explicit config overrides (for testing, overrides, or custom store configs)
  if (config?.enableLoyalty === false) return false;
  if (config?.enableLoyalty === true) return true;

  if (typeof process !== "undefined" && process.env?.NEXT_PUBLIC_ENABLE_LOYALTY !== undefined) {
    if (process.env.NEXT_PUBLIC_ENABLE_LOYALTY === "true") return true;
    if (process.env.NEXT_PUBLIC_ENABLE_LOYALTY === "false") return false;
  }

  // 2. Check expose_json
  if (orgData?.expose_json?.loyalty?.enabled !== undefined) {
    return Boolean(orgData.expose_json.loyalty.enabled);
  }

  // 3. Check organization_marketplaces
  const rawMarketplaces =
    orgData?.organization_marketplaces ??
    orgData?.organization?.organization_marketplaces ??
    orgData?.data?.organization_marketplaces;

  let marketplaces: any[] = [];
  if (Array.isArray(rawMarketplaces)) {
    marketplaces = rawMarketplaces;
  } else if (typeof rawMarketplaces === "string") {
    try {
      marketplaces = JSON.parse(rawMarketplaces);
    } catch {
      marketplaces = [];
    }
  }

  if (Array.isArray(marketplaces) && marketplaces.length > 0) {
    const loyaltyRecord = marketplaces.find((item: any) => {
      if (!item) return false;
      const rawName = String(
        item.marketplace?.name ||
        item.market_place?.name ||
        item.marketplace?.slug ||
        item.market_place?.slug ||
        item.market_place_json?.appName ||
        item.market_place_json?.name ||
        item.market_place_json?.slug ||
        item.name ||
        item.slug ||
        ""
      ).toLowerCase().trim();

      return (
        rawName.includes("loyalty") ||
        rawName.includes("reward") ||
        rawName === "loyalty-rewards"
      );
    });

    if (loyaltyRecord) {
      const isInstalled =
        loyaltyRecord.is_installed === true ||
        loyaltyRecord.is_installed === 1 ||
        loyaltyRecord.installed === true ||
        loyaltyRecord.installed === 1;

      const isEnabled =
        loyaltyRecord.market_place_json?.enabled !== false &&
        loyaltyRecord.enabled !== false &&
        loyaltyRecord.market_place_json?.is_active !== false &&
        loyaltyRecord.is_active !== false;

      return Boolean(isInstalled && isEnabled);
    }
  }

  return false;
}

export interface UseLoyaltyReturn {
  isLoyaltyEnabled: boolean;
  profile: LoyaltyProfileResponse | null;
  customer: LoyaltyCustomer | null;
  rewards: LoyaltyRewardItem[];
  claims: LoyaltyClaimItem[];
  claimsCount: number;
  availablePoints: number;
  monetaryValue: number;
  pointsName: string;
  totalEarned: number;
  totalRedeemed: number;
  totalExpired: number;
  referralEnabled: boolean;
  referralCode: string;
  referralLink: string;
  tier: string;
  transactions: LoyaltyTransaction[];
  transactionsTotalCount: number;
  transactionsPage: number;
  transactionsPerPage: number;
  isLoading: boolean;
  isRewardsLoading: boolean;
  isClaimsLoading: boolean;
  isTransactionsLoading: boolean;
  checkoutCalculation: LoyaltyCheckoutCalculation | null;
  isCalculating: boolean;
  isApplying: boolean;
  isRemoving: boolean;
  isClaiming: boolean;
  claimingRewardId: string | number | null;
  isApplyingReferral: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  refetchRewards: () => Promise<void>;
  refetchClaims: () => Promise<void>;
  refetchTransactions: (params?: { page?: number; per_page?: number }) => Promise<void>;
  calculateCheckout: (payload?: { cart_id?: string | number }) => Promise<CalculateLoyaltyCheckoutResponse>;
  applyPoints: (
    payload?: { cart_id?: string | number; points_to_use?: number },
  ) => Promise<ApplyLoyaltyPointsResponse>;
  removePoints: (
    payload?: { cart_id?: string | number },
  ) => Promise<RemoveLoyaltyPointsResponse>;
  claimReward: (rewardId: string | number) => Promise<ClaimLoyaltyRewardResponse>;
  applyReferral: (referralCode: string) => Promise<ApplyLoyaltyReferralResponse>;
  copyReferralCode: () => Promise<boolean>;
  copyReferralLink: () => Promise<boolean>;
  shareWhatsApp: (customText?: string) => void;
}

export const useLoyalty = (options: UseLoyaltyOptions = {}): UseLoyaltyReturn => {
  const { autoFetch = true } = options;
  const { actions, auth, config, cart, setCart, toast, orgData } = useCore();

  const isLoyaltyEnabled = isLoyaltyMarketplaceActive(orgData, config);
  const token = auth?.token ?? auth?.access_token ?? null;
  const signedIn = !!((auth?.isSignedIn ?? false) || token);

  const [profile, setProfile] = useState<LoyaltyProfileResponse | null>(null);
  const [customer, setCustomer] = useState<LoyaltyCustomer | null>(null);
  const [rewards, setRewards] = useState<LoyaltyRewardItem[]>([]);
  const [claims, setClaims] = useState<LoyaltyClaimItem[]>([]);
  const [claimsCount, setClaimsCount] = useState<number>(0);
  const [transactions, setTransactions] = useState<LoyaltyTransaction[]>([]);
  const [transactionsTotalCount, setTransactionsTotalCount] = useState<number>(0);
  const [transactionsPage, setTransactionsPage] = useState<number>(1);
  const [transactionsPerPage, setTransactionsPerPage] = useState<number>(20);
  const transactionsPageRef = useRef<number>(1);
  const transactionsPerPageRef = useRef<number>(20);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isRewardsLoading, setIsRewardsLoading] = useState<boolean>(false);
  const [isClaimsLoading, setIsClaimsLoading] = useState<boolean>(false);
  const [isTransactionsLoading, setIsTransactionsLoading] = useState<boolean>(false);
  const [checkoutCalculation, setCheckoutCalculation] = useState<LoyaltyCheckoutCalculation | null>(null);
  const [isCalculating, setIsCalculating] = useState<boolean>(false);
  const [isApplying, setIsApplying] = useState<boolean>(false);
  const [isRemoving, setIsRemoving] = useState<boolean>(false);
  const [isClaiming, setIsClaiming] = useState<boolean>(false);
  const [claimingRewardId, setClaimingRewardId] = useState<string | number | null>(null);
  const [isApplyingReferral, setIsApplyingReferral] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchProfile = useCallback(async () => {
    if (!isLoyaltyEnabled) {
      setProfile(null);
      setCustomer(null);
      setIsLoading(false);
      return;
    }

    if (!token && !signedIn) {
      setProfile(null);
      setCustomer(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const getProfileFn =
        actions?.getLoyaltyProfile || getLoyaltyProfileAction;
      const res = await getProfileFn({
        token,
        config,
        apiBaseUrl: config?.apiBaseUrl,
        orgId: config?.storeId,
      });

      if (res?.customer) {
        setProfile(res);
        setCustomer(res.customer);
      } else {
        setProfile(res || null);
        setCustomer(null);
      }
    } catch (err: any) {
      console.warn("Failed to fetch loyalty profile:", err);
      setProfile(null);
      setCustomer(null);
      setError(err?.message || "Failed to fetch loyalty profile");
    } finally {
      setIsLoading(false);
    }
  }, [actions?.getLoyaltyProfile, token, signedIn, config, isLoyaltyEnabled]);

  const fetchRewards = useCallback(async () => {
    if (!isLoyaltyEnabled || (!token && !signedIn)) {
      setRewards([]);
      return;
    }

    setIsRewardsLoading(true);
    try {
      const getRewardsFn =
        actions?.getLoyaltyRewards || getLoyaltyRewardsAction;
      const res = await getRewardsFn({
        token,
        config,
        apiBaseUrl: config?.apiBaseUrl,
        orgId: config?.storeId,
      });

      if (res && Array.isArray(res.rewards)) {
        setRewards(res.rewards);
      } else {
        setRewards([]);
      }
    } catch (err: any) {
      console.error("Failed to fetch loyalty rewards:", err);
    } finally {
      setIsRewardsLoading(false);
    }
  }, [actions?.getLoyaltyRewards, token, signedIn, config, isLoyaltyEnabled]);

  const fetchClaims = useCallback(async () => {
    if (!token && !signedIn) {
      setClaims([]);
      setClaimsCount(0);
      return;
    }

    setIsClaimsLoading(true);
    try {
      const getClaimsFn = actions?.getLoyaltyClaims || getLoyaltyClaimsAction;
      const res = await getClaimsFn({
        token,
        config,
        apiBaseUrl: config?.apiBaseUrl,
        orgId: config?.storeId,
      });

      if (res && Array.isArray(res.claims)) {
        setClaims(res.claims);
        setClaimsCount(res.count ?? res.claims.length);
      } else {
        setClaims([]);
        setClaimsCount(0);
      }
    } catch (err: any) {
      console.warn("Failed to fetch loyalty claims:", err);
      setClaims([]);
      setClaimsCount(0);
    } finally {
      setIsClaimsLoading(false);
    }
  }, [actions?.getLoyaltyClaims, token, signedIn, config]);

  const fetchTransactions = useCallback(
    async (params: { page?: number; per_page?: number } = {}) => {
      const page = params.page ?? transactionsPageRef.current;
      const perPage = params.per_page ?? transactionsPerPageRef.current;

      if (!isLoyaltyEnabled || (!token && !signedIn)) {
        setTransactions([]);
        setTransactionsTotalCount(0);
        return;
      }

      setIsTransactionsLoading(true);
      try {
        const getTransactionsFn =
          actions?.getLoyaltyTransactions || getLoyaltyTransactionsAction;
        const res = await getTransactionsFn(
          { page, per_page: perPage },
          {
            token,
            config,
            apiBaseUrl: config?.apiBaseUrl,
            orgId: config?.storeId,
          },
        );

        if (res?.transactions && Array.isArray(res.transactions)) {
          setTransactions(res.transactions);
          setTransactionsTotalCount(res.total_count ?? res.transactions.length);
          const nextPage = res.page ?? page;
          const nextPerPage = res.per_page ?? perPage;
          transactionsPageRef.current = nextPage;
          transactionsPerPageRef.current = nextPerPage;
          setTransactionsPage(nextPage);
          setTransactionsPerPage(nextPerPage);
        } else {
          setTransactions([]);
          setTransactionsTotalCount(0);
        }
      } catch (err: any) {
        console.warn("Failed to fetch loyalty transactions:", err);
        setTransactions([]);
        setTransactionsTotalCount(0);
      } finally {
        setIsTransactionsLoading(false);
      }
    },
    [actions?.getLoyaltyTransactions, token, signedIn, config, isLoyaltyEnabled],
  );

  useEffect(() => {
    if (isLoyaltyEnabled && autoFetch && (token || signedIn)) {
      fetchProfile();
      fetchRewards();
      fetchClaims();
      fetchTransactions({ page: 1, per_page: 20 });
    }
  }, [isLoyaltyEnabled, autoFetch, token, signedIn, fetchProfile, fetchRewards, fetchClaims, fetchTransactions]);

  const calculateCheckout = useCallback(
    async (
      payload: { cart_id?: string | number } = {},
    ): Promise<CalculateLoyaltyCheckoutResponse> => {
      const targetCartId = payload?.cart_id || cart?.id;
      if (!isLoyaltyEnabled || (!token && !signedIn) || !targetCartId) {
        setCheckoutCalculation(null);
        return { success: false };
      }

      setIsCalculating(true);
      try {
        const calcFn =
          actions?.calculateLoyaltyCheckout || calculateLoyaltyCheckoutAction;
        const res = await calcFn(
          { cart_id: String(targetCartId) },
          {
            token,
            config,
            apiBaseUrl: config?.apiBaseUrl,
            orgId: config?.storeId,
          },
        );

        if (res?.calculation) {
          setCheckoutCalculation({
            ...res.calculation,
            message: res.calculation.message ?? res.message,
            reason: res.calculation.reason ?? res.reason,
          });
          return { success: true, ...res };
        }
        setCheckoutCalculation(null);
        return res || { success: false };
      } catch (err: any) {
        console.warn("Failed to calculate loyalty checkout:", err);
        return { success: false, serverError: err?.message };
      } finally {
        setIsCalculating(false);
      }
    },
    [actions?.calculateLoyaltyCheckout, cart?.id, token, signedIn, config, isLoyaltyEnabled],
  );

  const cartItemsCount = (cart as any)?.item_count ?? (cart as any)?.line_items?.length ?? 0;
  const cartTotal = (cart as any)?.total ?? (cart as any)?.subtotal ?? 0;

  useEffect(() => {
    if (isLoyaltyEnabled && autoFetch && (token || signedIn) && cart?.id) {
      calculateCheckout({ cart_id: cart.id });
    } else {
      setCheckoutCalculation(null);
    }
  }, [isLoyaltyEnabled, autoFetch, token, signedIn, cart?.id, cartItemsCount, cartTotal, calculateCheckout]);

  const applyPoints = useCallback(
    async (
      payload: {
        cart_id?: string | number;
        points_to_use?: number;
      } = {},
    ): Promise<ApplyLoyaltyPointsResponse> => {
      const { cart_id, points_to_use } = payload;
      if (!isLoyaltyEnabled) {
        const errMsg = "Loyalty rewards program is not active for this store";
        toast?.error?.(errMsg);
        return { success: false, serverError: errMsg };
      }

      const targetCartId = cart_id || cart?.id;

      if (!targetCartId) {
        const errMsg = "Cart ID is required to apply loyalty points";
        toast?.error?.(errMsg);
        return { success: false, serverError: errMsg };
      }

      if (points_to_use !== undefined && points_to_use !== null && points_to_use <= 0) {
        const errMsg = "Please enter a valid amount of points to redeem";
        toast?.error?.(errMsg);
        return { success: false, serverError: errMsg };
      }

      setIsApplying(true);
      try {
        const applyFn =
          actions?.applyLoyaltyPoints || applyLoyaltyPointsAction;
        const applyPayload: ApplyLoyaltyPointsPayload = {
          cart_id: String(targetCartId),
        };
        if (points_to_use !== undefined && points_to_use !== null) {
          applyPayload.points_to_use = Number(points_to_use);
        }

        const res = await applyFn(
          applyPayload,
          {
            token,
            config,
            apiBaseUrl: config?.apiBaseUrl,
            orgId: config?.storeId,
          },
        );

        if (res?.serverError || res?.error) {
          const msg = res.serverError || res.error;
          toast?.error?.(msg);
          return { ...res, success: false, serverError: msg };
        }

        // If updated cart returned, sync with CoreProvider
        if (res?.cart && setCart) {
          setCart(res.cart);
        } else if (actions?.getCart && token) {
          try {
            const updated = await actions.getCart(config?.regionId, { token });
            if (setCart && updated) {
              setCart(Array.isArray(updated) ? updated[0] : updated);
            }
          } catch {}
        }

        const appliedPoints = Number(
          res?.points_applied ?? res?.points_to_use ?? points_to_use ?? 0,
        );
        toast?.success?.(
          res?.message ||
            `Successfully applied ${appliedPoints} points to your cart!`,
        );

        // Optimistically update loyalty balance
        const convRate =
          customer && customer.available_points > 0 && customer.monetary_value_inr > 0
            ? customer.monetary_value_inr / customer.available_points
            : 0.877;

        setCustomer((prev) => {
          if (!prev) return null;
          const nextAvailable =
            typeof res?.remaining_points === "number"
              ? Math.max(0, res.remaining_points)
              : Math.max(0, prev.available_points - appliedPoints);
          return {
            ...prev,
            available_points: nextAvailable,
            total_redeemed: (prev.total_redeemed || 0) + appliedPoints,
            monetary_value_inr: Math.max(
              0,
              Math.round(nextAvailable * convRate * 100) / 100,
            ),
          };
        });

        await calculateCheckout({ cart_id: targetCartId });

        return {
          success: true,
          cart_id: String(targetCartId),
          points_to_use: appliedPoints,
          ...res,
        };
      } catch (err: any) {
        const errMsg = err?.message || "Failed to apply points to cart";
        toast?.error?.(errMsg);
        return {
          success: false,
          serverError: errMsg,
        };
      } finally {
        setIsApplying(false);
      }
    },
    [cart?.id, actions, token, config, setCart, toast, customer, isLoyaltyEnabled, calculateCheckout],
  );

  const removePoints = useCallback(
    async (
      payload: { cart_id?: string | number } = {},
    ): Promise<RemoveLoyaltyPointsResponse> => {
      const targetCartId = payload?.cart_id || cart?.id;
      if (!targetCartId) {
        const errMsg = "Cart ID is required to remove loyalty points";
        toast?.error?.(errMsg);
        return { success: false, serverError: errMsg };
      }

      setIsRemoving(true);
      try {
        const removeFn =
          actions?.removeLoyaltyPoints || removeLoyaltyPointsAction;
        const res = await removeFn(
          { cart_id: String(targetCartId) },
          {
            token,
            config,
            apiBaseUrl: config?.apiBaseUrl,
            orgId: config?.storeId,
          },
        );

        if (res?.serverError || res?.error) {
          const msg = res.serverError || res.error;
          toast?.error?.(msg);
          return { ...res, success: false, serverError: msg };
        }

        if (res?.cart && setCart) {
          setCart(res.cart);
        } else if (actions?.getCart && token) {
          try {
            const updated = await actions.getCart(config?.regionId, { token });
            if (setCart && updated) {
              setCart(Array.isArray(updated) ? updated[0] : updated);
            }
          } catch {}
        }

        toast?.success?.("Loyalty points removed from your cart");
        await fetchProfile();
        await calculateCheckout({ cart_id: targetCartId });
        return {
          success: true,
          cart_id: String(targetCartId),
          ...res,
        };
      } catch (err: any) {
        const errMsg = err?.message || "Failed to remove loyalty points";
        toast?.error?.(errMsg);
        return { success: false, serverError: errMsg };
      } finally {
        setIsRemoving(false);
      }
    },
    [cart?.id, actions, token, config, setCart, toast, fetchProfile, calculateCheckout],
  );

  const claimReward = useCallback(
    async (rewardId: string | number): Promise<ClaimLoyaltyRewardResponse> => {
      if (!rewardId) {
        const errMsg = "Reward ID is required";
        toast?.error?.(errMsg);
        return { success: false, serverError: errMsg };
      }

      setIsClaiming(true);
      setClaimingRewardId(rewardId);
      try {
        const claimFn =
          actions?.claimLoyaltyReward || claimLoyaltyRewardAction;
        const res = await claimFn(
          { reward_id: String(rewardId) },
          {
            token,
            config,
            apiBaseUrl: config?.apiBaseUrl,
            orgId: config?.storeId,
          },
        );

        if (res?.serverError || res?.error || res?.success === false) {
          const msg = res?.serverError || res?.error || res?.message || "Failed to claim reward";
          toast?.error?.(msg);
          return { ...res, success: false, serverError: msg };
        }

        toast?.success?.(res?.message || "Reward claimed successfully!");
        await Promise.all([
          fetchProfile(),
          fetchRewards(),
          fetchClaims(),
          fetchTransactions({ page: 1, per_page: transactionsPerPage }),
        ]);
        return { success: true, ...res };
      } catch (err: any) {
        const errMsg = err?.message || "Failed to claim reward";
        toast?.error?.(errMsg);
        return { success: false, serverError: errMsg };
      } finally {
        setIsClaiming(false);
        setClaimingRewardId(null);
      }
    },
    [actions, token, config, toast, fetchProfile, fetchRewards, fetchClaims, fetchTransactions, transactionsPerPage],
  );

  const applyReferral = useCallback(
    async (referralCodeInput: string): Promise<ApplyLoyaltyReferralResponse> => {
      const trimmed = String(referralCodeInput || "").trim();
      if (!trimmed) {
        const errMsg = "Please enter a referral code";
        toast?.error?.(errMsg);
        return { success: false, serverError: errMsg };
      }

      setIsApplyingReferral(true);
      try {
        const applyRefFn =
          actions?.applyLoyaltyReferral || applyLoyaltyReferralAction;
        const res = await applyRefFn(
          { referral_code: trimmed },
          {
            token,
            config,
            apiBaseUrl: config?.apiBaseUrl,
            orgId: config?.storeId,
          },
        );

        if (res?.serverError || res?.error || res?.data?.error || res?.success === false) {
          const msg =
            res?.serverError ||
            res?.error ||
            res?.data?.error ||
            res?.message ||
            "Failed to apply referral code";
          toast?.error?.(msg);
          return { ...res, success: false, serverError: msg };
        }

        toast?.success?.(res?.message || "Referral code applied successfully!");
        await fetchProfile();
        return { success: true, ...res };
      } catch (err: any) {
        const errMsg = err?.message || "Failed to apply referral code";
        toast?.error?.(errMsg);
        return { success: false, serverError: errMsg };
      } finally {
        setIsApplyingReferral(false);
      }
    },
    [actions, token, config, toast, fetchProfile],
  );

  const copyReferralCode = useCallback(async (): Promise<boolean> => {
    const code = customer?.referral_code;
    if (!code) return false;
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(code);
        toast?.success?.(`Referral code ${code} copied to clipboard!`);
        return true;
      }
      return false;
    } catch {
      toast?.error?.("Failed to copy referral code");
      return false;
    }
  }, [customer?.referral_code, toast]);

  const copyReferralLink = useCallback(async (): Promise<boolean> => {
    const link = customer?.referral_link;
    if (!link) return false;
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(link);
        toast?.success?.("Referral link copied to clipboard!");
        return true;
      }
      return false;
    } catch {
      toast?.error?.("Failed to copy referral link");
      return false;
    }
  }, [customer?.referral_link, toast]);

  const shareWhatsApp = useCallback(
    (customText?: string) => {
      const link = customer?.referral_link;
      const code = customer?.referral_code;
      const text =
        customText ||
        `Hey! Sign up using my referral link to get exciting discounts on fine fabrics at SBS Textiles: ${link || ""} (Code: ${code || ""})`;
      if (typeof window !== "undefined") {
        window.open(
          `https://wa.me/?text=${encodeURIComponent(text)}`,
          "_blank",
          "noopener,noreferrer",
        );
      }
    },
    [customer?.referral_link, customer?.referral_code],
  );

  // Compute tier based on points or customer property
  const availablePoints = customer?.available_points ?? 0;
  const monetaryValue = customer?.monetary_value_inr ?? 0;
  const pointsName = customer?.points_name ?? "Points";
  const totalEarned = customer?.total_earned ?? availablePoints;
  const totalRedeemed = customer?.total_redeemed ?? 0;
  const totalExpired = customer?.total_expired ?? 0;
  const referralEnabled = Boolean(customer?.referral_enabled);
  const referralCode = customer?.referral_code ?? "";
  const referralLink = customer?.referral_link ?? "";

  const tier =
    customer?.tier ||
    (totalEarned >= 5000
      ? "PLATINUM MEMBER"
      : totalEarned >= 2000
        ? "GOLD MEMBER"
        : "SILVER MEMBER");

  return {
    isLoyaltyEnabled,
    profile,
    customer,
    rewards,
    claims,
    claimsCount,
    availablePoints,
    monetaryValue,
    pointsName,
    totalEarned,
    totalRedeemed,
    totalExpired,
    referralEnabled,
    referralCode,
    referralLink,
    tier,
    transactions,
    transactionsTotalCount,
    transactionsPage,
    transactionsPerPage,
    isLoading,
    isRewardsLoading,
    isClaimsLoading,
    isTransactionsLoading,
    checkoutCalculation,
    isCalculating,
    isApplying,
    isRemoving,
    isClaiming,
    claimingRewardId,
    isApplyingReferral,
    error,
    refetch: fetchProfile,
    refetchRewards: fetchRewards,
    refetchClaims: fetchClaims,
    refetchTransactions: fetchTransactions,
    calculateCheckout,
    applyPoints,
    removePoints,
    claimReward,
    applyReferral,
    copyReferralCode,
    copyReferralLink,
    shareWhatsApp,
  };
};

export default useLoyalty;
