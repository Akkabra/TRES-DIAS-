import React from 'react';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface AuthPageProps {
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  authError: string | null;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onSignIn, signingIn, authError }) => {
  return (
    <div className="min-h-dvh bg-[#F7F4EF] text-[#29252E] flex flex-col justify-between p-5 sm:p-10 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <div className="flex justify-end">
        <PWAInstallButton />
      </div>

      <main className="max-w-md w-full mx-auto text-center my-auto py-6">
        <img
          src="/assets/aistudio/Girasol_dorado_con_lema_morado_60648fc9.png"
          alt="# 一日三秋"
          className="w-36 h-36 sm:w-48 sm:h-48 mx-auto object-contain mb-4"
        />

        <p className="font-editorial text-2xl sm:text-3xl italic text-[#29252E]/85 leading-snug">
          Un día sin ti dura tres otoños.
        </p>

        <p className="mt-3 text-sm text-[#29252E]/60 leading-relaxed max-w-xs mx-auto">
          Solo entre nosotros.
        </p>

        {authError && (
          <p className="mt-5 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-2xl px-4 py-3">
            {authError}
          </p>
        )}

        <div className="mt-8">
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void onSignIn()}
            className="w-full max-w-xs mx-auto py-3.5 px-6 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition shadow-xs min-h-[48px] inline-flex items-center justify-center gap-3"
          >
            <span>{signingIn ? 'Abriendo sesión…' : 'Continuar con Google'}</span>
          </button>
        </div>
      </main>

      <footer className="text-center text-xs text-[#29252E]/40">
        # 一日三秋
      </footer>
    </div>
  );
};
