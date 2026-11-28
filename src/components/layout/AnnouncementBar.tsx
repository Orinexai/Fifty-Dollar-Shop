import { useState } from 'react';
import { X } from 'lucide-react';

export function AnnouncementBar() {
  const [visible, setVisible] = useState(true);

  if (!visible) return null;

  return (
    <div className="bg-[#0C0C0D] text-zinc-300 h-8 px-4 sm:px-8 border-b border-white/10 print:hidden">
      <div className="mx-auto max-w-[1440px] h-full flex items-center justify-between gap-4 text-[11px] tracking-[0.14em] uppercase">
        <span className="truncate font-medium text-[#FAF8F5]">
          Complimentary Delivery on Every Order
        </span>

        <div className="hidden md:flex items-center gap-4 shrink-0 text-zinc-400">
          <span>30-Day Atelier Returns</span>
          <span aria-hidden="true" className="text-[#C8A876]">·</span>
          <span>Encrypted Checkout</span>
          <span aria-hidden="true" className="text-[#C8A876]">·</span>
          <span>Concierge Support</span>
        </div>

        <button
          type="button"
          onClick={() => setVisible(false)}
          aria-label="Dismiss announcement"
          className="md:hidden h-6 w-6 flex items-center justify-center text-zinc-400 hover:text-white shrink-0 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
