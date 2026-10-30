import { cn } from "@/utils";

export const APP_NAME = "Nebula";

interface BrandProps {
  /** "full" is the emblem and the name; "icon" is the emblem alone (collapsed sidebar). */
  variant?: "full" | "icon";
  /** Emblem size in px. */
  size?: number;
  /** On a surface that is always dark (the sign-in side panel), whatever the theme. */
  onDark?: boolean;
  className?: string;
}

/**
 * The Nebula emblem and name. There are two emblem files: logo_light.png for light surfaces and
 * logo_dark.png (it has its own dark background, hence the rounded corners) for dark ones.
 */
export default function Brand({ variant = "full", size = 40, onDark = false, className }: BrandProps) {
  const emblem = "shrink-0 rounded-xl object-contain";
  return (
    <span className={cn("inline-flex items-center gap-3", className)}>
      {onDark ? (
        <img src="/logo_dark.png" alt={variant === "icon" ? APP_NAME : ""} width={size} height={size} className={emblem} />
      ) : (
        <>
          <img src="/logo_light.png" alt={variant === "icon" ? APP_NAME : ""} width={size} height={size} className={cn(emblem, "dark:hidden")} />
          <img src="/logo_dark.png" alt={variant === "icon" ? APP_NAME : ""} width={size} height={size} className={cn(emblem, "hidden dark:block")} />
        </>
      )}
      {variant === "full" && (
        <span className={cn("text-xl font-semibold tracking-tight", onDark ? "text-white" : "text-gray-900 dark:text-white")}>{APP_NAME}</span>
      )}
    </span>
  );
}
