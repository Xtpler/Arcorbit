import { cva } from 'class-variance-authority'

export const buttonVariants = cva(
  [
    'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-button font-semibold',
    'transition-colors duration-200',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
    'disabled:pointer-events-none disabled:opacity-50',
  ],
  {
    variants: {
      variant: {
        primary:
          'bg-gate-violet text-white visited:text-white hover:bg-gate-violet-deep hover:text-white active:bg-gate-violet-deep active:text-white disabled:text-white [&_svg]:text-white',
        secondary:
          'border border-line bg-card text-foreground hover:border-line-strong hover:bg-card-strong',
        ghost: 'text-foreground hover:bg-card-strong',
        link: 'rounded-none p-0 text-foreground underline-offset-4 hover:underline',
      },
      size: {
        sm: 'h-9 px-4 text-sm',
        md: 'h-11 px-6 text-sm',
        lg: 'h-12 px-7 text-base',
        icon: 'size-10',
        'icon-sm': 'size-9',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
)
