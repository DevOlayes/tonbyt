import React from "react";
import {
  ArrowLeft,
  Bell,
  Check,
  ChevronRight,
  CircleHelp,
  Clock3,
  Crown,
  Gift,
  Fingerprint,
  Home,
  LifeBuoy,
  ClipboardCheck,
  LoaderCircle,
  Share2,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserRound,
  Users,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";

export type TonbytIconName =
  | "back" | "bell" | "check" | "chevron-right" | "help" | "clock"
  | "founders" | "vault" | "home" | "support" | "tasks" | "loading"
  | "share" | "security" | "sparkles" | "leaderboard" | "profile"
  | "referrals" | "wallet" | "core" | "identity";

const ICONS: Record<TonbytIconName, LucideIcon> = {
  back: ArrowLeft,
  bell: Bell,
  check: Check,
  "chevron-right": ChevronRight,
  help: CircleHelp,
  clock: Clock3,
  founders: Crown,
  vault: Gift,
  home: Home,
  support: LifeBuoy,
  tasks: ClipboardCheck,
  loading: LoaderCircle,
  share: Share2,
  security: ShieldCheck,
  sparkles: Sparkles,
  leaderboard: Trophy,
  profile: UserRound,
  referrals: Users,
  wallet: Wallet,
  core: Zap,
  identity: Fingerprint,
};

type Props = {
  name: TonbytIconName;
  size?: number;
  className?: string;
  strokeWidth?: number;
  title?: string;
};

/**
 * Shared TONBYT interface icon.
 * Keep this outline family consistent; feature/reward illustrations remain
 * separate, branded artwork and must not be replaced with utility icons.
 */
export function TonbytIcon({
  name,
  size = 20,
  className,
  strokeWidth = 1.9,
  title,
}: Props) {
  const Icon = ICONS[name];
  return (
    <Icon
      size={size}
      strokeWidth={strokeWidth}
      className={["tonbyt-icon", className].filter(Boolean).join(" ")}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      role={title ? "img" : undefined}
    />
  );
}
