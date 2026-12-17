"use client";

import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useCore } from "../../context/CoreProvider";
import { useAddToCart } from "../../hooks/useAddToCart";
import { useCurrencyFormat } from "../../hooks/useCurrencyFormat";
import { useLoyalty } from "../../hooks/useLoyalty";
import {
  canStackMoreDiscounts,
  filterDiscountsAndClaims,
  getClaimCode,
  resolveEnteredCodeTarget,
} from "../../utils/loyaltyCodeMatch";
import FastCheckoutDrawer from "./FastCheckoutDrawer";

export interface CartDrawerProps {
  isOpen?: boolean;
  onClose?: () => void;
  freeShippingThreshold?: number;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen: propIsOpen,
  onClose: propOnClose,
  freeShippingThreshold: propThreshold,
}) => {
  const [mounted, setMounted] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [couponApplying, setCouponApplying] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [availableDiscounts, setAvailableDiscounts] = useState<any[]>([]);
  const [discountsLoading, setDiscountsLoading] = useState(false);

  const {
    cart,
    setCart,
    actions,
    config,
    auth,
    primaryColor = "#00214c",
    toast,
    isCartDrawerOpen: contextIsOpen,
    closeCartDrawer: contextCloseDrawer,
  } = useCore();

  const {
    cartItems = [],
    handleAddToCart,
    handleDecreaseQty,
    handleDeleteLineItem,
    isAddToCartLoading,
    deletingLineItemId,
  } = useAddToCart();

  const { formatCurrency } = useCurrencyFormat();

  // Determine controlled vs context open state
  const isOpen = propIsOpen !== undefined ? propIsOpen : (contextIsOpen ?? false);
  const onClose = propOnClose !== undefined ? propOnClose : (contextCloseDrawer ?? (() => {}));

  const [shouldRender, setShouldRender] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      const timer = requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setIsVisible(true);
        });
      });
      return () => cancelAnimationFrame(timer);
    } else {
      setIsVisible(false);
      const timer = setTimeout(() => {
        setShouldRender(false);
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const token = auth?.token ?? auth?.access_token ?? null;

  // Loyalty points redemption
  const {
    isLoyaltyEnabled,
    availablePoints,
    monetaryValue,
    claims,
    referralEnabled,
    checkoutCalculation,
    isCalculating: isCalculatingLoyalty,
    isApplying: isApplyingLoyalty,
    isRemoving: isRemovingLoyalty,
    isApplyingReferral,
    applyPoints,
    removePoints,
    applyReferral,
  } = useLoyalty({ autoFetch: Boolean(token) });
  const [isLoyaltyOpen, setIsLoyaltyOpen] = useState(false);
  const pointsToRedeem = Number(
    checkoutCalculation?.points_to_redeem ?? checkoutCalculation?.max_redeemable_points ?? 0,
  );
  const loyaltyDiscountAmount = Number(checkoutCalculation?.discount_amount_inr ?? 0);
  const currentlyAppliedPoints = Number(checkoutCalculation?.currently_applied_points ?? 0);
  const currentlyAppliedDiscount = Number(checkoutCalculation?.currently_applied_discount_inr ?? 0);
  const isEligibleToRedeem = Boolean(checkoutCalculation?.eligible) && pointsToRedeem > 0;
  const freeShippingThreshold = propThreshold ?? config?.freeShippingThreshold;
  const hasFreeShippingConfig = typeof freeShippingThreshold === "number" && freeShippingThreshold > 0;

  useEffect(() => {
    setMounted(true);
  }, []);

  // Lock body scroll when drawer is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  // Handle ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen && !isCheckoutOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isCheckoutOpen, onClose]);

  const items = cartItems || [];
  const totalItemsCount = items.reduce(
    (sum: number, it: any) => sum + (it.quantity || 1),
    0,
  );

  // Totals calculation
  const rawItemTotal = parseFloat(
    cart?.display_item_total?.replace(/[^0-9.]/g, "") ||
      String((cart?.item_total ?? 0) > 10000 ? (cart?.item_total ?? 0) / 100 : (cart?.item_total ?? 0)),
  ) || 0;

  const rawTotal = parseFloat(
    cart?.display_total?.replace(/[^0-9.]/g, "") ||
      String((cart?.total ?? 0) > 10000 ? (cart?.total ?? 0) / 100 : (cart?.total ?? 0)),
  ) || 0;

  const rawPromoTotal = parseFloat(
    cart?.display_promo_total?.replace(/[^0-9.]/g, "") ||
      String((cart?.promo_total ?? 0) > 10000 ? (cart?.promo_total ?? 0) / 100 : (cart?.promo_total ?? 0)),
  ) || 0;

  const rawShipTotal = parseFloat(
    String(cart?.display_ship_total ?? "").replace(/[^0-9.]/g, "") ||
      String((cart?.ship_total ?? 0) > 10000 ? (cart?.ship_total ?? 0) / 100 : (cart?.ship_total ?? 0)),
  ) || 0;

  const rawTaxTotal = parseFloat(
    String(cart?.display_tax_total ?? "").replace(/[^0-9.]/g, "") ||
      String((cart?.tax_total ?? 0) > 10000 ? (cart?.tax_total ?? 0) / 100 : (cart?.tax_total ?? 0)),
  ) || 0;

  const rawAdjustmentTotal = parseFloat(
    String(cart?.display_adjustment_total ?? "").replace(/[^0-9.]/g, "") ||
      String(cart?.adjustment_total != null ? Number(cart.adjustment_total) / 100 : 0),
  ) || 0;

  // Free shipping tracker
  const freeShippingUnlocked = hasFreeShippingConfig && rawItemTotal >= (freeShippingThreshold || 0);
  const amountNeededForFreeShipping = hasFreeShippingConfig
    ? Math.max(0, (freeShippingThreshold || 0) - rawItemTotal)
    : 0;
  const shippingProgressPct = hasFreeShippingConfig
    ? Math.min(100, Math.round((rawItemTotal / (freeShippingThreshold || 1)) * 100))
    : 0;

  // Applied coupons from cart
  const appliedDiscounts = ((cart as any)?.cart_discounts || []).filter(
    (c: any) => c.code || c.id || c.name || c.display_action_value || c.discount_id,
  );
  const activeDiscount = appliedDiscounts[0] || null;
  const canStackMore = canStackMoreDiscounts(appliedDiscounts);

  // Fetch available discounts from API
  useEffect(() => {
    if (!actions?.getAvailableDiscounts || !cart?.id) return;
    let isMounted = true;
    setDiscountsLoading(true);
    actions
      .getAvailableDiscounts({
        token,
        cart_id: cart.id,
        region_id: config?.regionId,
        apiBaseUrl: config?.apiBaseUrl,
        orgId: config?.storeId,
      })
      .then((res: any) => {
        if (isMounted) {
          const list = Array.isArray(res) ? res : res?.data || res?.discounts || [];
          setAvailableDiscounts(Array.isArray(list) ? list : []);
        }
      })
      .catch((err: any) => {
        console.warn("[CartDrawer] Failed to fetch available discounts:", err);
      })
      .finally(() => {
        if (isMounted) setDiscountsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [actions, cart?.id, token, config?.regionId, config?.apiBaseUrl, config?.storeId]);

  const { filteredDiscounts, filteredClaims } = filterDiscountsAndClaims(
    couponCode,
    availableDiscounts,
    isLoyaltyEnabled ? claims : [],
    appliedDiscounts,
  );

  // Coupon / Reward / Referral apply by code
  const applyCouponByCode = async (codeToApply: string) => {
    const rawCode = codeToApply.trim();
    if (!rawCode) {
      const msg = "Please enter a code";
      setCouponError(msg);
      toast?.error?.(msg);
      return;
    }

    setCouponError(null);
    const target = resolveEnteredCodeTarget(
      rawCode,
      availableDiscounts,
      isLoyaltyEnabled ? claims : [],
      isLoyaltyEnabled,
    );

    if (target.type === "referral") {
      try {
        setCouponApplying(true);
        const res = await applyReferral(target.code);
        if (res?.success) {
          setCouponCode("");
          setCouponError(null);
        } else {
          setCouponError(res?.serverError || res?.message || "Failed to apply referral code");
        }
      } finally {
        setCouponApplying(false);
      }
      return;
    }

    if (!cart?.id || !actions?.applyDiscount) {
      const msg = "Unable to apply discount";
      setCouponError(msg);
      toast?.error?.(msg);
      return;
    }

    try {
      setCouponApplying(true);
      const res = await actions.applyDiscount({
        token,
        cart_id: cart.id,
        code: target.code,
        source: "web",
        region_id: config?.regionId,
        apiBaseUrl: config?.apiBaseUrl,
        orgId: config?.storeId,
      });

      if (res?.serverError || res?.error) {
        const msg = res.serverError || res.error || res?.data?.error || "Invalid coupon code";
        setCouponError(msg);
        toast?.error?.(msg);
        return;
      }

      toast?.success?.(
        target.type === "claim"
          ? `Reward "${target.code}" applied! 🎉`
          : `Coupon "${target.code}" applied! 🎉`,
      );
      setCouponCode("");
      setCouponError(null);
      const updatedCart = res?.cart ?? res;
      setCart(updatedCart);
    } catch (err: any) {
      const msg = err?.data?.error || err?.message || "Failed to apply coupon";
      setCouponError(msg);
      toast?.error?.(msg);
    } finally {
      setCouponApplying(false);
    }
  };

  // Coupon apply by id (one-click from available coupons)
  const applyCouponById = async (discountId: string | number) => {
    if (!discountId || !cart?.id || !actions?.applyDiscount) return;

    try {
      setCouponApplying(true);
      const res = await actions.applyDiscount({
        token,
        cart_id: cart.id,
        discount_id: discountId,
        source: "web",
        region_id: config?.regionId,
        apiBaseUrl: config?.apiBaseUrl,
        orgId: config?.storeId,
      });

      if (res?.serverError || res?.error) {
        toast?.error?.(res.serverError || res.error || "Failed to apply coupon");
        return;
      }

      toast?.success?.("Coupon applied successfully! 🎉");
      const updatedCart = res?.cart ?? res;
      setCart(updatedCart);
    } catch (err: any) {
      toast?.error?.(err?.message || "Failed to apply coupon");
    } finally {
      setCouponApplying(false);
    }
  };

  // Coupon form submit handler
  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    await applyCouponByCode(couponCode);
  };

  const handleRemoveCoupon = async (discountId?: string | number) => {
    if (!cart?.id) return;
    const removeFn = actions?.removeDiscountById || actions?.removeDiscount;
    if (!removeFn) return;

    try {
      setCouponApplying(true);
      const res = await removeFn({
        token,
        cart_id: cart.id,
        discount_id: discountId || activeDiscount?.id || activeDiscount?.discount_id,
        region_id: config?.regionId,
        apiBaseUrl: config?.apiBaseUrl,
        orgId: config?.storeId,
      });
      toast?.info?.("Coupon removed");
      const updatedCart = res?.cart ?? res;
      setCart(updatedCart);
    } catch (err: any) {
      toast?.error?.(err?.message || "Failed to remove coupon");
    } finally {
      setCouponApplying(false);
    }
  };

  if (!shouldRender || !mounted) return null;

  const drawerContent = (
    <div className="fixed inset-0 z-[999998] flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
        style={{
          opacity: isVisible ? 1 : 0,
          transition: "opacity 350ms cubic-bezier(0.16, 1, 0.3, 1)",
          pointerEvents: isVisible ? "auto" : "none",
        }}
        onClick={() => {
          if (!isCheckoutOpen) onClose();
        }}
      />

      {/* Drawer Container (Right Slide-over on Desktop & Mobile) */}
      <div
        className="relative w-full max-w-[460px] h-[100dvh] bg-white shadow-2xl flex flex-col z-10"
        style={{
          transform: isVisible ? "translateX(0)" : "translateX(100%)",
          transition: "transform 350ms cubic-bezier(0.16, 1, 0.3, 1)",
          willChange: "transform",
        }}
      >
        {/* ── Top Header ── */}
        <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-2">
            <h2 className="font-[var(--font-bold,sans-serif)] text-[18px] text-gray-900 tracking-tight">
              Your Bag
            </h2>
            <span
              className="text-white text-xs font-bold px-2 py-0.5 rounded-full"
              style={{ backgroundColor: primaryColor }}
            >
              {totalItemsCount}
            </span>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-700 transition-colors cursor-pointer text-base"
            aria-label="Close cart drawer"
          >
            ✕
          </button>
        </div>

        {/* ── Free Shipping Progress Bar (Bombay Shaving Co Style) ── */}
        {items.length > 0 && hasFreeShippingConfig && (
          <div className="px-4 py-3 bg-gray-50/80 border-b border-gray-100 shrink-0">
            <div className="flex items-center justify-between text-xs mb-1.5 font-[var(--font-medium)]">
              {freeShippingUnlocked && rawShipTotal === 0 ? (
                <span className="text-emerald-700 font-bold flex items-center gap-1">
                  <span>🎉</span> You unlocked <strong>FREE Delivery!</strong>
                </span>
              ) : (
                <span className="text-gray-700 flex items-center gap-1">
                  <span>🚚</span> Add{" "}
                  <strong className="text-gray-900 font-bold">
                    {formatCurrency(amountNeededForFreeShipping)}
                  </strong>{" "}
                  more for <strong>FREE Delivery</strong>
                </span>
              )}
              <span className="text-gray-500 font-semibold text-[11px]">
                {shippingProgressPct}%
              </span>
            </div>

            {/* Bar */}
            <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500 ease-out"
                style={{
                  width: `${shippingProgressPct}%`,
                  backgroundColor: freeShippingUnlocked && rawShipTotal === 0 ? "#10b981" : primaryColor,
                }}
              />
            </div>
          </div>
        )}

        {/* ── Main Scrollable Body ── */}
        <div className="flex-1 overflow-y-auto px-4 py-3 divide-y divide-gray-100">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-4">
              <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center text-3xl shadow-inner border border-gray-100">
                🛍️
              </div>
              <div className="space-y-1">
                <h3 className="font-[var(--font-bold)] text-lg text-gray-800">
                  Your cart is empty
                </h3>
                <p className="text-xs text-gray-500 max-w-[260px] mx-auto">
                  Looks like you haven't added anything yet. Discover our latest collections and find something you love!
                </p>
              </div>
              <button
                onClick={onClose}
                className="px-6 py-2.5 text-white text-xs font-[var(--font-bold)] rounded-full transition-opacity hover:opacity-90 cursor-pointer shadow-md"
                style={{ backgroundColor: primaryColor }}
              >
                Start Shopping →
              </button>
            </div>
          ) : (
            <div className="space-y-4 py-2">
              {items.map((item: any) => {
                const product = item?.line_itemable || item;
                const name = product?.name || item?.name || "Product";
                const price = item?.price ?? product?.price ?? 0;
                const quantity = item?.quantity ?? 1;
                const imageUrl =
                  product?.product_images?.[0]?.product_image_url ??
                  product?.image_url ??
                  item?.image ??
                  null;

                const isDeleting = deletingLineItemId === item?.id;
                const isItemBusy = isAddToCartLoading || isDeleting;

                const displayItemPrice = (price ?? 0) > 10000 ? price / 100 : price;

                return (
                  <div
                    key={item?.id || item?.line_itemable_id}
                    className="flex gap-3 py-3 items-start group"
                  >
                    {/* Image */}
                    <div className="w-18 h-18 rounded-lg bg-gray-50 border border-gray-100 overflow-hidden shrink-0 flex items-center justify-center">
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-xl opacity-40">🛍️</span>
                      )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-1">
                        <h4
                          className="font-[var(--font-bold)] text-xs text-gray-900 line-clamp-2 leading-snug"
                          title={name}
                        >
                          {name}
                        </h4>
                        <button
                          onClick={() => handleDeleteLineItem(item)}
                          disabled={isItemBusy}
                          className="text-gray-400 hover:text-red-500 p-1 rounded-md transition-colors cursor-pointer shrink-0"
                          title="Remove item"
                          aria-label="Remove"
                        >
                          {isDeleting ? (
                            <span className="inline-block w-3.5 h-3.5 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <svg
                              className="w-4 h-4"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="1.8"
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                              />
                            </svg>
                          )}
                        </button>
                      </div>

                      {/* Customization or Variant Pills */}
                      {item?.line_items_customizations?.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {item.line_items_customizations.map((c: any, idx: number) => (
                            <span
                              key={idx}
                              className="text-[10px] bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded"
                            >
                              {c.label || c.name || "Custom"}: {c.value}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Price & Quantity Stepper */}
                      <div className="flex items-center justify-between mt-2 pt-1">
                        <div className="flex items-center border border-gray-200 rounded-lg bg-gray-50/50 overflow-hidden">
                          <button
                            type="button"
                            onClick={() => handleDecreaseQty(product)}
                            disabled={isItemBusy}
                            className="w-7 h-7 flex items-center justify-center text-gray-600 hover:bg-gray-100 active:scale-95 transition-all text-xs font-bold disabled:opacity-40 cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            −
                          </button>
                          <span className="w-8 text-center text-xs font-[var(--font-bold)] text-gray-800">
                            {isItemBusy ? "..." : quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAddToCart(product)}
                            disabled={isItemBusy}
                            className="w-7 h-7 flex items-center justify-center text-gray-600 hover:bg-gray-100 active:scale-95 transition-all text-xs font-bold disabled:opacity-40 cursor-pointer"
                            aria-label="Increase quantity"
                          >
                            +
                          </button>
                        </div>

                        <div className="text-right">
                          <span className="font-[var(--font-bold)] text-xs text-gray-900">
                            {formatCurrency(displayItemPrice * quantity)}
                          </span>
                          {quantity > 1 && (
                            <p className="text-[10px] text-gray-400">
                              {formatCurrency(displayItemPrice)} each
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ── Coupons & Offers (Bombay Shaving Co Style) ── */}
          {items.length > 0 && (
            <div className="my-3 p-3 bg-gray-50/90 border border-gray-200/90 rounded-xl shadow-xs">
              <div className="flex items-center justify-between mb-2">
                <span className="flex items-center gap-1.5 font-[var(--font-bold)] text-xs text-gray-800">
                  <span>🏷️</span>
                  <span>Offers & Coupons</span>
                </span>
                {activeDiscount && (
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                    Applied
                  </span>
                )}
              </div>

              {/* Active Applied Coupons */}
              {appliedDiscounts.length > 0 && (
                <div className="space-y-1.5 mb-2.5">
                  {appliedDiscounts.map((discount: any, idx: number) => (
                    <div
                      key={discount.id || discount.discount_id || discount.code || idx}
                      className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between text-xs text-emerald-800"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span>✅</span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-bold tracking-wide text-xs truncate">
                              {discount.code || discount.display_action_value || "Coupon Applied"}
                            </p>
                            {discount.stackable && (
                              <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded">
                                Stackable
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-emerald-600 font-medium">
                            {discount.display_action_value ||
                              (rawPromoTotal > 0
                                ? `You save ${formatCurrency(rawPromoTotal)}`
                                : "Discount applied to order")}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveCoupon(discount.id || discount.discount_id)}
                        disabled={couponApplying}
                        className="text-red-500 font-bold hover:text-red-700 text-xs px-2 py-1 rounded hover:bg-red-50 cursor-pointer transition-colors shrink-0"
                      >
                        {couponApplying ? "..." : "Remove"}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {canStackMore && (
                <>
                  {/* Coupon Input Form - Visible when empty or all applied discounts are stackable */}
                  <form onSubmit={handleApplyCoupon} className="flex gap-2">
                    <input
                      type="text"
                      placeholder={
                        appliedDiscounts.length > 0
                          ? "ADD ANOTHER STACKABLE CODE"
                          : "ENTER COUPON, REWARD OR REFERRAL CODE"
                      }
                      value={couponCode}
                      onChange={(e) => {
                        setCouponCode(e.target.value.toUpperCase());
                        if (couponError) setCouponError(null);
                      }}
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-xs uppercase font-semibold tracking-wider text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400 bg-white"
                    />
                    <button
                      type="submit"
                      disabled={couponApplying || isApplyingReferral || !couponCode.trim()}
                      className="px-4 py-2 text-white text-xs font-bold rounded-lg transition-opacity disabled:opacity-50 cursor-pointer shrink-0 tracking-wider shadow-xs"
                      style={{ backgroundColor: primaryColor }}
                    >
                      {couponApplying || isApplyingReferral ? "..." : "APPLY"}
                    </button>
                  </form>

                  {couponError && (
                    <p className="mt-1.5 text-xs font-medium text-red-600">{couponError}</p>
                  )}

                  {/* Available Coupons & Claimed Rewards List (Filtered & One-Tap Apply) */}
                  {(filteredDiscounts.length > 0 || (isLoyaltyEnabled && filteredClaims.length > 0)) && (
                    <div className="mt-2.5 pt-2 border-t border-gray-200/60 space-y-2">
                      {filteredDiscounts.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-[var(--font-medium)] text-gray-500">
                            Available coupons:
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {filteredDiscounts.map((coupon: any) => {
                              const code = coupon.code;
                              const label = coupon.display_action_value || coupon.name || "Special Offer";
                              return (
                                <button
                                  key={coupon.code || coupon.id}
                                  type="button"
                                  onClick={() => {
                                    if (code) {
                                      setCouponCode(code);
                                      applyCouponByCode(code);
                                    } else if (coupon.id) {
                                      applyCouponById(coupon.id);
                                    }
                                  }}
                                  disabled={couponApplying}
                                  className="px-2.5 py-1 rounded-md text-[11px] font-bold border border-dashed transition-all hover:scale-102 active:scale-98 cursor-pointer flex items-center gap-1.5 bg-white shadow-2xs"
                                  style={{
                                    color: primaryColor,
                                    borderColor: primaryColor,
                                  }}
                                >
                                  <span>🏷️ {code ? `${code}` : label}</span>
                                  <span className="text-[10px] text-emerald-600 font-bold uppercase">
                                    • Apply
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {isLoyaltyEnabled && filteredClaims.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-[var(--font-medium)] text-[#E65100]">
                            Your claimed rewards:
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {filteredClaims.map((claim: any) => {
                              const code = getClaimCode(claim);
                              const label = claim.reward_name || claim.name || "Reward";
                              return (
                                <button
                                  key={claim.id}
                                  type="button"
                                  onClick={() => {
                                    setCouponCode(code);
                                    applyCouponByCode(code);
                                  }}
                                  disabled={couponApplying}
                                  className="px-2.5 py-1 rounded-md text-[11px] font-bold border border-dashed border-[#E65100] text-[#E65100] bg-orange-50/60 transition-all hover:scale-102 active:scale-98 cursor-pointer flex items-center gap-1.5 shadow-2xs"
                                >
                                  <span>🎁 {code}</span>
                                  <span className="text-[10px] text-gray-600 font-medium truncate max-w-[110px]">
                                    ({label})
                                  </span>
                                  <span className="text-[10px] text-emerald-600 font-bold uppercase">
                                    • Apply
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ── Loyalty Points Redemption (SBS Rewards) ── */}
          {isLoyaltyEnabled && items.length > 0 && token && availablePoints > 0 && (
            <div className="my-2.5 p-3 bg-gradient-to-br from-amber-50/70 via-orange-50/40 to-white border border-amber-200/80 rounded-xl shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="text-amber-500 text-sm">⭐</span>
                  <span className="font-[var(--font-bold)] text-xs text-gray-900">
                    Redeem SBS Points
                  </span>
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 border border-amber-200">
                    {availablePoints.toLocaleString()} pts
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsLoyaltyOpen((o) => !o)}
                  className="text-[11px] font-semibold text-[#E65100] hover:underline cursor-pointer flex items-center gap-1"
                >
                  <span>{isLoyaltyOpen ? "Close" : "Redeem"}</span>
                  <span className="text-xs">{isLoyaltyOpen ? "▴" : "▾"}</span>
                </button>
              </div>

              {isLoyaltyOpen ? (
                <div className="mt-2.5 pt-2 border-t border-amber-200/60 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] text-gray-600">
                    <span>
                      Balance: <strong className="text-gray-900">{availablePoints.toLocaleString()} pts</strong> ({formatCurrency(monetaryValue)})
                    </span>
                    {currentlyAppliedPoints > 0 ? (
                      <span className="text-emerald-700 font-semibold">
                        Applied: {currentlyAppliedPoints.toLocaleString()} pts (-{formatCurrency(currentlyAppliedDiscount)})
                      </span>
                    ) : isEligibleToRedeem ? (
                      <span className="text-emerald-700 font-semibold">
                        Max allowed: {pointsToRedeem.toLocaleString()} pts (-{formatCurrency(loyaltyDiscountAmount)})
                      </span>
                    ) : null}
                  </div>

                  {isCalculatingLoyalty && !checkoutCalculation ? (
                    <p className="text-[11px] text-gray-500">Calculating max redeemable points...</p>
                  ) : currentlyAppliedPoints > 0 ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-emerald-700">
                        {currentlyAppliedPoints.toLocaleString()} pts applied to this cart
                      </span>
                      {cart?.id && (
                        <button
                          type="button"
                          onClick={async () => {
                            await removePoints({ cart_id: String(cart.id) });
                          }}
                          disabled={isRemovingLoyalty}
                          className="px-3 py-1.5 bg-red-50 border border-red-200 rounded-lg text-[11px] font-bold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer shrink-0"
                          title="Remove applied loyalty points from cart"
                        >
                          {isRemovingLoyalty ? "Removing..." : "Remove"}
                        </button>
                      )}
                    </div>
                  ) : isEligibleToRedeem ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-gray-700">
                        Redeem up to <strong>{pointsToRedeem.toLocaleString()} pts</strong> (Save {formatCurrency(loyaltyDiscountAmount)})
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!cart?.id) {
                            toast?.error?.("Cart not found");
                            return;
                          }
                          await applyPoints({
                            cart_id: String(cart.id),
                          });
                        }}
                        disabled={isApplyingLoyalty || isCalculatingLoyalty}
                        className="px-3.5 py-1.5 text-white text-xs font-bold rounded-lg transition-opacity disabled:opacity-50 cursor-pointer shrink-0 shadow-xs bg-[#E65100] hover:bg-[#cf4800]"
                      >
                        {isApplyingLoyalty ? "Applying..." : `Apply ${pointsToRedeem.toLocaleString()} Pts`}
                      </button>
                    </div>
                  ) : (
                    <p className="text-[11px] text-amber-800">
                      {checkoutCalculation?.reason ||
                        checkoutCalculation?.message ||
                        (checkoutCalculation?.allow_with_other_offers === false &&
                        (appliedDiscounts.length > 0 || rawPromoTotal > 0)
                          ? "Points cannot be combined with applied coupons or rewards."
                          : checkoutCalculation?.min_order_amount_required &&
                              rawItemTotal < Number(checkoutCalculation.min_order_amount_required)
                            ? `Minimum order of ${formatCurrency(checkoutCalculation.min_order_amount_required)} required to redeem points.`
                            : "Points redemption is not available for this cart.")}
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-1 text-[11px] text-gray-500">
                  {currentlyAppliedPoints > 0
                    ? `${currentlyAppliedPoints.toLocaleString()} points applied (-${formatCurrency(currentlyAppliedDiscount)}).`
                    : isEligibleToRedeem
                      ? `Up to ${pointsToRedeem.toLocaleString()} points (${formatCurrency(loyaltyDiscountAmount)} off) can be applied.`
                      : `You have ${availablePoints.toLocaleString()} points worth ${formatCurrency(monetaryValue)}.`}
                </p>
              )}
            </div>
          )}

          {/* Prompt if not signed in */}
          {isLoyaltyEnabled && items.length > 0 && !token && (
            <div className="my-2 p-2.5 bg-orange-50/50 border border-orange-200/50 rounded-xl flex items-center justify-between text-xs text-gray-600">
              <span className="flex items-center gap-1.5">
                <span>⭐</span>
                <span>Have SBS reward points?</span>
              </span>
              <a
                href="/account/rewards"
                className="text-[11px] font-bold text-[#E65100] hover:underline"
              >
                Sign in to redeem
              </a>
            </div>
          )}

          {/* ── Bill Summary Details ── */}
          {items.length > 0 && (
            <div className="py-3 text-xs space-y-2">
              <div className="flex justify-between text-gray-600">
                <span>Item Subtotal</span>
                <span>{cart?.display_item_total ? formatCurrency(cart.display_item_total) : formatCurrency(rawItemTotal)}</span>
              </div>

              {(rawPromoTotal > 0 || appliedDiscounts.length > 0) && (
                <div className="space-y-1">
                  <div className="flex justify-between text-emerald-600 font-medium">
                    <span>
                      {appliedDiscounts.length === 1
                        ? `Discount (${appliedDiscounts[0].code || appliedDiscounts[0].display_action_value || "Coupon"})`
                        : "Discount"}
                    </span>
                    <span>− {formatCurrency(rawPromoTotal || (rawAdjustmentTotal > 0 ? rawAdjustmentTotal : 0))}</span>
                  </div>
                  {appliedDiscounts.length > 1 && (
                    <div className="pl-2 space-y-0.5 border-l-2 border-emerald-200">
                      {appliedDiscounts.map((c: any) => {
                        const amt = c.display_discount_amount ?? (c.discount_amount != null ? c.discount_amount / 100 : null);
                        return (
                          <div key={c.code || c.id} className="flex justify-between text-[11px] text-emerald-600/80">
                            <span>• {c.code || c.display_action_value || "Coupon"}</span>
                            {amt != null && <span>− {formatCurrency(amt)}</span>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}


              {rawAdjustmentTotal > rawPromoTotal && (
                <div className="flex justify-between text-emerald-600 font-medium">
                  <span>{rawPromoTotal > 0 ? "Points / Adjustment" : "Adjustment"}</span>
                  <span>− {formatCurrency(rawPromoTotal > 0 ? rawAdjustmentTotal - rawPromoTotal : rawAdjustmentTotal)}</span>
                </div>
              )}

              <div className="flex justify-between text-gray-600">
                <span>Tax</span>
                <span>
                  {cart?.display_tax_total
                    ? formatCurrency(cart.display_tax_total)
                    : rawTaxTotal > 0
                      ? formatCurrency(rawTaxTotal)
                      : "—"}
                </span>
              </div>

              <div className="flex justify-between text-gray-600">
                <span>Delivery Fee</span>
                <span>
                  {cart?.display_ship_total != null || cart?.ship_total != null ? (
                    rawShipTotal === 0 ? (
                      <span className="text-emerald-600 font-bold uppercase">
                        FREE
                      </span>
                    ) : (
                      formatCurrency(cart?.display_ship_total ?? rawShipTotal)
                    )
                  ) : hasFreeShippingConfig && freeShippingUnlocked ? (
                    <span className="text-emerald-600 font-bold uppercase">
                      FREE
                    </span>
                  ) : (
                    <span className="text-gray-500">Calculated at checkout</span>
                  )}
                </span>
              </div>

              <div className="border-t border-gray-100 pt-2 flex justify-between font-[var(--font-bold)] text-sm text-gray-900">
                <span>Grand Total</span>
                <span style={{ color: primaryColor }}>
                  {cart?.display_total ? formatCurrency(cart.display_total) : formatCurrency(rawTotal)}
                </span>
              </div>

              {/* Savings callout banner - use max of adjustment total and promo total */}
              {(() => {
                const totalSavings = Math.max(rawAdjustmentTotal, rawPromoTotal);
                if (totalSavings > 0) {
                  return (
                    <p className="text-[12px] font-[var(--font-bold)] text-emerald-600 text-right mt-1">
                      You save {formatCurrency(totalSavings)} on this order 🎉
                    </p>
                  );
                }
                return null;
              })()}
            </div>
          )}
        </div>

        {/* ── Sticky Bottom Checkout CTA ── */}
        {items.length > 0 && (
          <div className="p-4 border-t border-gray-100 bg-white sticky bottom-0 z-10 shadow-[0_-4px_10px_rgba(0,0,0,0.04)] space-y-2">
            <button
              onClick={() => setIsCheckoutOpen(true)}
              className="w-full py-3.5 px-5 text-white rounded-xl font-[var(--font-bold)] text-sm flex items-center justify-between shadow-lg shadow-gray-200 transition-all active:scale-[0.99] cursor-pointer"
              style={{ backgroundColor: primaryColor }}
            >
              <div className="flex flex-col text-left">
                <span className="text-[10px] font-normal uppercase tracking-wider opacity-85">
                  Total to Pay
                </span>
                <span className="text-base font-extrabold leading-none">
                  {cart?.display_total ? formatCurrency(cart.display_total) : formatCurrency(rawTotal)}
                </span>
              </div>

              <span className="flex items-center gap-1.5 font-bold tracking-wide">
                <span>PROCEED TO CHECKOUT</span>
                <span>→</span>
              </span>
            </button>

            {/* Trust Markers */}
            <div className="flex items-center justify-center gap-3 text-[11px] text-gray-400 pt-1">
              <span>🔒 100% Safe Payments</span>
              <span>•</span>
              <span>⚡ Direct Gateway</span>
              <span>•</span>
              <span>📦 Easy Returns</span>
            </div>
          </div>
        )}
      </div>

      {/* ── Seamless Fast Checkout Popup/Drawer ── */}
      <FastCheckoutDrawer
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        onPaymentSuccess={() => {
          setIsCheckoutOpen(false);
          onClose();
        }}
      />
    </div>
  );

  return createPortal(drawerContent, document.body);
};

export default CartDrawer;
