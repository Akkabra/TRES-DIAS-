import React from 'react';
import { motion, MotionConfig } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import {
  ButterflyNavIcon,
  DateLeafIcon,
  PaperNoteIcon,
  SealedLetterIcon,
  SunDialIcon,
} from '../components/BotanicalIcons';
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
                  Para ti · Sin seguir insistiendo
                </p>

                <h1 className="mt-3 font-editorial text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold text-[#29252E] leading-[1.08] tracking-tight">
                  Un día sin ti dura{' '}
                  <span className="italic font-normal text-[#29252E]/85">tres otoños.</span>
                </h1>

                <p className="mt-4 text-sm sm:text-base text-[#29252E]/72 leading-relaxed max-w-xl mx-auto lg:mx-0">
                  Este reloj cuenta cada segundo desde que terminamos nuestra relación de seis años.
                  Desde entonces te he pedido muchas veces salir a hablar las cosas y sentí que solo
                  perdía el tiempo; por eso hice este lugar, para dejar de buscarte todos los días y
                  poner en tus manos ese botón para cuando quieras decirme{' '}
                  <span className="font-medium text-[#29252E]">«Sí, tengamos una cita»</span>.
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
                    listo. Entra con Google para abrir lo que te dejé aquí.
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
                    <span>{signingIn ? 'Abriendo sesión…' : 'Entrar con Google'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </motion.button>

                  <motion.a
                    href="#como-funciona"
                    whileTap={{ scale: 0.97 }}
                    className="w-full sm:w-auto px-6 py-3.5 rounded-full border border-[#29252E]/15 bg-white/65 hover:bg-white text-[#29252E]/80 text-sm font-medium transition min-h-[48px] inline-flex items-center justify-center whitespace-nowrap"
                  >
                    Por qué hice esto
                  </motion.a>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-1 text-xs text-[#29252E]/50">
                  <span>Solo tú y yo</span>
                  <span aria-hidden="true">·</span>
                  <span>A tu ritmo</span>
                  <span aria-hidden="true">·</span>
                  <span>Cuando tú decidas</span>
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
                      alt="Girasol con gafas azules"
                      animate={{ y: [0, -5, 0] }}
                      transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
                      className="w-40 h-40 sm:w-48 sm:h-48 object-contain"
                    />

                    <div className="mt-3 w-full rounded-2xl bg-[#F7F4EF] border border-[#29252E]/8 p-4 text-left space-y-3">
                      <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.16em] text-[#29252E]/50">
                        <span>Desde que terminamos</span>
                        <span className="inline-flex items-center gap-1">
                          <SunDialIcon className="w-3.5 h-3.5" /> Corriendo
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-center">
                        {[
                          { value: '120', label: 'Días' },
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
                          “Sí, tengamos una cita”
                        </span>
                        <span className="text-[11px] text-[#29252E]/45 shrink-0">
                          A tu ritmo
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
                    Lo que dejé aquí para ti
                  </p>
                  <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#29252E] mt-1">
                    Ya no quiero insistirte todos los días
                  </h2>
                </div>
                <p className="text-xs text-[#29252E]/55">
                  Ahora la decisión es tuya.
                </p>
              </motion.div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    icon: <DateLeafIcon className="w-5 h-5" />,
                    bg: 'bg-[#F8E8A8]/70',
                    title: 'Nuestro reloj y tu decisión',
                    body: 'El contador sigue corriendo desde el momento en que terminamos nuestra relación de seis años. Ya no te voy a pedir todos los días que nos veamos; cuando tú quieras hablar, solo toca «Sí, tengamos una cita».',
                  },
                  {
                    icon: <SealedLetterIcon className="w-5 h-5" />,
                    bg: 'bg-[#B9D9F5]/65',
                    title: 'Nuestra cita para hablar',
                    body: 'Si algún día decides darme ese sí, aquí mismo te dejaré los detalles de dónde y a qué hora vernos para sentarnos a platicar frente a frente y con calma.',
                  },
                  {
                    icon: (
                      <div className="flex items-center gap-1">
                        <PaperNoteIcon className="w-4 h-4" />
                        <ButterflyNavIcon className="w-4 h-4" />
                      </div>
                    ),
                    bg: 'bg-[#D5C2F0]/60',
                    title: 'Notas y un respiro',
                    body: 'También dejé una pared para dejarnos mensajes cortos si alguna vez hace falta decir algo breve, y unos minijuegos tranquilos para distraernos un momento.',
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

          {/* Closing Editorial Reflection */}
          <section
            aria-label="Reflexión de cierre"
            className="max-w-2xl mx-auto px-4 sm:px-8 pb-12 sm:pb-16 text-center"
          >
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.48, ease: EASE_OUT_EXPO }}
              className="pt-2"
            >
              <div className="w-12 h-px bg-[#29252E]/18 mx-auto mb-6" />
              <p className="font-editorial text-lg sm:text-[1.35rem] text-[#29252E]/80 leading-relaxed">
                El tiempo sigue pasando y cada día en silencio parece estirarse como si guardara
                estaciones enteras. Dejo de buscarte a diario para que este reloj corra en paz hasta
                cuando decidas hablar, sabiendo en cada hora que pasa lo cierto de esta frase:{' '}
                <span className="italic font-semibold text-[#29252E]">
                  Un día sin ti dura tres otoños
                </span>
              </p>
            </motion.div>
          </section>
        </main>

        <footer className="border-t border-[#29252E]/8 py-5 px-4 text-center text-xs text-[#29252E]/45 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          # 一日三秋 · Tres Otoños
        </footer>
      </div>
    </MotionConfig>
  );
};
