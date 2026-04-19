import React from 'react';

interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  color?: 'white' | 'black';
  className?: string;
}

export default function Spinner({
  size = 'md',
  color = 'white',
  className = '',
}: SpinnerProps) {
  const sizeClasses = {
    sm: 'h-4 w-4 border-2',
    md: 'h-8 w-8 border-2',
    lg: 'h-12 w-12 border-3',
  };
  
  const colorClasses = {
    white: 'border-white border-t-transparent',
    black: 'border-black border-t-transparent',
  };
  
  const spinnerClasses = [
    'animate-spin rounded-full',
    sizeClasses[size],
    colorClasses[color],
    className,
  ].join(' ');
  
  return (
    <div className={spinnerClasses} role="status">
      <span className="sr-only">Loading...</span>
    </div>
  );
} 