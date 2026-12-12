import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-5 left-4 z-50 flex items-center gap-2 rounded-xl bg-[#232a31] border border-[#f5b50a]/40 px-3.5 py-2 text-xs font-medium text-[#e9edf0] shadow-lg"
    >
      <WifiOff className="w-4 h-4 text-[#f5b50a]" />
      <span>Offline mode — showing cached items</span>
    </div>
  );
};
