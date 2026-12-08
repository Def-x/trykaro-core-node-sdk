"use client";

import React, { useState, useMemo } from "react";
import { useCore } from "../../context/CoreProvider";
import { useLoyalty } from "../../hooks/useLoyalty";
import { useCurrencyFormat } from "../../hooks/useCurrencyFormat";
import { useStorefrontRouter } from "../../utils/navigation";
import { StorefrontLink as Link } from "../common/StorefrontLink";
import { Popup } from "../ui/Popup";
import {
  AccountAwardIcon,
  AccountGiftIcon,
  AccountCopyIcon,
  AccountCheckIcon,
  AccountShoppingBagIcon,
} from "./AccountIcons";

export interface AccountRewardsPageProps {
  router?: any;
  showBreadcrumb?: boolean;
  className?: string;
}

type TabKey = "dashboard" | "rewards" | "claims" | "history" | "redeem";

interface ActivityRow {
  id: string | number;
  title: string;
  subtitle: string;
  date: string;
  delta: number;
  status: "Available" | "Redeemed" | "Expired" | "Pending";
  expiry?: string;
  type: "earned" | "redeemed" | "expired";
}

export const AccountRewardsPage: React.FC<AccountRewardsPageProps> = ({
  router: overrideRouter,
  showBreadcrumb = true,
  className = "",
}) => {
  const router = useStorefrontRouter(overrideRouter);
  const { cart, setCart, auth, toast, actions, config } = useCore();
  const { formatCurrency } = useCurrencyFormat();

  const {
    isLoyaltyEnabled,
    customer,
    rewards,
    claims,
    claimsCount,
    availablePoints,
    monetaryValue,
    pointsName,
    totalEarned,
    totalRedeemed,
    referralCode,
    referralLink,
    tier,
    transactions,
    transactionsTotalCount,
    transactionsPage,
    transactionsPerPage,
    isRewardsLoading,
    isClaimsLoading,
    isTransactionsLoading,
    refetchTransactions,
    isLoading,
    isApplying,
    isRemoving,
    isClaiming,
    claimingRewardId,
    isApplyingReferral,
    applyPoints,
    removePoints,
    claimReward,
    applyReferral,
    copyReferralCode,
    copyReferralLink,
    shareWhatsApp,
  } = useLoyalty();

  const [activeTab, setActiveTab] = useState<TabKey>("dashboard");
  const [isReferralModalOpen, setIsReferralModalOpen] = useState(false);
  const [pointsToRedeemInput, setPointsToRedeemInput] = useState<number>(100);
  const [historyFilter, setHistoryFilter] = useState<"all" | "earned" | "redeemed" | "expired">("all");
  const [codeCopied, setCodeCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [referralCodeInput, setReferralCodeInput] = useState("");
  const [copiedClaimId, setCopiedClaimId] = useState<string | number | null>(null);
  const [applyingClaimCode, setApplyingClaimCode] = useState<string | null>(null);
  const [removingClaimCode, setRemovingClaimCode] = useState<string | null>(null);

  // Conversion rate (e.g. 100 pts = ₹10.00 or based on monetaryValue / availablePoints)
  const conversionRate = useMemo(() => {
    if (availablePoints > 0 && monetaryValue > 0) {
      return monetaryValue / availablePoints;
    }
    return 0.1; // fallback: 100 pts = ₹10
  }, [availablePoints, monetaryValue]);

  const displayPoints = availablePoints ?? 0;
  const displayMonetaryValue = monetaryValue ?? 0;
  const displayPointsName = pointsName || "Points";
  const displayTotalEarned = totalEarned ?? availablePoints ?? 0;
  const displayTotalRedeemed = totalRedeemed ?? 0;
  const displayReferralCode = referralCode || "";
  const displayReferralLink = referralLink || "";

  const handleCopyCode = async () => {
    const success = await copyReferralCode();
    if (success) {
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 2000);
    }
  };

  const handleCopyLink = async () => {
    const success = await copyReferralLink();
    if (success) {
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    }
  };

  const handleApplyCheckoutPoints = async () => {
    if (!cart?.id) {
      toast?.error?.("Please add items to your cart first.");
      return;
    }
    await applyPoints({ cart_id: cart.id, points_to_use: pointsToRedeemInput });
  };

  const handleRemoveCheckoutPoints = async () => {
    if (!cart?.id) {
      toast?.error?.("No active cart found.");
      return;
    }
    await removePoints({ cart_id: cart.id });
  };

  const handleApplyClaimedReward = async (code: string) => {
    if (!cart?.id) {
      toast?.error?.("Please add items to your cart first.");
      return;
    }
    const token = auth?.token ?? (auth as any)?.access_token;
    if (!token) {
      toast?.error?.("Please sign in to apply a reward.");
      return;
    }
    if (!actions?.applyDiscount) {
      toast?.error?.("Discount action is not configured.");
      return;
    }
    setApplyingClaimCode(code);
    try {
      const result = await actions.applyDiscount({
        token,
        code,
        source: "web",
        region_id: config?.regionId,
        apiBaseUrl: config?.apiBaseUrl,
        orgId: config?.storeId,
      });
      if (result?.serverError) {
        toast?.error?.(result.serverError);
        return;
      }
      setCart?.(result?.cart ?? result);
      toast?.success?.(`Reward ${code} applied to cart!`);
    } catch (err: any) {
      toast?.error?.(err?.data?.error || err?.message || "Failed to apply claimed reward");
    } finally {
      setApplyingClaimCode(null);
    }
  };

  const handleRemoveClaimedReward = async (code: string, discountId: string | number) => {
    const token = auth?.token ?? (auth as any)?.access_token;
    const removeFn = actions?.removeDiscountById || actions?.removeDiscount;
    if (!removeFn) {
      toast?.error?.("Remove discount action is not configured.");
      return;
    }
    setRemovingClaimCode(code);
    try {
      const result = await removeFn({
        token,
        discount_id: discountId,
        region_id: config?.regionId,
        apiBaseUrl: config?.apiBaseUrl,
        orgId: config?.storeId,
      });
      if (result?.serverError) {
        toast?.error?.(result.serverError);
        return;
      }
      setCart?.(result?.cart ?? result);
      toast?.success?.(`Reward ${code} removed from cart.`);
    } catch (err: any) {
      toast?.error?.(err?.data?.error || err?.message || "Failed to remove claimed reward");
    } finally {
      setRemovingClaimCode(null);
    }
  };

  const handleCopyClaimCode = async (claimId: string | number, code?: string) => {
    if (!code) return;
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(code);
        setCopiedClaimId(claimId);
        toast?.success?.(`Voucher code ${code} copied!`);
        setTimeout(() => setCopiedClaimId(null), 2000);
      }
    } catch {
      toast?.error?.("Failed to copy voucher code");
    }
  };

  const handleApplyReferralSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await applyReferral(referralCodeInput);
    if (res?.success) {
      setReferralCodeInput("");
    }
  };

  const formatTransactionDate = (dateStr?: string) => {
    if (!dateStr) return "Today";
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  const activityRows: ActivityRow[] = useMemo(() => {
    if (transactions && transactions.length > 0) {
      return transactions.map((t) => {
        const isEarned = t.transaction_type === "earned";
        const isExpired = t.transaction_type === "expired";
        const isRedeemed = t.transaction_type === "redeemed";
        const delta = isEarned ? t.points : -t.points;
        const type: "earned" | "redeemed" | "expired" = isExpired
          ? "expired"
          : isRedeemed
            ? "redeemed"
            : "earned";

        const title =
          t.title ||
          t.metadata?.rule_name ||
          (t.source_type === "purchase" ? "Purchase Reward" : "Loyalty Reward");

        const subtitle =
          t.description ||
          (t.source_id
            ? `Order #${t.source_id.slice(0, 8)} • ${t.metadata?.action_type || t.source_type}`
            : (t.metadata?.action_type || "Standard Loyalty Transaction"));

        const status: "Available" | "Redeemed" | "Expired" | "Pending" =
          t.status === "completed"
            ? "Available"
            : t.status === "pending"
              ? "Pending"
              : "Available";

        return {
          id: t.id,
          title,
          subtitle,
          date: formatTransactionDate(t.created_at),
          delta,
          status,
          expiry: isEarned ? "Available" : undefined,
          type,
        };
      });
    }
    return [];
  }, [transactions]);

  const filteredActivity = useMemo(() => {
    if (historyFilter === "all") return activityRows;
    return activityRows.filter((item) => item.type === historyFilter);
  }, [activityRows, historyFilter]);

  if (!isLoyaltyEnabled) {
    return (
      <div className={`w-full font-sans text-[#222222] ${className}`}>
        {showBreadcrumb && (
          <nav aria-label="Breadcrumb" className="mb-6 text-xs text-gray-500 font-medium">
            <ol className="flex items-center gap-1.5 flex-wrap">
              <li>
                <Link href="/" className="hover:text-gray-900 transition-colors">
                  Home
                </Link>
              </li>
              <li>/</li>
              <li>
                <Link href="/account" className="hover:text-gray-900 transition-colors">
                  My Account
                </Link>
              </li>
              <li>/</li>
              <li className="font-semibold text-gray-900">Loyalty &amp; Rewards</li>
            </ol>
          </nav>
        )}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-gray-200 bg-white p-12 text-center shadow-xs">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-amber-500">
            <AccountAwardIcon className="h-8 w-8" />
          </div>
          <h2 className="text-[20px] font-bold text-[#1C1C1C]">
            Loyalty &amp; Rewards Program
          </h2>
          <p className="mt-2 max-w-md text-[14px] text-gray-500">
            The loyalty and rewards program is not currently active for this store. Please check back later or continue shopping.
          </p>
          <button
            onClick={() => router.push("/account")}
            className="mt-6 inline-flex items-center justify-center rounded-lg bg-[#1C1C1C] px-6 py-2.5 text-[14px] font-semibold text-white transition hover:bg-black cursor-pointer"
          >
            Back to My Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`w-full font-sans text-[#222222] ${className}`}>
      {/* ── Top Header / Breadcrumb & Nav Tabs ── */}
      <div className="flex flex-col gap-4 border-b border-gray-200 pb-4 mb-6 md:flex-row md:items-center md:justify-between">
        {showBreadcrumb && (
          <nav aria-label="Breadcrumb" className="text-xs text-gray-500 font-medium">
            <ol className="flex items-center gap-1.5 flex-wrap">
              <li>
                <Link href="/" className="hover:text-gray-900 transition-colors">
                  Home
                </Link>
              </li>
              <li>/</li>
              <li>
                <Link href="/account" className="hover:text-gray-900 transition-colors">
                  My Account
                </Link>
              </li>
              <li>/</li>
              <li className="font-semibold text-gray-900">Loyalty &amp; Rewards</li>
            </ol>
          </nav>
        )}

        {/* Tab pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
          {(
            [
              { key: "dashboard", label: "Dashboard" },
              { key: "rewards", label: "Redeem & Voucher Catalog" },
              {
                key: "claims",
                label: claimsCount > 0 ? `My Claimed Vouchers (${claimsCount})` : "My Claimed Vouchers",
              },
              { key: "history", label: "Points Activity & History" },
              { key: "redeem", label: "Redeem at Checkout" },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`whitespace-nowrap px-4 py-1.5 text-xs font-semibold rounded-full transition-all cursor-pointer ${
                  isActive
                    ? "bg-[#E65100] text-white shadow-sm"
                    : "bg-white border border-gray-200 text-gray-600 hover:border-gray-400 hover:text-gray-900"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Main Tab Content ── */}
      {activeTab === "dashboard" && (
        <div className="flex flex-col gap-6">
          {/* ── Hero Balance Card ── */}
          <div className="relative rounded-2xl border border-orange-200/80 bg-gradient-to-br from-white via-orange-50/20 to-amber-50/30 p-6 md:p-8 shadow-sm">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                    SBS Rewards Balance
                  </span>
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-bold tracking-wide text-emerald-700 border border-emerald-200">
                    <AccountAwardIcon className="h-3 w-3" />
                    TIER: {tier}
                  </span>
                </div>

                <div className="mt-2 flex items-baseline gap-2.5">
                  <span className="text-4xl md:text-5xl font-extrabold tracking-tight text-gray-900">
                    {displayPoints.toLocaleString()}
                  </span>
                  <span className="text-xl md:text-2xl font-bold uppercase tracking-wide text-[#E65100]">
                    {displayPointsName}
                  </span>
                </div>

                <p className="mt-2 flex items-center gap-1.5 text-xs text-gray-600 font-medium">
                  <span className="text-[#E65100]">✪</span>
                  <span>
                    Worth{" "}
                    <strong className="text-gray-900">
                      {formatCurrency(displayMonetaryValue)}
                    </strong>{" "}
                    off eligible orders (100 pts = {formatCurrency(100 * conversionRate)})
                  </span>
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2 lg:pt-0">
                <button
                  type="button"
                  onClick={() => setActiveTab("redeem")}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#E65100] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#cf4800] transition-colors cursor-pointer"
                >
                  <AccountShoppingBagIcon className="h-4 w-4" />
                  Shop &amp; Redeem Points
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("history")}
                  className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
                >
                  View Full History
                </button>

                <button
                  type="button"
                  onClick={() => setIsReferralModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-lg border border-orange-300 bg-orange-50/50 px-4 py-2.5 text-xs font-semibold text-[#E65100] hover:bg-orange-100/50 transition-colors cursor-pointer"
                >
                  <AccountGiftIcon className="h-4 w-4" />
                  Refer a Friend
                </button>
              </div>
            </div>
          </div>

          {/* ── Key Metrics 4-Card Grid ── */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
              <span className="text-xs font-medium text-gray-500">Available to Redeem</span>
              <p className="mt-1 text-xl sm:text-2xl font-bold text-gray-900">
                {displayPoints.toLocaleString()}{" "}
                <span className="text-xs font-normal text-gray-500">pts</span>
              </p>
              <p className="mt-1 text-xs font-semibold text-emerald-600">
                {formatCurrency(displayMonetaryValue)} cash value
              </p>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
              <span className="text-xs font-medium text-gray-500">Total Earned to Date</span>
              <p className="mt-1 text-xl sm:text-2xl font-bold text-gray-900">
                {displayTotalEarned.toLocaleString()}{" "}
                <span className="text-xs font-normal text-gray-500">pts</span>
              </p>
              <p className="mt-1 text-xs text-gray-500">Lifetime earned</p>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
              <span className="text-xs font-medium text-gray-500">Total Redeemed</span>
              <p className="mt-1 text-xl sm:text-2xl font-bold text-gray-900">
                {displayTotalRedeemed.toLocaleString()}{" "}
                <span className="text-xs font-normal text-gray-500">pts</span>
              </p>
              <p className="mt-1 text-xs font-semibold text-emerald-600">
                {formatCurrency(displayTotalRedeemed * conversionRate)} saved
              </p>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
              <span className="text-xs font-medium text-gray-500">Pending Qualification</span>
              <p className="mt-1 text-xl sm:text-2xl font-bold text-gray-900">
                {customer?.pending_points ?? 0}{" "}
                <span className="text-xs font-normal text-gray-500">pts</span>
              </p>
              <p className="mt-1 text-xs text-gray-500">
                {customer?.pending_points ? "Pending qualification" : "No points in transit"}
              </p>
            </div>
          </div>

          {/* ── Redeem Points for Discount Vouchers (Preview) ── */}
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-gray-900">Redeem Points for Discount Vouchers</h3>
                <p className="text-xs text-gray-500">
                  Convert your loyalty points into exclusive single-use discount vouchers
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("rewards")}
                className="text-xs font-semibold text-[#E65100] hover:underline cursor-pointer"
              >
                View All Vouchers &rarr;
              </button>
            </div>

            {isRewardsLoading ? (
              <p className="py-6 text-center text-xs text-gray-500">Loading available rewards...</p>
            ) : rewards.length === 0 ? (
              <p className="py-6 text-center text-xs text-gray-500">No rewards available right now.</p>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {rewards.slice(0, 3).map((reward) => {
                  const cost = reward.points_cost ?? reward.points_required ?? 0;
                  const canClaim = reward.can_claim !== false && displayPoints >= cost;
                  const isClaimingThis = isClaiming && claimingRewardId === reward.id;
                  return (
                    <div
                      key={reward.id}
                      className="flex flex-col justify-between rounded-xl border border-gray-200 bg-white p-4 shadow-xs"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                            {reward.reward_value_display || reward.reward_type?.replace(/_/g, " ") || "Reward"}
                          </span>
                          {reward.badge_text && (
                            <span
                              className="rounded px-2 py-0.5 text-[10px] font-bold text-white"
                              style={{ backgroundColor: reward.card_color || "#E65100" }}
                            >
                              {reward.badge_text}
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-bold text-gray-900">
                          {reward.name || reward.title}
                        </h4>
                        {(reward.subtitle || reward.description) && (
                          <p className="mt-1 text-xs text-gray-600 line-clamp-2">
                            {reward.subtitle || reward.description}
                          </p>
                        )}
                        <div className="mt-2 space-y-0.5 text-[11px] text-gray-500">
                          {reward.min_cart_value ? (
                            <p>Min order: {formatCurrency(reward.min_cart_value)}</p>
                          ) : null}
                          {reward.validity && <p>Validity: {reward.validity}</p>}
                          {reward.ineligibility_reason && !canClaim && (
                            <p className="text-red-600 font-medium">{reward.ineligibility_reason}</p>
                          )}
                        </div>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3">
                        <div>
                          <span className="text-[10px] uppercase text-gray-400 font-bold block">Required</span>
                          <span className="text-sm font-extrabold text-gray-900">{cost} PTS</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => claimReward(reward.id)}
                          disabled={!canClaim || isClaimingThis}
                          className="rounded-lg bg-[#E65100] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#cf4800] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                        >
                          {isClaimingThis ? "Claiming..." : "Claim Reward"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* ── My Claimed Rewards & Vouchers (Preview) ── */}
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-gray-900">My Claimed Rewards &amp; Vouchers</h3>
                <p className="text-xs text-gray-500">Your wallet of claimed voucher codes ready to use at checkout</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("claims")}
                className="text-xs font-semibold text-[#E65100] hover:underline cursor-pointer"
              >
                View All ({claimsCount}) &rarr;
              </button>
            </div>

            {isClaimsLoading ? (
              <p className="py-4 text-center text-xs text-gray-500">Loading claimed vouchers...</p>
            ) : claims.length === 0 ? (
              <p className="py-4 text-center text-xs text-gray-500">
                No claimed vouchers yet. Claim a reward above to get a voucher code.
              </p>
            ) : (
              <div className="space-y-2.5">
                {claims.slice(0, 3).map((claim) => {
                  const code = claim.voucher_code || claim.coupon_code || claim.code || claim.discount_code;
                  return (
                    <div
                      key={claim.id}
                      className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-orange-200/80 bg-orange-50/30 p-3.5"
                    >
                      <div>
                        <p className="text-xs font-bold text-gray-900">
                          {claim.reward_name || claim.name || "Claimed Reward"}
                        </p>
                        <p className="text-[11px] text-gray-500">
                          Status: <span className="font-semibold capitalize">{claim.status || "active"}</span>
                          {claim.expires_at ? ` • Expires ${formatTransactionDate(claim.expires_at)}` : ""}
                        </p>
                      </div>
                      {code && (
                        <div className="flex items-center gap-2">
                          <span className="rounded border border-gray-300 bg-white px-2.5 py-1 font-mono text-xs font-bold text-gray-900">
                            {code}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyClaimCode(claim.id, code)}
                            className="rounded border border-orange-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#E65100] hover:bg-orange-50 cursor-pointer"
                          >
                            {copiedClaimId === claim.id ? "Copied" : "Copy"}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* ── Recent Loyalty Activity Table ── */}
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-gray-900">Recent Loyalty Activity</h3>
                <p className="text-xs text-gray-500">Last 5 ledger transactions and their validity</p>
              </div>
              <span className="text-[11px] font-medium text-gray-500">
                Ledger Currency: SBS Points
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 text-gray-400 font-bold uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-3">Activity / Reference</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3 text-right">Points Delta</th>
                    <th className="py-2.5 px-3 text-right">Status / Expiry</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {activityRows.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-xs text-gray-500">
                        No loyalty transactions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    activityRows.slice(0, 5).map((row) => (
                      <tr key={row.id} className="hover:bg-gray-50/70 transition-colors">
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                row.delta > 0
                                  ? "bg-emerald-50 text-emerald-600"
                                  : row.type === "expired"
                                    ? "bg-gray-100 text-gray-500"
                                    : "bg-red-50 text-red-600"
                              }`}
                            >
                              {row.delta > 0 ? "+" : row.type === "expired" ? "⟳" : "−"}
                            </span>
                            <div>
                              <p className="font-semibold text-gray-900">{row.title}</p>
                              <p className="text-[11px] text-gray-500">{row.subtitle}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-gray-600 whitespace-nowrap">{row.date}</td>
                        <td
                          className={`py-3 px-3 text-right font-bold whitespace-nowrap ${
                            row.delta > 0 ? "text-emerald-600" : "text-red-600"
                          }`}
                        >
                          {row.delta > 0 ? `+${row.delta}` : row.delta} Pts
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <span
                            className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${
                              row.status === "Available"
                                ? "bg-emerald-50 text-emerald-700"
                                : row.status === "Redeemed"
                                  ? "bg-gray-100 text-gray-600"
                                  : "bg-red-50 text-red-700"
                            }`}
                          >
                            {row.status} {row.expiry ? `(${row.expiry})` : ""}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-4 border-t border-gray-100 pt-3 text-center">
              <button
                type="button"
                onClick={() => setActiveTab("history")}
                className="text-xs font-semibold text-[#E65100] hover:underline cursor-pointer"
              >
                View All {transactionsTotalCount > 0 ? `${transactionsTotalCount} ` : ""}Transactions &rarr;
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Tab: Redeem & Voucher Catalog ── */}
      {activeTab === "rewards" && (
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-xs">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-6">
            <div>
              <h3 className="text-base font-bold text-gray-900">Redeem &amp; Voucher Catalog</h3>
              <p className="text-xs text-gray-500">
                Available Balance: <strong>{displayPoints.toLocaleString()} {displayPointsName}</strong>
              </p>
            </div>
          </div>

          {isRewardsLoading ? (
            <p className="py-8 text-center text-xs text-gray-500">Loading available rewards...</p>
          ) : rewards.length === 0 ? (
            <p className="py-8 text-center text-xs text-gray-500">No rewards available right now.</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {rewards.map((reward) => {
                const cost = reward.points_cost ?? reward.points_required ?? 0;
                const canClaim = reward.can_claim !== false && displayPoints >= cost;
                const isClaimingThis = isClaiming && claimingRewardId === reward.id;
                return (
                  <div
                    key={reward.id}
                    className="flex flex-col justify-between rounded-xl border border-gray-200 bg-white p-5 shadow-xs"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                          {reward.reward_value_display || reward.reward_type?.replace(/_/g, " ") || "Reward"}
                        </span>
                        {reward.badge_text && (
                          <span
                            className="rounded px-2 py-0.5 text-[10px] font-bold text-white"
                            style={{ backgroundColor: reward.card_color || "#E65100" }}
                          >
                            {reward.badge_text}
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-gray-900">{reward.name || reward.title}</h4>
                      {(reward.subtitle || reward.description) && (
                        <p className="mt-1 text-xs text-gray-600">{reward.subtitle || reward.description}</p>
                      )}
                      <div className="mt-3 space-y-1 text-[11px] text-gray-500">
                        {reward.min_cart_value ? <p>Min order: {formatCurrency(reward.min_cart_value)}</p> : null}
                        {reward.validity && <p>Validity: {reward.validity}</p>}
                        {reward.usage_limit_per_customer != null && (
                          <p>
                            Claims: {reward.claims_used ?? 0} / {reward.usage_limit_per_customer}
                          </p>
                        )}
                        {reward.terms_and_conditions && (
                          <p className="text-[10px] text-gray-400">{reward.terms_and_conditions}</p>
                        )}
                        {reward.ineligibility_reason && !canClaim && (
                          <p className="text-red-600 font-medium">{reward.ineligibility_reason}</p>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3">
                      <div>
                        <span className="text-[10px] uppercase text-gray-400 font-bold block">Required Cost</span>
                        <span className="text-sm font-extrabold text-gray-900">{cost} PTS</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => claimReward(reward.id)}
                        disabled={!canClaim || isClaimingThis}
                        className="rounded-lg bg-[#E65100] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#cf4800] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                      >
                        {isClaimingThis ? "Claiming..." : "Claim Reward"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Tab: My Claimed Vouchers ── */}
      {activeTab === "claims" && (
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-xs">
          <div className="mb-6">
            <h3 className="text-base font-bold text-gray-900">Claimed Rewards &amp; Vouchers</h3>
            <p className="text-xs text-gray-500">History of all rewards you have claimed ({claimsCount})</p>
          </div>

          {isClaimsLoading ? (
            <p className="py-8 text-center text-xs text-gray-500">Loading claimed vouchers...</p>
          ) : claims.length === 0 ? (
            <p className="py-8 text-center text-xs text-gray-500">
              You haven&apos;t claimed any rewards yet.
            </p>
          ) : (
            <div className="space-y-3">
              {claims.map((claim) => {
                const code = claim.voucher_code || claim.coupon_code || claim.code || claim.discount_code;
                return (
                  <div
                    key={claim.id}
                    className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-gray-200 p-4"
                  >
                    <div>
                      <p className="text-sm font-bold text-gray-900">
                        {claim.reward_name || claim.name || "Claimed Reward"}
                      </p>
                      <p className="mt-0.5 text-xs text-gray-500">
                        Status: <span className="font-semibold capitalize">{claim.status || "active"}</span>
                        {claim.claimed_at ? ` • Claimed ${formatTransactionDate(claim.claimed_at)}` : ""}
                        {claim.expires_at ? ` • Expires ${formatTransactionDate(claim.expires_at)}` : ""}
                      </p>
                    </div>
                    {code && (
                      <div className="flex items-center gap-2">
                        <span className="rounded border border-gray-300 bg-gray-50 px-3 py-1.5 font-mono text-xs font-bold text-gray-900">
                          {code}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyClaimCode(claim.id, code)}
                          className="rounded-lg border border-orange-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#E65100] hover:bg-orange-50 cursor-pointer"
                        >
                          {copiedClaimId === claim.id ? "Copied" : "Copy Code"}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Tab 2: Points Activity & History ── */}

      {/* ── Tab 3: Points Activity & History ── */}
      {activeTab === "history" && (
        <div className="flex flex-col gap-6">
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-xs">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
              <div>
                <h3 className="text-base font-bold text-gray-900">Points Activity Ledger</h3>
                <p className="text-xs text-gray-500">Complete transaction history and validity status</p>
              </div>

              <div className="flex items-center gap-2">
                {(["all", "earned", "redeemed", "expired"] as const).map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => setHistoryFilter(filter)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition-all cursor-pointer ${
                      historyFilter === filter
                        ? "bg-[#E65100] text-white"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                  >
                    {filter}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 text-gray-400 font-bold uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-3">Activity / Reference</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3 text-right">Points Delta</th>
                    <th className="py-2.5 px-3 text-right">Status / Expiry</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredActivity.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-xs text-gray-500">
                        No transactions found for this filter.
                      </td>
                    </tr>
                  ) : (
                    filteredActivity.map((row) => (
                      <tr key={row.id} className="hover:bg-gray-50/70 transition-colors">
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                row.delta > 0
                                  ? "bg-emerald-50 text-emerald-600"
                                  : row.type === "expired"
                                    ? "bg-gray-100 text-gray-500"
                                    : "bg-red-50 text-red-600"
                              }`}
                            >
                              {row.delta > 0 ? "+" : row.type === "expired" ? "⟳" : "−"}
                            </span>
                            <div>
                              <p className="font-semibold text-gray-900">{row.title}</p>
                              <p className="text-[11px] text-gray-500">{row.subtitle}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-gray-600 whitespace-nowrap">{row.date}</td>
                        <td
                          className={`py-3 px-3 text-right font-bold whitespace-nowrap ${
                            row.delta > 0 ? "text-emerald-600" : "text-red-600"
                          }`}
                        >
                          {row.delta > 0 ? `+${row.delta}` : row.delta} Pts
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <span
                            className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${
                              row.status === "Available"
                                ? "bg-emerald-50 text-emerald-700"
                                : row.status === "Redeemed"
                                  ? "bg-gray-100 text-gray-600"
                                  : "bg-red-50 text-red-700"
                            }`}
                          >
                            {row.status} {row.expiry ? `(${row.expiry})` : ""}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {transactionsTotalCount > transactionsPerPage && (
              <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-3 text-xs text-gray-500">
                <span>
                  Showing {Math.min(filteredActivity.length, transactionsPerPage)} of{" "}
                  {transactionsTotalCount} transactions
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      refetchTransactions({
                        page: Math.max(1, transactionsPage - 1),
                        per_page: transactionsPerPage,
                      })
                    }
                    disabled={transactionsPage <= 1 || isTransactionsLoading}
                    className="rounded border border-gray-300 px-2.5 py-1 text-xs font-semibold hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
                  >
                    Previous
                  </button>
                  <span className="font-semibold text-gray-700">
                    Page {transactionsPage} of{" "}
                    {Math.ceil(transactionsTotalCount / transactionsPerPage) || 1}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      refetchTransactions({
                        page: transactionsPage + 1,
                        per_page: transactionsPerPage,
                      })
                    }
                    disabled={
                      transactionsPage >=
                        Math.ceil(transactionsTotalCount / transactionsPerPage) ||
                      isTransactionsLoading
                    }
                    className="rounded border border-gray-300 px-2.5 py-1 text-xs font-semibold hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Tab 3: Redeem at Checkout ── */}
      {activeTab === "redeem" && (
        <div className="flex flex-col gap-6">
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-xs max-w-2xl mx-auto w-full">
            <div className="flex items-center gap-3 border-b border-gray-100 pb-4">
              <div className="rounded-lg bg-orange-100 p-2 text-[#E65100]">
                <AccountShoppingBagIcon className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">Redeem Points on Active Cart</h3>
                <p className="text-xs text-gray-500">
                  Available: <strong>{displayPoints.toLocaleString()} Points</strong> (Worth{" "}
                  <strong>{formatCurrency(displayMonetaryValue)}</strong>)
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              {cart?.id ? (
                <div className="rounded-lg bg-gray-50 p-4 border border-gray-200 text-xs">
                  <div className="flex justify-between text-gray-700 mb-1">
                    <span>Active Cart:</span>
                    <span className="font-mono text-gray-900">{cart.id}</span>
                  </div>
                  <div className="flex justify-between text-gray-700">
                    <span>Items in Cart:</span>
                    <span className="font-semibold text-gray-900">
                      {cart.item_count ?? cart.line_items?.length ?? 1} item(s)
                    </span>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg bg-amber-50 p-4 border border-amber-200 text-xs text-amber-800">
                  <p className="font-semibold">No active cart found</p>
                  <p className="mt-1">
                    Add fabrics to your cart to apply points directly during checkout. You can also test the points application simulator below.
                  </p>
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-gray-700">
                  Points to Use (Minimum: 100 pts)
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="number"
                    value={pointsToRedeemInput}
                    onChange={(e) => setPointsToRedeemInput(Number(e.target.value))}
                    max={displayPoints}
                    min={100}
                    step={50}
                    className="flex-1 rounded-lg border border-gray-300 p-2.5 text-sm font-semibold text-gray-900 outline-none focus:border-[#E65100]"
                  />
                  <button
                    type="button"
                    onClick={() => setPointsToRedeemInput(displayPoints)}
                    className="rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                  >
                    Use Max
                  </button>
                </div>
              </div>

              {/* Quick Preset Buttons */}
              <div className="flex flex-wrap gap-2 pt-1">
                {[100, 250, 500, 1000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPointsToRedeemInput(preset)}
                    className="rounded-md border border-gray-200 bg-gray-50 px-3 py-1 text-xs font-medium text-gray-700 hover:bg-orange-50 hover:border-orange-300 hover:text-[#E65100] transition-colors cursor-pointer"
                  >
                    {preset} Pts ({formatCurrency(preset * conversionRate)})
                  </button>
                ))}
              </div>

              {/* Discount Preview */}
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-800">
                <div className="flex items-center justify-between font-bold text-sm">
                  <span>Estimated Savings:</span>
                  <span className="text-emerald-700">
                    -{formatCurrency(pointsToRedeemInput * conversionRate)}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-emerald-600">
                  Remaining balance after redemption:{" "}
                  <strong>
                    {Math.max(0, displayPoints - pointsToRedeemInput).toLocaleString()} Points
                  </strong>
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={handleApplyCheckoutPoints}
                  disabled={isApplying || pointsToRedeemInput <= 0}
                  className="flex-1 rounded-lg bg-[#E65100] py-3 text-sm font-bold text-white shadow-sm hover:bg-[#cf4800] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {isApplying ? "Applying Points..." : `Apply ${pointsToRedeemInput} Points to Cart`}
                </button>
                {cart?.id && (
                  <button
                    type="button"
                    onClick={handleRemoveCheckoutPoints}
                    disabled={isRemoving}
                    className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700 hover:bg-red-100 transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {isRemoving ? "Removing..." : "Remove Applied Points"}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* ── Apply Claimed Reward to Active Cart ── */}
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-xs max-w-2xl mx-auto w-full">
            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-orange-100 p-2 text-[#E65100]">
                  <AccountGiftIcon className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-gray-900">Apply Claimed Reward</h3>
                  <p className="text-xs text-gray-500">
                    Apply your claimed voucher codes directly to your active cart
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("rewards")}
                className="text-xs font-semibold text-[#E65100] hover:underline cursor-pointer"
              >
                Get More Vouchers &rarr;
              </button>
            </div>

            <div className="mt-5">
              {isClaimsLoading ? (
                <p className="py-6 text-center text-xs text-gray-500">Loading claimed rewards...</p>
              ) : claims.length === 0 ? (
                <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50/70 p-6 text-center">
                  <p className="text-xs text-gray-500">
                    No claimed rewards available yet. Claim a reward from the catalog to apply it at checkout.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab("rewards")}
                    className="mt-3 inline-flex items-center rounded-lg bg-[#E65100] px-4 py-2 text-xs font-semibold text-white hover:bg-[#cf4800] transition-colors cursor-pointer"
                  >
                    Browse Vouchers
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {claims.map((claim) => {
                    const code = claim.voucher_code || claim.coupon_code || claim.code || claim.discount_code;
                    const appliedDiscount = ((cart as any)?.cart_discounts || []).find(
                      (d: any) => code && String(d?.code || "").toLowerCase() === String(code).toLowerCase(),
                    );
                    const isApplied = Boolean(appliedDiscount);
                    const isApplyingThis = Boolean(code && applyingClaimCode === code);
                    const isRemovingThis = Boolean(code && removingClaimCode === code);
                    const isInactive =
                      claim.status &&
                      !["active", "claimed", "available"].includes(String(claim.status).toLowerCase());

                    return (
                      <div
                        key={claim.id}
                        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-gray-200 p-4"
                      >
                        <div>
                          <p className="text-sm font-bold text-gray-900">
                            {claim.reward_name || claim.name || "Claimed Reward"}
                          </p>
                          <p className="mt-0.5 text-xs text-gray-500">
                            Status: <span className="font-semibold capitalize">{claim.status || "active"}</span>
                            {claim.expires_at ? ` • Expires ${formatTransactionDate(claim.expires_at)}` : ""}
                          </p>
                        </div>

                        {code && (
                          <div className="flex items-center gap-2">
                            <span className="rounded border border-gray-300 bg-gray-50 px-2.5 py-1.5 font-mono text-xs font-bold text-gray-900">
                              {code}
                            </span>
                            {isApplied ? (
                              <button
                                type="button"
                                onClick={() => handleRemoveClaimedReward(code, appliedDiscount.id)}
                                disabled={isRemovingThis}
                                className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100 transition-colors disabled:opacity-60 cursor-pointer"
                              >
                                {isRemovingThis ? "Removing..." : "Remove"}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleApplyClaimedReward(code)}
                                disabled={isApplyingThis || Boolean(isInactive)}
                                className="rounded-lg bg-[#E65100] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#cf4800] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                              >
                                {isApplyingThis ? "Applying..." : "Apply to Cart"}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Loyalty Program Footer ── */}
      <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-gray-200 pt-6 pb-2 text-[11px] text-gray-500 sm:flex-row">
        <p>SBS Textiles &bull; Pure Linens, Cottons &amp; Fine Suiting Since 1994</p>
        <div className="flex items-center gap-4">
          <Link href="/terms" className="hover:text-gray-900 transition-colors">
            Terms of Loyalty Program
          </Link>
          <Link href="/policy" className="hover:text-gray-900 transition-colors">
            Points Expiry Policy
          </Link>
          <Link href="/contact" className="hover:text-gray-900 transition-colors">
            Customer Support
          </Link>
        </div>
      </div>

      {/* ── Referral Modal ── */}
      {isReferralModalOpen && (
        <Popup
          isOpen={isReferralModalOpen}
          onClose={() => setIsReferralModalOpen(false)}
          title="Refer Friends & Earn 500 SBS Points"
        >
          <div className="space-y-4 py-2">
            <p className="text-xs text-gray-600 leading-relaxed">
              Give your friends <strong>₹200 off</strong> on their first fabric purchase of ₹1,000+. When they complete their order, you automatically get <strong>500 SBS Points</strong> added to your account!
            </p>

            {/* Referral Code Box */}
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                Your Referral Code
              </label>
              <div className="mt-1 flex items-center justify-between rounded-lg border border-gray-300 bg-gray-50 p-2.5">
                <span className="font-mono text-sm font-bold tracking-wider text-gray-900">
                  {displayReferralCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1.5 rounded bg-white px-2.5 py-1 text-xs font-semibold text-gray-700 border border-gray-200 hover:bg-gray-100 transition-colors cursor-pointer"
                >
                  {codeCopied ? (
                    <>
                      <AccountCheckIcon className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-emerald-600">Copied</span>
                    </>
                  ) : (
                    <>
                      <AccountCopyIcon className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Referral Link Box */}
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                Your Referral Link
              </label>
              <div className="mt-1 flex items-center justify-between rounded-lg border border-gray-300 bg-gray-50 p-2.5">
                <span className="truncate pr-2 font-mono text-xs text-gray-700">
                  {displayReferralLink}
                </span>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded bg-white px-2.5 py-1 text-xs font-semibold text-gray-700 border border-gray-200 hover:bg-gray-100 transition-colors cursor-pointer"
                >
                  {linkCopied ? (
                    <>
                      <AccountCheckIcon className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-emerald-600">Copied</span>
                    </>
                  ) : (
                    <>
                      <AccountCopyIcon className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* WhatsApp Share Button */}
            <button
              type="button"
              onClick={() => shareWhatsApp()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#25D366] py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#20ba59] transition-colors cursor-pointer"
            >
              Share on WhatsApp
            </button>

            {/* Apply Friend's Referral Code */}
            <form onSubmit={handleApplyReferralSubmit} className="border-t border-gray-200 pt-4 space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-gray-500 block">
                Have a Friend&apos;s Referral Code?
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={referralCodeInput}
                  onChange={(e) => setReferralCodeInput(e.target.value)}
                  placeholder="Enter referral code (e.g. REF-6CA155-535D)"
                  className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-900 outline-none focus:border-[#E65100]"
                />
                <button
                  type="submit"
                  disabled={isApplyingReferral || !referralCodeInput.trim()}
                  className="rounded-lg bg-[#E65100] px-4 py-2 text-xs font-bold text-white hover:bg-[#cf4800] disabled:opacity-50 cursor-pointer"
                >
                  {isApplyingReferral ? "Applying..." : "Apply"}
                </button>
              </div>
            </form>
          </div>
        </Popup>
      )}
    </div>
  );
};

export default AccountRewardsPage;
