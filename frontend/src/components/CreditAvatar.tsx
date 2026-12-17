import type { PhotoCredit } from "@/lib/types";

/** Round photographer avatar, falling back to their initial. */
export default function CreditAvatar({ credit, size }: { credit: PhotoCredit; size: string }) {
  return credit.portrait ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={credit.portrait} alt="" referrerPolicy="no-referrer" className={`${size} shrink-0 rounded-full object-cover`} />
  ) : (
    <span className={`${size} flex shrink-0 items-center justify-center rounded-full bg-ivory/20 font-display text-ivory`}>
      {credit.name.charAt(0).toUpperCase()}
    </span>
  );
}
