import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

export function BackToTopButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const shouldShow = window.scrollY > 560;
        setVisible((prev) => (prev === shouldShow ? prev : shouldShow));
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className="fixed right-4 bottom-20 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-[#141416]/20 bg-[#FDFCFA] text-[#141416] shadow-md active:scale-95 hover:bg-white sm:bottom-6"
      aria-label="Kembali ke atas"
    >
      <ArrowUp className="h-4 w-4" />
    </button>
  );
}
