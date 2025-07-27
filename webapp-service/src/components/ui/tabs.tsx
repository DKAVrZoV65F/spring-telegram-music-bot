import React from 'react';

type TabsProps = {
  children: React.ReactNode;
  theme: 'light' | 'dark';
};

type TabProps = {
  children: React.ReactNode;
  isActive: boolean;
  onClick: () => void;
  theme: 'light' | 'dark';
};

export const Tabs: React.FC<TabsProps> = ({ children, theme }) => (
  <div className={`flex flex-wrap gap-2 p-1 rounded-xl ${
    theme === 'dark' ? 'bg-gray-800/50' : 'bg-gray-200/50'}`}
  >
    {children}
  </div>
);

export const Tab: React.FC<TabProps> = ({ 
  children, 
  isActive, 
  onClick, 
  theme 
}) => {
  const baseClasses = "px-4 py-2 rounded-full text-sm font-medium transition";
  const activeClasses = theme === 'dark'
    ? 'bg-white text-black'
    : 'bg-black text-white';

  const inactiveClasses = theme === 'dark'
    ? 'text-white/50 hover:bg-white/10'
    : 'text-black/50 hover:bg-black/10';

  return (
    <button
      onClick={onClick}
      className={`${baseClasses} ${isActive ? activeClasses : inactiveClasses}`}
    >
      {children}
    </button>
  );
};