import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "control-button control-focus inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 border border-transparent text-sm font-medium whitespace-nowrap transition-colors select-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-brand-deep active:bg-ink",
        outline:
          "border-input bg-card text-ink hover:border-brand hover:bg-brand-soft hover:text-brand-deep aria-expanded:border-brand aria-expanded:bg-brand-soft",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-brand-soft hover:text-brand-deep",
        ghost:
          "text-ink-2 hover:bg-paper-2 hover:text-ink aria-expanded:bg-brand-soft aria-expanded:text-brand-deep aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand-deep",
        destructive:
          "border-destructive/40 bg-destructive-soft text-destructive-ink hover:border-destructive hover:bg-destructive hover:text-white",
        link: "text-brand-deep underline-offset-4 hover:underline",
        choice: "border-input bg-card text-ink-2 hover:bg-brand-soft hover:text-brand-deep aria-pressed:border-brand aria-pressed:bg-brand-soft aria-pressed:text-brand-deep",
      },
      size: {
        default: "h-10 px-3",
        xs: "h-7 gap-1 px-2 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 px-2.5",
        lg: "h-11 px-4",
        icon: "size-10",
        "icon-xs": "size-7 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8",
        "icon-lg": "size-11",
      },
    },
    compoundVariants: [
      // 带边框的图标按钮必须是正方形；圆角在 index.css 里和「直角」规则一起管。
      {
        variant: ["outline", "choice", "destructive"],
        size: ["icon", "icon-xs", "icon-sm", "icon-lg"],
        className: "aspect-square",
      },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
