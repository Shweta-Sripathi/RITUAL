interface CreatorMarkProps {
  /** Lift on mobile when bottom nav is visible, and nudge cleanly if sidebar is open */
  offsetForShell?: boolean;
}

export function CreatorMark({ offsetForShell = false }: CreatorMarkProps) {
  return (
    <div
      className={`group fixed z-10 flex flex-col items-center select-none text-[var(--text-secondary)] opacity-75 transition-opacity duration-300 hover:opacity-100 ${
        offsetForShell ? 'bottom-[72px] left-3 lg:bottom-3 lg:left-3.5' : 'bottom-4 left-4'
      }`}
      aria-label="By Shweta"
    >
      <svg
        viewBox="0 0 220 190"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Shweta S-Swan signature mark"
        className="w-9 h-8 transition-transform duration-300 group-hover:scale-105"
      >
        <path
          d="M150 48 C144 24 114 18 93 26 C70 35 64 58 76 74 C90 92 128 100 148 122 C164 140 158 164 134 172 C108 180 78 168 56 154 C42 145 28 148 16 160"
          stroke="currentColor"
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M78 46 C71 60 80 74 102 86 C126 99 148 112 155 132"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          opacity="0.88"
        />
        <path
          d="M153 136 C152 118 142 104 131 92 C119 79 116 62 126 53 C135 45 150 49 152 61 C153 66 155 71 159 75 L151 70"
          stroke="currentColor"
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M140 60 C144 63 149 65 153 66"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M52 128 C72 110 100 112 120 132 C132 144 144 149 156 146"
          stroke="currentColor"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M128 158 C102 156 84 144 62 138 C38 132 18 140 6 158"
          stroke="currentColor"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M100 156 C82 146 66 130 50 128"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.88"
        />
        <path
          d="M84 162 C66 154 48 156 36 168"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.88"
        />
      </svg>
      <span className="pointer-events-none mt-0.5 text-[9px] tracking-[0.14em] text-[var(--text-secondary)] opacity-0 -translate-y-0.5 transition-all duration-300 group-hover:opacity-90 group-hover:translate-y-0">
        By Shweta
      </span>
    </div>
  );
}
