import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { X, AlertCircle, CheckCircle, AlertTriangle, Info } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "./button"

const bannerVariants = cva(
  "flex items-start gap-3 rounded-control border p-lg",
  {
    variants: {
      variant: {
        info: "border-primary/20 bg-primary/5 text-foreground",
        success: "border-success/20 bg-success-bg text-foreground",
        warning: "border-warning/20 bg-warning-bg text-foreground",
        danger: "border-danger/20 bg-danger-bg text-foreground"
      },
    },
    defaultVariants: {
      variant: "info",
    },
  }
)

type BannerVariant = 'info' | 'warning' | 'danger' | 'success';

const iconMap: Record<BannerVariant, React.ComponentType<any>> = {
  info: Info,
  success: CheckCircle,
  warning: AlertTriangle,
  danger: AlertCircle
}

const colorMap: Record<BannerVariant, string> = {
  info: "text-primary",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger"
}

export interface BannerProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof bannerVariants> {
  dismissible?: boolean
  onDismiss?: () => void
  title?: string
}

const Banner = React.forwardRef<HTMLDivElement, BannerProps>(
  ({ className, variant = "info", dismissible, onDismiss, title, children, ...props }, ref) => {
    const safeVariant = (variant ?? "info") as BannerVariant;
    const Icon = iconMap[safeVariant]
    
    return (
      <div
        ref={ref}
        className={cn(bannerVariants({ variant, className }))}
        role="alert"
        {...props}
      >
        <Icon className={cn("h-5 w-5 flex-shrink-0 mt-0.5", colorMap[safeVariant])} />
        <div className="flex-1 min-w-0">
          {title && (
            <div className="font-medium text-sm mb-1">{title}</div>
          )}
          <div className="text-sm">{children}</div>
        </div>
        {dismissible && (
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 flex-shrink-0"
          onClick={onDismiss}
          aria-label="Luk banner"
        >
          <X className="h-4 w-4" />
        </Button>
        )}
      </div>
    )
  }
)
Banner.displayName = "Banner"

export { Banner, bannerVariants }


