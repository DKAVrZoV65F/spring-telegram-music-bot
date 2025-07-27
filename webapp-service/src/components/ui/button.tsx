import React from "react";

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'glass' | 'solid';
  theme?: 'light' | 'dark';
};

export const Button: React.FC<ButtonProps> = ({ 
  children, 
  variant = 'glass', 
  theme = 'light', 
  className = '', 
  ...props 
}) => {
  const base = "px-6 py-3 rounded-full items-center text-base font-medium transition-all duration-300 backdrop-blur-md";

  const styles =
    variant === 'glass'
      ? theme === 'dark'
        ? 'bg-white/5 text-white border border-white/10 hover:bg-white/10'
        : 'bg-white/80 text-gray-800 border border-gray-300 hover:bg-white'
      : 'bg-blue-600 text-white hover:bg-blue-700';

  return (
    <button {...props} className={`${base} ${styles} ${className}`}>
      {children}
    </button>
  );
};