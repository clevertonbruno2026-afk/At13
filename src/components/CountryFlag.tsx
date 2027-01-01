import React from 'react';

interface CountryFlagProps {
  country: string;
  size?: 'sm' | 'md' | 'lg';
}

export const CountryFlag: React.FC<CountryFlagProps> = ({ country, size = 'sm' }) => {
  const cls =
    size === 'lg'
      ? 'w-9 h-6 rounded-[3px] shrink-0 overflow-hidden border border-white/15'
      : size === 'md'
      ? 'w-6 h-4 rounded-[2px] shrink-0 overflow-hidden border border-white/15'
      : 'w-[18px] h-[12px] rounded-[2px] shrink-0 overflow-hidden border border-white/15';

  switch (country) {
    case 'Brasil':
    case 'BRA':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="16" fill="#009c3b" />
          <polygon points="12,2 21,8 12,14 3,8" fill="#ffdf00" />
          <circle cx="12" cy="8" r="3.4" fill="#002776" />
        </svg>
      );
    case 'Argentina':
    case 'ARG':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="5.33" fill="#74acdf" />
          <rect y="5.33" width="24" height="5.34" fill="#ffffff" />
          <rect y="10.67" width="24" height="5.33" fill="#74acdf" />
          <circle cx="12" cy="8" r="1.8" fill="#f6b40e" />
        </svg>
      );
    case 'Uruguai':
    case 'URU':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="16" fill="#ffffff" />
          <rect y="2" width="24" height="2" fill="#0038a8" />
          <rect y="6" width="24" height="2" fill="#0038a8" />
          <rect y="10" width="24" height="2" fill="#0038a8" />
          <rect y="14" width="24" height="2" fill="#0038a8" />
          <rect width="9" height="8" fill="#ffffff" />
          <circle cx="4.5" cy="4" r="2.2" fill="#fcd116" />
        </svg>
      );
    case 'Paraguai':
    case 'PAR':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="5.33" fill="#d52b1e" />
          <rect y="5.33" width="24" height="5.34" fill="#ffffff" />
          <rect y="10.67" width="24" height="5.33" fill="#0038a8" />
          <circle cx="12" cy="8" r="1.6" fill="#f6b40e" />
        </svg>
      );
    case 'Colômbia':
    case 'COL':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="8" fill="#fcd116" />
          <rect y="8" width="24" height="4" fill="#003893" />
          <rect y="12" width="24" height="4" fill="#ce1126" />
        </svg>
      );
    case 'Chile':
    case 'CHI':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="8" fill="#ffffff" />
          <rect y="8" width="24" height="8" fill="#d52b1e" />
          <rect width="8" height="8" fill="#0039a6" />
          <circle cx="4" cy="4" r="1.5" fill="#ffffff" />
        </svg>
      );
    case 'Equador':
    case 'ECU':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="8" fill="#ffdd00" />
          <rect y="8" width="24" height="4" fill="#034ea2" />
          <rect y="12" width="24" height="4" fill="#ed1c24" />
          <circle cx="12" cy="8" r="1.8" fill="#8b5a2b" />
        </svg>
      );
    case 'Peru':
    case 'PER':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="8" height="16" fill="#d91023" />
          <rect x="8" width="8" height="16" fill="#ffffff" />
          <rect x="16" width="8" height="16" fill="#d91023" />
        </svg>
      );
    case 'Bolívia':
    case 'BOL':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="5.33" fill="#d52b1e" />
          <rect y="5.33" width="24" height="5.34" fill="#f9e300" />
          <rect y="10.67" width="24" height="5.33" fill="#007934" />
        </svg>
      );
    case 'Venezuela':
    case 'VEN':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="5.33" fill="#cf142b" />
          <rect y="0" width="24" height="5.33" fill="#ffcc00" />
          <rect y="5.33" width="24" height="5.34" fill="#00247d" />
          <rect y="10.67" width="24" height="5.33" fill="#cf142b" />
          <circle cx="12" cy="8" r="1.1" fill="#ffffff" />
        </svg>
      );
    case 'Inglaterra':
    case 'ENG':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="16" fill="#ffffff" />
          <rect x="10" width="4" height="16" fill="#ce1124" />
          <rect y="6" width="24" height="4" fill="#ce1124" />
        </svg>
      );
    case 'Espanha':
    case 'ESP':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="4" fill="#aa151b" />
          <rect y="4" width="24" height="8" fill="#f1bf00" />
          <rect y="12" width="24" height="4" fill="#aa151b" />
        </svg>
      );
    case 'Itália':
    case 'ITA':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="8" height="16" fill="#009246" />
          <rect x="8" width="8" height="16" fill="#ffffff" />
          <rect x="16" width="8" height="16" fill="#ce2b37" />
        </svg>
      );
    case 'Alemanha':
    case 'GER':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="5.33" fill="#111111" />
          <rect y="5.33" width="24" height="5.34" fill="#dd0000" />
          <rect y="10.67" width="24" height="5.33" fill="#ffce00" />
        </svg>
      );
    case 'França':
    case 'FRA':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="8" height="16" fill="#0055a4" />
          <rect x="8" width="8" height="16" fill="#ffffff" />
          <rect x="16" width="8" height="16" fill="#ef4135" />
        </svg>
      );
    case 'Portugal':
    case 'POR':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="9.5" height="16" fill="#006600" />
          <rect x="9.5" width="14.5" height="16" fill="#ff0000" />
          <circle cx="9.5" cy="8" r="2.6" fill="#ffcc00" />
        </svg>
      );
    case 'Holanda':
    case 'NED':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="5.33" fill="#ae1c28" />
          <rect y="5.33" width="24" height="5.34" fill="#ffffff" />
          <rect y="10.67" width="24" height="5.33" fill="#21468b" />
        </svg>
      );
    case 'Bélgica':
    case 'BEL':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="8" height="16" fill="#111111" />
          <rect x="8" width="8" height="16" fill="#fae042" />
          <rect x="16" width="8" height="16" fill="#ed2939" />
        </svg>
      );
    case 'Turquia':
    case 'TUR':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="16" fill="#e30a17" />
          <circle cx="10" cy="8" r="4" fill="#ffffff" />
          <circle cx="11.2" cy="8" r="3.2" fill="#e30a17" />
          <circle cx="14.5" cy="8" r="1.2" fill="#ffffff" />
        </svg>
      );
    case 'Escócia':
    case 'SCO':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="16" fill="#005eb8" />
          <line x1="0" y1="0" x2="24" y2="16" stroke="#ffffff" strokeWidth="3" />
          <line x1="24" y1="0" x2="0" y2="16" stroke="#ffffff" strokeWidth="3" />
        </svg>
      );
    case 'Grécia':
    case 'GRE':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="16" fill="#0d5eaf" />
          <rect y="2" width="24" height="1.8" fill="#ffffff" />
          <rect y="5.6" width="24" height="1.8" fill="#ffffff" />
          <rect y="9.2" width="24" height="1.8" fill="#ffffff" />
          <rect y="12.8" width="24" height="1.8" fill="#ffffff" />
          <rect width="9" height="9" fill="#0d5eaf" />
          <rect x="3.7" width="1.6" height="9" fill="#ffffff" />
          <rect y="3.7" width="9" height="1.6" fill="#ffffff" />
        </svg>
      );
    case 'Áustria':
    case 'AUT':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="5.33" fill="#ed2939" />
          <rect y="5.33" width="24" height="5.34" fill="#ffffff" />
          <rect y="10.67" width="24" height="5.33" fill="#ed2939" />
        </svg>
      );
    case 'Suíça':
    case 'SUI':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="16" fill="#da291c" />
          <rect x="10.5" y="3.5" width="3" height="9" fill="#ffffff" />
          <rect x="7.5" y="6.5" width="9" height="3" fill="#ffffff" />
        </svg>
      );
    case 'Dinamarca':
    case 'DEN':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="16" fill="#c8102e" />
          <rect x="7" width="2.5" height="16" fill="#ffffff" />
          <rect y="6.8" width="24" height="2.4" fill="#ffffff" />
        </svg>
      );
    case 'Noruega':
    case 'NOR':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="16" fill="#ba0c2f" />
          <rect x="6.5" width="4" height="16" fill="#ffffff" />
          <rect y="6" width="24" height="4" fill="#ffffff" />
          <rect x="7.5" width="2" height="16" fill="#00205b" />
          <rect y="7" width="24" height="2" fill="#00205b" />
        </svg>
      );
    case 'Suécia':
    case 'SWE':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="16" fill="#006aa7" />
          <rect x="7" width="2.8" height="16" fill="#fecc00" />
          <rect y="6.6" width="24" height="2.8" fill="#fecc00" />
        </svg>
      );
    case 'Estados Unidos':
    case 'USA':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="16" fill="#ffffff" />
          <rect y="0" width="24" height="2.3" fill="#b22234" />
          <rect y="4.6" width="24" height="2.3" fill="#b22234" />
          <rect y="9.2" width="24" height="2.3" fill="#b22234" />
          <rect y="13.7" width="24" height="2.3" fill="#b22234" />
          <rect width="11" height="9" fill="#3c3b6e" />
        </svg>
      );
    case 'Canadá':
    case 'CAN':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="6" height="16" fill="#ff0000" />
          <rect x="6" width="12" height="16" fill="#ffffff" />
          <rect x="18" width="6" height="16" fill="#ff0000" />
          <polygon points="12,4 13.5,8 15,7.5 13.8,10 12.6,9.8 12.6,12 11.4,12 11.4,9.8 10.2,10 9,7.5 10.5,8" fill="#ff0000" />
        </svg>
      );
    case 'México':
    case 'MEX':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="8" height="16" fill="#006847" />
          <rect x="8" width="8" height="16" fill="#ffffff" />
          <rect x="16" width="8" height="16" fill="#ce1126" />
          <circle cx="12" cy="8" r="1.8" fill="#8b5a2b" />
        </svg>
      );
    case 'Costa Rica':
    case 'CRC':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="16" fill="#002b7f" />
          <rect y="2.7" width="24" height="10.6" fill="#ffffff" />
          <rect y="5.3" width="24" height="5.4" fill="#ce1126" />
        </svg>
      );
    case 'Arábia Saudita':
    case 'KSA':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="16" fill="#006c35" />
          <rect x="5" y="10.2" width="14" height="1.2" fill="#ffffff" />
          <rect x="6" y="5.5" width="12" height="2.4" rx="1" fill="#ffffff" />
        </svg>
      );
    case 'Japão':
    case 'JPN':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="16" fill="#ffffff" />
          <circle cx="12" cy="8" r="4.2" fill="#bc002d" />
        </svg>
      );
    case 'China':
    case 'CHN':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="16" fill="#de2910" />
          <circle cx="5.5" cy="5" r="2.2" fill="#ffde00" />
          <circle cx="9.5" cy="3" r="0.8" fill="#ffde00" />
          <circle cx="10.8" cy="5.2" r="0.8" fill="#ffde00" />
          <circle cx="9.5" cy="7.4" r="0.8" fill="#ffde00" />
        </svg>
      );
    case 'África do Sul':
    case 'RSA':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="8" fill="#e03c31" />
          <rect y="8" width="24" height="8" fill="#001489" />
          <polygon points="0,0 12,8 0,16" fill="#007749" />
          <rect x="9" y="6.5" width="15" height="3" fill="#007749" />
          <polygon points="0,3 7.5,8 0,13" fill="#111111" />
        </svg>
      );
    case 'Egito':
    case 'EGY':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="5.33" fill="#ce1126" />
          <rect y="5.33" width="24" height="5.34" fill="#ffffff" />
          <rect y="10.67" width="24" height="5.33" fill="#111111" />
          <circle cx="12" cy="8" r="1.4" fill="#c09300" />
        </svg>
      );
    case 'Marrocos':
    case 'MAR':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="16" fill="#c1272d" />
          <polygon points="12,4 14.3,11.2 8.2,6.8 15.8,6.8 9.7,11.2" fill="none" stroke="#006233" strokeWidth="1.2" />
        </svg>
      );
    case 'Tunísia':
    case 'TUN':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="16" fill="#e70013" />
          <circle cx="12" cy="8" r="4.2" fill="#ffffff" />
          <circle cx="12.2" cy="8" r="2.6" fill="#e70013" />
          <circle cx="12.9" cy="8" r="2.1" fill="#ffffff" />
        </svg>
      );
    case 'Argélia':
    case 'ALG':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="12" height="16" fill="#006233" />
          <rect x="12" width="12" height="16" fill="#ffffff" />
          <circle cx="12" cy="8" r="3.6" fill="#d21034" />
          <circle cx="13" cy="8" r="2.8" fill="#ffffff" />
        </svg>
      );
    case 'RD Congo':
    case 'COD':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="16" fill="#007fff" />
          <line x1="0" y1="16" x2="24" y2="0" stroke="#f7d618" strokeWidth="4.5" />
          <line x1="0" y1="16" x2="24" y2="0" stroke="#ce1021" strokeWidth="2.8" />
          <circle cx="4.5" cy="4" r="1.8" fill="#f7d618" />
        </svg>
      );
    case 'Tanzânia':
    case 'TAN':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="16" fill="#1eb53a" />
          <polygon points="24,0 24,16 0,16" fill="#00a3dd" />
          <line x1="0" y1="16" x2="24" y2="0" stroke="#fcd116" strokeWidth="5" />
          <line x1="0" y1="16" x2="24" y2="0" stroke="#111111" strokeWidth="3.2" />
        </svg>
      );
    case 'Angola':
    case 'ANG':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="8" fill="#cc092f" />
          <rect y="8" width="24" height="8" fill="#111111" />
          <circle cx="12" cy="8" r="2.6" fill="#ffcb00" />
        </svg>
      );
    case 'Costa do Marfim':
    case 'CIV':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="8" height="16" fill="#f77f00" />
          <rect x="8" width="8" height="16" fill="#ffffff" />
          <rect x="16" width="8" height="16" fill="#009e60" />
        </svg>
      );
    case 'Austrália':
    case 'AUS':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="16" fill="#00008b" />
          <rect width="10" height="8" fill="#ffffff" />
          <rect x="4" width="2" height="8" fill="#ff0000" />
          <rect y="3" width="10" height="2" fill="#ff0000" />
          <circle cx="18" cy="4.5" r="1" fill="#ffffff" />
          <circle cx="20" cy="8" r="1" fill="#ffffff" />
          <circle cx="17" cy="11.5" r="1" fill="#ffffff" />
          <circle cx="6" cy="12" r="1.4" fill="#ffffff" />
        </svg>
      );
    case 'Nova Zelândia':
    case 'NZL':
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="16" fill="#00247d" />
          <rect width="10" height="8" fill="#ffffff" />
          <rect x="4" width="2" height="8" fill="#cc142b" />
          <rect y="3" width="10" height="2" fill="#cc142b" />
          <circle cx="18" cy="4" r="1.1" fill="#cc142b" stroke="#ffffff" strokeWidth="0.5" />
          <circle cx="20.5" cy="7.5" r="1.1" fill="#cc142b" stroke="#ffffff" strokeWidth="0.5" />
          <circle cx="18" cy="12" r="1.1" fill="#cc142b" stroke="#ffffff" strokeWidth="0.5" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 16" className={cls} aria-hidden="true">
          <rect width="24" height="16" fill="#334155" />
          <circle cx="12" cy="8" r="3" fill="#94a3b8" />
        </svg>
      );
  }
};
