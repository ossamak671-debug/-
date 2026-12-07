import React from 'react';
import { Check } from 'lucide-react';

export const VerifiedBadge: React.FC<{
  size?: 'xs' | 'sm' | 'md';
  showLabel?: boolean;
}> = ({ size = 'sm', showLabel = false }) => {
  const dim =
    size === 'xs'
      ? 'w-3.5 h-3.5'
      : size === 'sm'
        ? 'w-4 h-4'
        : 'w-5 h-5';
  const iconDim =
    size === 'xs'
      ? 'w-2 h-2'
      : size === 'sm'
        ? 'w-2.5 h-2.5'
        : 'w-3 h-3';

  return (
    <span
      title="حساب موثّق — مشرف منصة مِقياس"
      aria-label="حساب موثّق"
      className="inline-flex items-center gap-1 shrink-0"
    >
      <span
        className={`${dim} rounded-full bg-[#16A34A] text-white inline-flex items-center justify-center ring-2 ring-[#16A34A]/20`}
      >
        <Check className={`${iconDim} stroke-[3]`} />
      </span>
      {showLabel && (
        <span className="text-[11px] font-semibold text-[#15803D]">حساب موثّق</span>
      )}
    </span>
  );
};
