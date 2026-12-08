"use client";

import React, { useState } from "react";

export interface ReferralCodeBoxProps {
  onApply: (
    code: string,
  ) => Promise<{ success?: boolean; serverError?: string; message?: string }>;
  isApplying?: boolean;
}

export const ReferralCodeBox: React.FC<ReferralCodeBoxProps> = ({
  onApply,
  isApplying = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) return;
    setError(null);
    setSuccessMsg(null);
    const res = await onApply(trimmed);
    if (res?.success) {
      setCode("");
      setSuccessMsg(res.message || "Referral code applied!");
    } else {
      setError(res?.serverError || res?.message || "Failed to apply referral code");
    }
  };

  return (
    <div className="mt-2 pt-2 border-t border-gray-200/70">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex items-center justify-between text-[11px] font-semibold text-gray-700 hover:text-[#E65100] cursor-pointer py-0.5"
      >
        <span>🎁 Have a friend&apos;s referral code?</span>
        <span>{isOpen ? "▴" : "▾"}</span>
      </button>

      {isOpen && (
        <form onSubmit={handleSubmit} className="mt-2 space-y-1.5">
          <div className="flex gap-2">
            <input
              type="text"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                if (error) setError(null);
                if (successMsg) setSuccessMsg(null);
              }}
              placeholder="ENTER REFERRAL CODE (E.G. REF-XXXXXX)"
              className="flex-1 px-3 py-1.5 border border-gray-300 rounded-lg text-xs uppercase font-semibold tracking-wider text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#E65100] bg-white"
            />
            <button
              type="submit"
              disabled={isApplying || !code.trim()}
              className="px-3.5 py-1.5 rounded-lg bg-[#E65100] text-white text-xs font-bold hover:bg-[#cf4800] disabled:opacity-50 cursor-pointer shrink-0"
            >
              {isApplying ? "..." : "APPLY"}
            </button>
          </div>
          {error && (
            <p className="text-xs font-medium text-red-600">{error}</p>
          )}
          {successMsg && (
            <p className="text-xs font-medium text-emerald-700">{successMsg}</p>
          )}
        </form>
      )}
    </div>
  );
};

export default ReferralCodeBox;
