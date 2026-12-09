import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface LoadingScreenProps {
  label?: string;
}

const CRAYON_FILL_PATH =
  'M 105 22 L 255 18 L 96 54 L 264 50 L 94 86 L 266 84 L 22 126 L 338 122 L 32 152 L 328 150 L 66 171 L 294 171';

const SUNFLOWER_PETALS_SKETCH =
  'M 180 12 C 188 23 189 32 180 39 C 171 32 172 23 180 12 ' +
  'M 206 19 C 205 32 200 39 191 41 C 189 31 195 23 206 19 ' +
  'M 224 40 C 214 49 206 52 198 48 C 201 39 211 35 224 40 ' +
  'M 228 66 C 215 71 207 70 201 63 C 208 56 218 57 228 66 ' +
  'M 215 93 C 203 91 197 86 196 77 C 205 76 212 82 215 93 ' +
  'M 192 108 C 184 99 182 91 186 83 C 194 87 196 96 192 108 ' +
  'M 168 108 C 164 96 166 87 174 83 C 178 91 176 99 168 108 ' +
  'M 145 93 C 148 82 155 76 164 77 C 163 86 157 91 145 93 ' +
  'M 132 66 C 142 57 152 56 159 63 C 153 70 145 71 132 66 ' +
  'M 136 40 C 149 35 159 39 162 48 C 154 52 146 49 136 40 ' +
  'M 154 19 C 165 23 171 31 169 41 C 160 39 155 32 154 19';

const GLASSES_SKETCH =
  'M 148 58 Q 148 52 156 52 L 169 52 Q 175 52 175 58 L 175 68 Q 175 74 167 74 L 156 74 Q 148 74 148 68 Z ' +
  'M 185 58 Q 185 52 193 52 L 206 52 Q 212 52 212 58 L 212 68 Q 212 74 204 74 L 193 74 Q 185 74 185 68 Z ' +
  'M 175 60 Q 180 58 185 60';

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ label = 'Sincronizando…' }) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className="min-h-dvh bg-[#F7F4EF] text-[#29252E] flex flex-col items-center justify-center p-6">
      <div className="flex flex-col items-center gap-4">
        <div className="relative w-72 sm:w-88 aspect-[2/1] flex items-center justify-center">
          {prefersReducedMotion ? (
            <img
              src="/assets/aistudio/Girasol_sonriente_con__Tres_Oto_os___1__bfeb0523.png"
              alt="Tres Otoños · 一日三秋"
              className="w-full h-full object-contain"
            />
          ) : (
            <svg
              viewBox="0 0 360 180"
              className="w-full h-full overflow-visible"
              role="img"
              aria-label="Dibujando Tres Otoños con crayones"
            >
              <defs>
                {/* Wax crayon roughening filter */}
                <filter id="crayonTexture" x="-8%" y="-8%" width="116%" height="116%">
                  <feTurbulence
                    type="fractalNoise"
                    baseFrequency="0.065"
                    numOctaves="3"
                    result="noise"
                  />
                  <feDisplacementMap
                    in="SourceGraphic"
                    in2="noise"
                    scale="2.8"
                    xChannelSelector="R"
                    yChannelSelector="G"
                  />
                </filter>

                {/* Animated zigzag crayon reveal mask */}
                <mask id="crayonRevealMask">
                  <rect width="360" height="180" fill="black" />
                  <motion.path
                    d={CRAYON_FILL_PATH}
                    fill="none"
                    stroke="white"
                    strokeWidth="44"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    filter="url(#crayonTexture)"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: [0, 1, 1, 0] }}
                    transition={{
                      duration: 3.5,
                      times: [0, 0.62, 0.88, 1],
                      repeat: Infinity,
                      ease: ['easeInOut', 'linear', 'easeInOut'],
                    }}
                  />
                </mask>
              </defs>

              {/* Crayon sketch lines appearing ahead of the coloring pass */}
              <g filter="url(#crayonTexture)" opacity={0.58}>
                <motion.path
                  d={SUNFLOWER_PETALS_SKETCH}
                  fill="none"
                  stroke="#F4C430"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0, opacity: 0.7 }}
                  animate={{ pathLength: [0, 1, 1, 0], opacity: [0.65, 0.8, 0.12, 0] }}
                  transition={{
                    duration: 3.5,
                    times: [0, 0.34, 0.86, 1],
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                />
                <motion.circle
                  cx="180"
                  cy="63"
                  r="25"
                  fill="none"
                  stroke="#C46A28"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  initial={{ pathLength: 0, opacity: 0.7 }}
                  animate={{ pathLength: [0, 1, 1, 0], opacity: [0.65, 0.8, 0.12, 0] }}
                  transition={{
                    duration: 3.5,
                    times: [0, 0.38, 0.86, 1],
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                />
                <motion.path
                  d={GLASSES_SKETCH}
                  fill="none"
                  stroke="#2563EB"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0, opacity: 0.8 }}
                  animate={{ pathLength: [0, 1, 1, 0], opacity: [0.7, 0.85, 0.12, 0] }}
                  transition={{
                    duration: 3.5,
                    times: [0, 0.44, 0.86, 1],
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                />
                <motion.path
                  d="M 80 171 Q 180 163 280 171"
                  fill="none"
                  stroke="#F4C430"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: [0, 0, 1, 0], opacity: [0, 0.85, 0.18, 0] }}
                  transition={{
                    duration: 3.5,
                    times: [0, 0.46, 0.68, 1],
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                />
              </g>

              {/* Actual Tres Otoños crayon logo revealed stroke by stroke */}
              <image
                href="/assets/aistudio/Girasol_sonriente_con__Tres_Oto_os___1__bfeb0523.png"
                x="0"
                y="0"
                width="360"
                height="180"
                preserveAspectRatio="xMidYMid meet"
                mask="url(#crayonRevealMask)"
              />
            </svg>
          )}
        </div>

        <motion.p
          initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="font-editorial text-xl tracking-wide text-[#29252E]/80 text-center"
        >
          {label}
        </motion.p>
      </div>
    </div>
  );
};
