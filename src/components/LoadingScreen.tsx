import React from 'react';

interface LoadingScreenProps {
  label?: string;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ label = 'Sincronizando…' }) => {
  return (
    <div className="min-h-dvh bg-[#F7F4EF] text-[#29252E] flex flex-col items-center justify-center p-6">
      <div className="flex flex-col items-center gap-5">
        <img
          src="/assets/aistudio/Girasol_feliz_con_gafas_azules__1__e266380e.png"
          alt="Girasol 一日三秋"
          className="w-20 h-20 object-contain animate-pulse"
        />
        <p className="font-editorial text-xl tracking-wide text-[#29252E]/80">{label}</p>
      </div>
    </div>
  );
};
