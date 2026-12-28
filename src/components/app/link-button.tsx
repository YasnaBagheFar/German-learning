import type { VariantProps } from "class-variance-authority"
import { Link, type LinkProps } from "react-router"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils.ts"

/** A link that looks like a button. It stays a link for screen readers. */
export const LinkButton = ({
  variant,
  size,
  className,
  ...props
}: Omit<LinkProps, "className"> & { className?: string } & VariantProps<
    typeof buttonVariants
  >) => (
  <Link
    className={cn(buttonVariants({ variant, size }), className)}
    {...props}
  />
)
