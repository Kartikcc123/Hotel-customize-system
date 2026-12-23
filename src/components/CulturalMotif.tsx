import React from 'react';
import type { MotifPattern } from '../types/platform';

interface CulturalMotifProps {
  motif: MotifPattern;
  primaryColor: string;
  accentColor: string;
  className?: string;
}

/**
 * Renders authentic, low-noise architectural & textile border dividers tailored
 * to each Indian state's visual heritage (Jharokha arches, Bandhani dots,
 * Nalukettu eaves, Goan Azulejo tiles, Phulkari geometry, Kath-Kuni timber, etc.).
 */
export const CulturalDivider: React.FC<CulturalMotifProps> = ({
  motif,
  primaryColor,
  accentColor,
  className = '',
}) => {
  const patternId = `motif-${motif}-${primaryColor.replace('#', '')}`;

  const renderTile = () => {
    switch (motif) {
      case 'jharokha':
      case 'chikan':
      case 'kashmiri':
        return (
          <g fill="none" stroke={accentColor} strokeWidth="1.2">
            <path d="M4 22 C4 12, 12 10, 20 4 C28 10, 36 12, 36 22" />
            <path d="M10 22 C10 15, 15 13, 20 9 C25 13, 30 15, 30 22" stroke={primaryColor} strokeOpacity="0.55" />
            <circle cx="20" cy="17" r="1.8" fill={accentColor} />
          </g>
        );
      case 'bandhani':
        return (
          <g>
            <circle cx="20" cy="12" r="2.2" fill={accentColor} />
            <circle cx="12" cy="12" r="1.2" fill={primaryColor} opacity="0.6" />
            <circle cx="28" cy="12" r="1.2" fill={primaryColor} opacity="0.6" />
            <circle cx="20" cy="5" r="1.2" fill={primaryColor} opacity="0.6" />
            <circle cx="20" cy="19" r="1.2" fill={primaryColor} opacity="0.6" />
            <path d="M2 12 L8 12 M32 12 L38 12" stroke={accentColor} strokeWidth="0.9" strokeOpacity="0.6" />
          </g>
        );
      case 'azulejo':
        return (
          <g fill="none" stroke={primaryColor} strokeWidth="1.1">
            <polygon points="20,3 31,12 20,21 9,12" strokeOpacity="0.7" />
            <polygon points="20,7 26,12 20,17 14,12" fill={accentColor} fillOpacity="0.18" stroke={accentColor} />
            <circle cx="20" cy="12" r="1.5" fill={primaryColor} />
          </g>
        );
      case 'phulkari':
      case 'kolam':
        return (
          <g fill="none" stroke={accentColor} strokeWidth="1.1">
            <path d="M20 3 L24 9 L31 12 L24 15 L20 21 L16 15 L9 12 L16 9 Z" />
            <circle cx="20" cy="12" r="2" fill={primaryColor} fillOpacity="0.75" />
          </g>
        );
      case 'nalukettu':
      case 'kathkuni':
        return (
          <g fill="none" stroke={primaryColor} strokeWidth="1.2">
            <path d="M2 18 L20 6 L38 18" />
            <path d="M8 18 L20 10 L32 18" stroke={accentColor} />
            <line x1="2" y1="21" x2="38" y2="21" stroke={primaryColor} strokeOpacity="0.35" />
          </g>
        );
      case 'warli':
      case 'thangka':
      case 'madhubani':
      case 'pattachitra':
      case 'terracotta':
      case 'kalamkari':
        return (
          <g fill="none" stroke={primaryColor} strokeWidth="1.1">
            <polygon points="10,19 20,5 30,19" strokeOpacity="0.75" />
            <polygon points="14,19 20,11 26,19" stroke={accentColor} />
            <circle cx="20" cy="16" r="1.2" fill={accentColor} />
          </g>
        );
      default:
        return (
          <g fill="none" stroke={accentColor} strokeWidth="1.1">
            <line x1="4" y1="12" x2="36" y2="12" strokeOpacity="0.45" />
            <rect x="17" y="9" width="6" height="6" transform="rotate(45 20 12)" stroke={primaryColor} />
          </g>
        );
    }
  };

  return (
    <div className={`w-full overflow-hidden select-none ${className}`} aria-hidden="true">
      <svg className="w-full h-6" preserveAspectRatio="none">
        <defs>
          <pattern id={patternId} width="40" height="24" patternUnits="userSpaceOnUse">
            {renderTile()}
          </pattern>
        </defs>
        <rect width="100%" height="24" fill={`url(#${patternId})`} />
      </svg>
    </div>
  );
};

export const CulturalArchBadge: React.FC<{
  motif: MotifPattern;
  primaryColor: string;
  accentColor: string;
}> = ({ motif, primaryColor, accentColor }) => (
  <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true" className="shrink-0">
    {motif === 'jharokha' || motif === 'chikan' || motif === 'kashmiri' ? (
      <>
        <path d="M5 24V13C5 8 10 6 14 3C18 6 23 8 23 13V24" stroke={primaryColor} strokeWidth="1.6" />
        <path d="M9 24V15C9 11.5 11.5 10 14 8C16.5 10 19 11.5 19 15V24" stroke={accentColor} strokeWidth="1.3" />
        <circle cx="14" cy="16" r="1.8" fill={accentColor} />
      </>
    ) : motif === 'nalukettu' || motif === 'kathkuni' ? (
      <>
        <path d="M3 16L14 6L25 16" stroke={primaryColor} strokeWidth="1.7" />
        <path d="M7 16V23H21V16" stroke={accentColor} strokeWidth="1.4" />
        <line x1="14" y1="16" x2="14" y2="23" stroke={primaryColor} strokeWidth="1.2" />
      </>
    ) : (
      <>
        <polygon points="14,3 25,14 14,25 3,14" stroke={primaryColor} strokeWidth="1.5" />
        <polygon points="14,8 20,14 14,20 8,14" stroke={accentColor} strokeWidth="1.3" />
        <circle cx="14" cy="14" r="2" fill={primaryColor} />
      </>
    )}
  </svg>
);
