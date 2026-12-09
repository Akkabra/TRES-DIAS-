import React from 'react';
import { motion, MotionConfig } from 'motion/react';
import { ArrowRight, CalendarHeart, Clock3, Gamepad2, Mail, StickyNote } from 'lucide-react';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface AuthPageProps {
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  authError: string | null;
  pendingCode?: string | null;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const AuthPage: React.FC<AuthPageProps> = ({
  onSignIn,
  signingIn,
  authError,
  pendingCode,
}) => {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh bg-[#F7F4EF] text-[#29252E] flex flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-[#F7F4EF]/90 backdrop-blur-md border-b border-[#29252E]/8 pt-[env(safe-area-inset-top)]">
          <div className="max-w-5xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/pwa-192x192.png"
                alt="一日三秋"
                className="w-10 h-10 sm:w-11 sm:h-11 object-contain shrink-0"
              />
              <span className="font-editorial text-xl sm:text-2xl font-semibold tracking-wide text-[#29252E]">
                一日三秋
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <PWAInstallButton />
              <motion.button
                type="button"
                disabled={signingIn}
                whileTap={{ scale: 0.96 }}
                onClick={() => void onSignIn()}
                className="px-4 py-2 rounded-full bg-[#F8E8A8] text-[#29252E] text-xs sm:text-sm font-semibold hover:brightness-95 transition min-h-[40px] whitespace-nowrap shrink-0"
              >
                {signingIn ? 'Entrando…' : 'Entrar'}
              </motion.button>
            </div>
          </div>
        </header>

        <main className="flex-1">
          {/* Hero Section */}
          <section className="max-w-5xl mx-auto px-4 sm:px-8 pt-8 sm:pt-14 pb-10 sm:pb-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.48, ease: EASE_OUT_EXPO }}
                className="lg:col-span-7 text-center lg:text-left"
              >
                <p className="text-[11px] uppercase tracking-[0.22em] text-[#29252E]/55">
                  Espacio privado · Dos personas
                </p>

                <h1 className="mt-3 font-editorial text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold text-[#29252E] leading-[1.08] tracking-tight">
                  Un día sin ti dura{' '}
                  <span className="italic font-normal text-[#29252E]/85">tres otoños.</span>
                </h1>

                <p className="mt-4 text-sm sm:text-base text-[#29252E]/70 leading-relaxed max-w-xl mx-auto lg:mx-0">
                  Un rincón íntimo para contar el tiempo desde que empezó nuestra historia,
                  planear cada salida con una carta digital, pegar notas en la pared y jugar juntos
                  mientras llega el próximo encuentro.
                </p>

                {pendingCode && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
                    className="mt-5 rounded-2xl bg-[#F8E8A8]/55 border border-[#29252E]/12 px-4 py-3 text-xs sm:text-sm text-[#29252E] max-w-lg mx-auto lg:mx-0"
                  >
                    Tienes el código{' '}
                    <span className="font-mono font-semibold tracking-wider">{pendingCode}</span>{' '}
                    listo. Inicia sesión con Google para vincularlo.
                  </motion.div>
                )}

                {authError && (
                  <p className="mt-5 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-2xl px-4 py-3 max-w-lg mx-auto lg:mx-0">
                    {authError}
                  </p>
                )}

                <div className="mt-7 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3">
                  <motion.button
                    type="button"
                    disabled={signingIn}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => void onSignIn()}
                    className="w-full sm:w-auto px-7 py-3.5 rounded-full bg-[#F8E8A8] text-[#29252E] text-sm font-semibold hover:brightness-95 transition shadow-xs min-h-[48px] inline-flex items-center justify-center gap-2.5 whitespace-nowrap"
                  >
                    <span>{signingIn ? 'Abriendo sesión…' : 'Continuar con Google'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </motion.button>

                  <motion.a
                    href="#como-funciona"
                    whileTap={{ scale: 0.97 }}
                    className="w-full sm:w-auto px-6 py-3.5 rounded-full border border-[#29252E]/15 bg-white/65 hover:bg-white text-[#29252E]/80 text-sm font-medium transition min-h-[48px] inline-flex items-center justify-center whitespace-nowrap"
                  >
                    Qué incluye el espacio
                  </motion.a>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-1 text-xs text-[#29252E]/50">
                  <span>Acceso privado con Google</span>
                  <span aria-hidden="true">·</span>
                  <span>Sincronizado en tiempo real</span>
                  <span aria-hidden="true">·</span>
                  <span>Instalable en Android e iPhone</span>
                </div>
              </motion.div>

              {/* Right Visual Card Showcase */}
              <motion.div
                initial={{ opacity: 0, y: 18, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.55, delay: 0.1, ease: EASE_OUT_EXPO }}
                className="lg:col-span-5"
              >
                <div className="relative rounded-3xl bg-[#FBF9F5] border border-[#29252E]/10 p-6 sm:p-8 shadow-[0_18px_48px_-24px_rgba(41,37,46,0.2)] overflow-hidden">
                  <div className="h-1.5 w-full flex absolute top-0 left-0 right-0">
                    <div className="flex-1 bg-[#F8E8A8]" />
                    <div className="flex-1 bg-[#B9D9F5]" />
                    <div className="flex-1 bg-[#D5C2F0]" />
                  </div>

                  <div className="flex flex-col items-center text-center pt-2">
                    <motion.img
                      src="/assets/aistudio/Girasol_feliz_con_gafas_azules__1__e266380e.png"
                      alt="Girasol feliz con gafas azules"
                      animate={{ y: [0, -5, 0] }}
                      transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
                      className="w-40 h-40 sm:w-48 sm:h-48 object-contain"
                    />

                    <div className="mt-3 w-full rounded-2xl bg-[#F7F4EF] border border-[#29252E]/8 p-4 text-left space-y-3">
                      <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.16em] text-[#29252E]/50">
                        <span>Nuestro contador</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock3 className="w-3 h-3" /> En vivo
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-center">
                        {[
                          { value: '108', label: 'Días' },
                          { value: '14', label: 'Horas' },
                          { value: '36', label: 'Minutos' },
                        ].map((unit, idx) => (
                          <motion.div
                            key={unit.label}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              duration: 0.35,
                              delay: 0.22 + idx * 0.06,
                              ease: EASE_OUT_EXPO,
                            }}
                            className="rounded-xl bg-white/80 border border-[#29252E]/6 py-2"
                          >
                            <p className="font-editorial text-xl font-semibold tabular-nums text-[#29252E]">
                              {unit.value}
                            </p>
                            <p className="text-[10px] uppercase tracking-wider text-[#29252E]/50">
                              {unit.label}
                            </p>
                          </motion.div>
                        ))}
                      </div>

                      <div className="pt-1 flex items-center justify-between gap-3 text-xs text-[#29252E]/70">
                        <span className="truncate font-hand text-base text-[#29252E]">
                          “Nos vemos este sábado”
                        </span>
                        <span className="text-[11px] text-[#29252E]/45 shrink-0">
                          Carta lista
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </section>

          {/* Feature Overview */}
          <section
            id="como-funciona"
            className="max-w-5xl mx-auto px-4 sm:px-8 pb-12 sm:pb-16"
          >
            <div className="border-t border-[#29252E]/10 pt-8 sm:pt-10">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.42, ease: EASE_OUT_EXPO }}
                className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6"
              >
                <div>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-[#29252E]/50">
                    Pensado para dos
                  </p>
                  <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#29252E] mt-1">
                    Cada etapa de nuestras salidas en un mismo lugar
                  </h2>
                </div>
                <p className="text-xs text-[#29252E]/55">
                  Desde el primer código hasta recordar cada cita.
                </p>
              </motion.div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    icon: <CalendarHeart className="w-5 h-5" />,
                    bg: 'bg-[#F8E8A8]/70',
                    title: 'Contador y citas',
                    body: 'Un reloj compartido que nunca se detiene, y un ciclo completo para invitar, confirmar, vivir la cita, guardar recuerdos y planear la siguiente.',
                  },
                  {
                    icon: <Mail className="w-5 h-5" />,
                    bg: 'bg-[#B9D9F5]/65',
                    title: 'Carta digital privada',
                    body: 'Prepara fecha, lugar, punto de encuentro y un mensaje personal. Al enviar la carta, llega al instante al teléfono de tu invitada.',
                  },
                  {
                    icon: (
                      <div className="flex items-center gap-0.5">
                        <StickyNote className="w-4 h-4" />
                        <Gamepad2 className="w-4 h-4" />
                      </div>
                    ),
                    bg: 'bg-[#D5C2F0]/60',
                    title: 'Pared y 5 minijuegos',
                    body: 'Deja notas rápidas de colores en la pared compartida y suma puntos en cinco minijuegos del girasol elegidos al azar.',
                  },
                ].map((card, idx) => (
                  <motion.div
                    key={card.title}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{
                      duration: 0.42,
                      delay: idx * 0.08,
                      ease: EASE_OUT_EXPO,
                    }}
                    className="rounded-3xl bg-white/75 border border-[#29252E]/10 p-5 sm:p-6 space-y-3"
                  >
                    <div
                      className={`w-10 h-10 rounded-2xl ${card.bg} flex items-center justify-center text-[#29252E]`}
                    >
                      {card.icon}
                    </div>
                    <h3 className="font-editorial text-xl font-semibold text-[#29252E]">
                      {card.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#29252E]/68 leading-relaxed">
                      {card.body}
                    </p>
                  </motion.div>
                ))}
              </div>
            </div>
          </section>
        </main>

        <footer className="border-t border-[#29252E]/8 py-5 px-4 text-center text-xs text-[#29252E]/45 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          # 一日三秋 · Tres Otoños
        </footer>
      </div>
    </MotionConfig>
  );
};
