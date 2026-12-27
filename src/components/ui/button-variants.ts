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
          'border border-primary bg-primary text-primary-foreground visited:text-primary-foreground hover:bg-primary hover:text-primary-foreground focus-visible:bg-primary active:bg-primary active:text-primary-foreground disabled:bg-primary disabled:text-primary-foreground [&_svg]:text-primary-foreground',
        secondary:
          'border border-line-strong bg-card text-foreground hover:border-primary hover:bg-card-strong',
        ghost: 'border border-transparent text-foreground hover:border-line hover:bg-card-strong',
        link: 'rounded-none border-0 p-0 text-foreground underline-offset-4 hover:text-accent hover:underline',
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
