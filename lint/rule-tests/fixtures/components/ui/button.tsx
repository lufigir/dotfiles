import { useEffect } from "react";
import { cva, type VariantProps } from "class-variance-authority";

// CLEAN: las primitivas del CLI están exentas de `house/no-comments`.
const buttonVariants = cva(
  "inline-flex items-center rounded-lg bg-primary text-primary-foreground",
  {
    variants: {
      size: {
        default: "h-9 px-4",
        sm: "h-8 px-3",
        lg: "h-10 px-6",
      },
    },
    defaultVariants: { size: "default" },
  },
);

export function Button({
  className,
  size,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants>) {
  useEffect(() => {}, []); // CLEAN: las primitivas del CLI están exentas de `house/no-effect-outside-hooks`.
  return <button type="button" className={buttonVariants({ size, className })} {...props} />;
}
