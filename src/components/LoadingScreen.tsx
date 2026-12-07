import React from 'react';

interface LoadingScreenProps {
  label?: string;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ label = 'Sincronizando…' }) => {
  return (
    <div className="min-h-dvh bg-[#F7F4EF] text-[#29252E] flex flex-col items-center justify-center p-6">
      <div className="flex flex-col items-center gap-5">
        <img
          src="/assets/aistudio/Girasol_dorado_sobre_fondo_negro_437ba984.png"
          alt="Girasol 一日三秋"
          className="w-16 h-16 object-contain animate-pulse"
        />
        <p className="font-editorial text-xl tracking-wide text-[#29252E]/80">{label}</p>
      </div>
    </div>
  );
};
