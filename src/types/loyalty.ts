// @defx/storefront-core
// src/types/loyalty.ts

export interface LoyaltyCustomer {
  id: string;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  email: string | null;
  date_of_birth: string | null;
  available_points: number;
  monetary_value_inr: number;
  points_name: string;
  total_earned: number;
  total_redeemed: number;
  total_expired: number;
  total_reversed: number;
  referral_code: string;
  referral_link: string;
  tier?: string;
  pending_points?: number;
  [key: string]: any;
}

export interface LoyaltyProfileResponse {
  success: boolean;
  customer?: LoyaltyCustomer;
  serverError?: string;
  message?: string;
  [key: string]: any;
}

export interface LoyaltyRewardItem {
  id: string | number;
  sku?: string | null;
  sku_code?: string | null;
  name?: string;
  title?: string;
  subtitle?: string | null;
  description?: string | null;
  image_url?: string | null;
  banner_image_url?: string | null;
  card_color?: string | null;
  badge_text?: string | null;
  points_cost?: number;
  points_required?: number;
  reward_type?: string;
  reward_value_display?: string | null;
  discount_value?: number;
  discount_amount?: number;
  discount_type?: "percentage" | "fixed" | string;
  max_discount_amount?: number | null;
  min_cart_value?: number | null;
  product_scope?: string | null;
  free_product_id?: string | null;
  free_variant_id?: string | null;
  max_product_price?: number | null;
  free_product_option?: any;
  redemption_validity_days?: number | null;
  validity?: string | null;
  stackable?: boolean;
  terms_and_conditions?: string | null;
  redemption_instructions?: string | null;
  usage_limit_per_customer?: number | null;
  claims_used?: number;
  points_needed?: number;
  ineligibility_reason?: string | null;
  can_claim?: boolean;
  is_claimed?: boolean;
  code?: string;
  expires_at?: string;
  [key: string]: any;
}

export interface LoyaltyRewardsResponse {
  success: boolean;
  available_points: number;
  rewards: LoyaltyRewardItem[];
  serverError?: string;
  message?: string;
  [key: string]: any;
}

export interface LoyaltyCheckoutCalculation {
  eligible: boolean;
  manual_points_allowed?: boolean;
  available_points: number;
  remaining_points_after_apply?: number;
  min_floor_points?: number;
  max_order_points_cap?: number;
  max_redeemable_points?: number;
  calculated_tier_points?: number;
  max_cart_coverage_percent?: number;
  redemption_limit_type?: string;
  max_discount_amount_per_order?: number;
  min_order_amount_required?: number;
  max_allowable_discount_inr?: number;
  allow_with_other_offers?: boolean;
  allow_on_gift_cards?: boolean;
  allow_partial_redemption?: boolean;
  points_ratio?: number;
  discount_amount_per_ratio?: number;
  currency_per_point?: number;
  currently_applied_points?: number;
  currently_applied_discount_inr?: number;
  points_to_redeem: number;
  discount_amount_inr: number;
  discount_amount_paisa?: number;
  [key: string]: any;
}

export interface CalculateLoyaltyCheckoutPayload {
  cart_id: string | number;
}

export interface CalculateLoyaltyCheckoutResponse {
  success?: boolean;
  calculation?: LoyaltyCheckoutCalculation | null;
  serverError?: string;
  message?: string;
  [key: string]: any;
}

export interface ApplyLoyaltyPointsPayload {
  cart_id: string | number;
  points_to_use?: number;
  region_id?: string | null;
}

export interface ApplyLoyaltyPointsResponse {
  success?: boolean;
  cart_id?: string | number;
  points_to_use?: number;
  points_applied?: number;
  discount_applied_inr?: number;
  discount_applied_paisa?: number;
  remaining_points?: number;
  cart_total_inr?: number;
  cart_total_paisa?: number;
  cart_adjustment_inr?: number;
  cart_adjustment_paisa?: number;
  discount_amount?: number;
  cart?: any;
  serverError?: string;
  message?: string;
  [key: string]: any;
}

export interface RemoveLoyaltyPointsPayload {
  cart_id: string | number;
  region_id?: string | null;
}

export interface RemoveLoyaltyPointsResponse {
  success?: boolean;
  cart_id?: string | number;
  cart?: any;
  serverError?: string;
  message?: string;
  [key: string]: any;
}

export interface ClaimLoyaltyRewardPayload {
  reward_id: string | number;
}

export interface ClaimLoyaltyRewardResponse {
  success?: boolean;
  claim?: LoyaltyClaimItem;
  voucher_code?: string;
  coupon_code?: string;
  code?: string;
  serverError?: string;
  message?: string;
  [key: string]: any;
}

export interface LoyaltyClaimItem {
  id: string | number;
  reward_id?: string | number;
  reward_name?: string;
  name?: string;
  voucher_code?: string;
  coupon_code?: string;
  code?: string;
  discount_code?: string;
  status?: string;
  points_spent?: number;
  points_cost?: number;
  reward_value_display?: string | null;
  expires_at?: string | null;
  claimed_at?: string | null;
  created_at?: string | null;
  [key: string]: any;
}

export interface LoyaltyClaimsResponse {
  success: boolean;
  count: number;
  claims: LoyaltyClaimItem[];
  serverError?: string;
  message?: string;
  [key: string]: any;
}

export interface ApplyLoyaltyReferralPayload {
  referral_code: string;
}

export interface ApplyLoyaltyReferralResponse {
  success?: boolean;
  referral_code?: string;
  serverError?: string;
  message?: string;
  [key: string]: any;
}

export interface LoyaltyActivityItem {
  id: string | number;
  activity_name: string;
  reference_title?: string;
  date: string;
  points_delta: number;
  status: "Available" | "Redeemed" | "Expired" | "Pending" | string;
  expiry_date?: string;
  order_id?: string | number;
  type?: "earned" | "redeemed" | "expired" | "bonus" | "signup";
}

export interface LoyaltyExpiringBatch {
  id: string | number;
  batch_number: string;
  points: number;
  expiry_date: string;
  days_left: number;
  status: "expiring_soon" | "active" | "expired";
}

export interface LoyaltyTransactionMetadata {
  details?: any;
  rule_name?: string;
  event_type?: string;
  action_type?: string;
  [key: string]: any;
}

export interface LoyaltyTransaction {
  id: string;
  title?: string | null;
  description?: string | null;
  transaction_type: "earned" | "redeemed" | "expired" | string;
  points: number;
  status: "completed" | "pending" | "failed" | string;
  source_type: string;
  source_id?: string;
  order_reference?: string | null;
  created_at: string;
  metadata?: LoyaltyTransactionMetadata | null;
  [key: string]: any;
}

export interface LoyaltyTransactionsResponse {
  success: boolean;
  total_count: number;
  page: number;
  per_page: number;
  transactions: LoyaltyTransaction[];
  serverError?: string;
  message?: string;
  [key: string]: any;
}

export interface GetLoyaltyTransactionsParams {
  page?: number;
  per_page?: number;
  token?: string | null;
  config?: any;
  apiBaseUrl?: string;
  orgId?: string;
  headers?: Record<string, string>;
  [key: string]: any;
}

export interface LoyaltyEarnMethod {
  id: string;
  title: string;
  badge: string;
  badgeColor?: string;
  description: string;
  footerLeft: string;
  footerRight: string;
  actionType?: "shop" | "first_order" | "referral" | "birthday" | "review" | "tier";
  actionLabel?: string;
  claimed?: boolean;
  active?: boolean;
  progress?: {
    current: number;
    target: number;
    percentage: number;
  };
}


