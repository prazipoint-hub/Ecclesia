import type { ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'danger' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
  isLoading?: boolean;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'border border-primary-700 bg-primary-700 text-white shadow-sm hover:border-primary-800 hover:bg-primary-800 hover:-translate-y-px disabled:border-gray-300 disabled:bg-gray-300 disabled:transform-none',
  secondary:
    'border border-gray-300 bg-white text-primary-700 shadow-sm hover:border-primary-300 hover:bg-primary-50 hover:-translate-y-px disabled:bg-gray-100 disabled:transform-none',
  tertiary: 'border border-transparent bg-transparent text-primary-700 hover:bg-primary-50',
  danger: 'border border-red-600 bg-red-600 text-white hover:border-red-700 hover:bg-red-700 disabled:border-gray-300 disabled:bg-gray-300',
  ghost: 'border border-transparent bg-transparent text-gray-600 hover:bg-gray-100 hover:text-gray-900 disabled:text-gray-400',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-3 py-1.5 text-xs',
  md: 'h-[42px] px-4 py-2 text-sm',
  lg: 'min-h-11 px-5 py-2.5 text-sm',
};

export const Button = ({
  variant = 'primary',
  size = 'md',
  children,
  isLoading = false,
  disabled = false,
  ...props
}: ButtonProps) => (
  <button
    className={`inline-flex items-center justify-center gap-2 rounded-[10px] font-semibold transition-all duration-200 ease-product focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed ${
      variantStyles[variant]
    } ${sizeStyles[size]}`}
    disabled={disabled || isLoading}
    aria-busy={isLoading || undefined}
    {...props}
  >
    {isLoading && (
      <span
        aria-hidden="true"
        className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
      />
    )}
    {children}
  </button>
);
