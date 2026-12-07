import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="w-full bg-[#B9D9F5]/40 border-b border-[#29252E]/10 px-4 py-2 text-xs text-[#29252E]/85 flex items-center justify-center gap-2"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Sin conexión — el contador continúa avanzando y se sincronizará al volver.</span>
    </div>
  );
};
