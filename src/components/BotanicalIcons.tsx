import React from 'react';

export interface BotanicalIconProps {
  className?: string;
  strokeWidth?: number;
}

/**
 * Delicada mariposa lineal para la pestaña de Juegos / Distracciones
 * (reemplaza el ícono genérico de control o estrellas IA).
 */
export const ButterflyNavIcon: React.FC<BotanicalIconProps> = ({
  className = 'w-5 h-5',
  strokeWidth = 1.65,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M12 7v11" />
    <path d="M10.5 5.2C9.6 3.9 8.2 3.4 7 3.8" />
    <path d="M13.5 5.2c.9-1.3 2.3-1.8 3.5-1.4" />
    <path d="M12 9.5C9.4 5.4 3.8 5.2 3.8 10c0 2.5 2.4 3.8 5.4 3.6" />
    <path d="M12 9.5c2.6-4.1 8.2-4.3 8.2.5 0 2.5-2.4 3.8-5.4 3.6" />
    <path d="M12 13.5c-2.8-.2-5.8 1.1-5.2 3.8.5 2.3 3.7 2.5 5.2-.3" />
    <path d="M12 13.5c2.8-.2 5.8 1.1 5.2 3.8-.5 2.3-3.7 2.5-5.2-.3" />
  </svg>
);

/**
 * Reloj solar minimalista con pétalos cardinales para Inicio / Contador.
 */
export const SunDialIcon: React.FC<BotanicalIconProps> = ({
  className = 'w-5 h-5',
  strokeWidth = 1.65,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <circle cx="12" cy="12" r="7.5" />
    <path d="M12 8.2V12l2.6 1.6" />
    <path d="M12 2.2v1.3" />
    <path d="M12 20.5v1.3" />
    <path d="M2.2 12h1.3" />
    <path d="M20.5 12h1.3" />
  </svg>
);

/**
 * Nota de papel con cinta adhesiva arriba y doblez inferior.
 */
export const PaperNoteIcon: React.FC<BotanicalIconProps> = ({
  className = 'w-5 h-5',
  strokeWidth = 1.65,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M9.5 3.5h5" />
    <path d="M5.5 6.5h13a1.5 1.5 0 0 1 1.5 1.5v7.6L15.6 20H5.5A1.5 1.5 0 0 1 4 18.5V8a1.5 1.5 0 0 1 1.5-1.5Z" />
    <path d="M15.5 20v-3.5a1 1 0 0 1 1-1H20" />
    <path d="M8.5 11.2h7" />
    <path d="M8.5 14.5h4.2" />
  </svg>
);

/**
 * Sobre epistolar con sello circular de carta digital.
 */
export const SealedLetterIcon: React.FC<BotanicalIconProps> = ({
  className = 'w-5 h-5',
  strokeWidth = 1.65,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <rect x="3.2" y="5.5" width="17.6" height="13" rx="2.4" />
    <path d="m4.2 6.8 6.4 4.8" />
    <path d="m19.8 6.8-6.4 4.8" />
    <circle cx="12" cy="12.2" r="2.1" />
  </svg>
);

/**
 * Hoja de calendario con marca serena de fecha (sin íconos genéricos de corazón).
 */
export const DateLeafIcon: React.FC<BotanicalIconProps> = ({
  className = 'w-5 h-5',
  strokeWidth = 1.65,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <rect x="3.5" y="5" width="17" height="15.5" rx="2.6" />
    <path d="M8 3.2v3.3" />
    <path d="M16 3.2v3.3" />
    <path d="M3.5 9.8h17" />
    <path d="M9.5 15.2c1.2-2.2 3.8-2.8 5-2.2.2 1.6-.8 3.4-3.1 3.7-.7.1-1.3-.5-1.9-1.5Z" />
  </svg>
);

/**
 * Flor-regulador minimalista para Ajustes.
 */
export const PetalDialIcon: React.FC<BotanicalIconProps> = ({
  className = 'w-5 h-5',
  strokeWidth = 1.65,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <circle cx="12" cy="12" r="3" />
    <path d="M12 3.2v2.4" />
    <path d="M12 18.4v2.4" />
    <path d="M3.2 12h2.4" />
    <path d="M18.4 12h2.4" />
    <path d="m5.8 5.8 1.7 1.7" />
    <path d="m16.5 16.5 1.7 1.7" />
    <path d="m18.2 5.8-1.7 1.7" />
    <path d="m7.5 16.5-1.7 1.7" />
  </svg>
);

/**
 * Medallón de laurel solar para el marcador compartido.
 */
export const SunMedallionIcon: React.FC<BotanicalIconProps> = ({
  className = 'w-4 h-4',
  strokeWidth = 1.65,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <circle cx="12" cy="10.5" r="4.5" />
    <path d="M7.5 15.8c-1.8-1.6-2.7-3.7-2.5-6" />
    <path d="M16.5 15.8c1.8-1.6 2.7-3.7 2.5-6" />
    <path d="M9.5 18.8h5" />
    <path d="M12 15v3.8" />
  </svg>
);

/**
 * Brote de girasol para creación de espacio y logros de juego.
 */
export const SproutLeafIcon: React.FC<BotanicalIconProps> = ({
  className = 'w-5 h-5',
  strokeWidth = 1.65,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M12 20v-9.5" />
    <path d="M12 12.5c0-3.5 2.8-6 6.2-6 0 3.5-2.7 6-6.2 6Z" />
    <path d="M12 14.5c0-3-2.3-5.2-5.2-5.2 0 3 2.2 5.2 5.2 5.2Z" />
    <path d="M8.5 20h7" />
  </svg>
);

/**
 * Vínculo de anillos suaves para ingresar código.
 */
export const TwinLinkIcon: React.FC<BotanicalIconProps> = ({
  className = 'w-5 h-5',
  strokeWidth = 1.65,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <circle cx="9" cy="12" r="4.5" />
    <circle cx="15" cy="12" r="4.5" />
  </svg>
);

/**
 * Alfiler fino para fijar notas en la pared.
 */
export const FinePinIcon: React.FC<BotanicalIconProps> = ({
  className = 'w-4 h-4',
  strokeWidth = 1.65,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <circle cx="12" cy="7.2" r="3" />
    <path d="M12 10.2v9.5" />
    <path d="M8.8 14.2h6.4" />
  </svg>
);

/**
 * Brisa en curvas finas para el impulso o cambio aleatorio.
 */
export const BreezeCurvesIcon: React.FC<BotanicalIconProps> = ({
  className = 'w-4 h-4',
  strokeWidth = 1.65,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M4 9.5h11.5a2.5 2.5 0 1 0-2.5-2.5" />
    <path d="M4 14.5h14.5a2.2 2.2 0 1 1-2.2 2.2" />
    <path d="M4 12h7.5" />
  </svg>
);

/**
 * Taza serena para el lugar del encuentro en la carta digital.
 */
export const CaféCupIcon: React.FC<BotanicalIconProps> = ({
  className = 'w-4 h-4',
  strokeWidth = 1.65,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M5 10h11v4.5A4.5 4.5 0 0 1 11.5 19H9.5A4.5 4.5 0 0 1 5 14.5V10Z" />
    <path d="M16 11.2h1.8a2 2 0 0 1 0 4H16" />
    <path d="M8.5 6.8c0-1 .8-1.4.8-2.3" />
    <path d="M12 6.8c0-1 .8-1.4.8-2.3" />
  </svg>
);

/**
 * Rosa de brújula sutil para punto de encuentro.
 */
export const CompassPointIcon: React.FC<BotanicalIconProps> = ({
  className = 'w-4 h-4',
  strokeWidth = 1.65,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <circle cx="12" cy="12" r="8.5" />
    <path d="m14.8 9.2-1.8 4.4-4.2 1.6 1.8-4.4 4.2-1.6Z" />
  </svg>
);

/**
 * Escudo de pétalo artesanal para Mariposas viajeras.
 */
export const PetalShieldIcon: React.FC<BotanicalIconProps> = ({
  className = 'w-3.5 h-3.5',
  strokeWidth = 1.65,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M12 3.5c3.5 1.8 6.5 2.4 6.5 2.4v5.8c0 4.6-2.9 7.6-6.5 9-3.6-1.4-6.5-4.4-6.5-9V5.9s3-.6 6.5-2.4Z" />
    <path d="M12 8.5v7" />
  </svg>
);
