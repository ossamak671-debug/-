import React from 'react';
import type { BlockSvgKind, DiagramKind } from '../types.ts';

export const CadBlockPreview: React.FC<{ kind: BlockSvgKind; className?: string }> = ({
  kind,
  className = '',
}) => {
  return (
    <div
      className={`relative w-full h-44 bg-[#F8F9FA] arch-grid-fine border-b border-[#E2E5E9] flex items-center justify-center overflow-hidden ${className}`}
    >
      <svg
        viewBox="0 0 240 150"
        className="w-4/5 h-4/5 text-[#14171A]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {kind === 'sofa_set' && (
          <>
            <rect x="28" y="24" width="144" height="44" rx="2" />
            <rect x="28" y="68" width="46" height="58" rx="2" />
            <line x1="36" y1="34" x2="164" y2="34" strokeOpacity="0.45" />
            <line x1="76" y1="24" x2="76" y2="68" strokeOpacity="0.45" />
            <line x1="124" y1="24" x2="124" y2="68" strokeOpacity="0.45" />
            <rect x="92" y="84" width="68" height="36" rx="2" className="text-[#1D4ED8]" />
            <circle cx="126" cy="102" r="9" className="text-[#1D4ED8]" strokeOpacity="0.65" />
            <rect x="186" y="42" width="28" height="34" rx="2" />
          </>
        )}

        {kind === 'curtain_wall' && (
          <>
            <line x1="20" y1="75" x2="220" height="1" y2="75" strokeOpacity="0.35" strokeDasharray="4 4" />
            {[30, 75, 120, 165, 210].map((x) => (
              <g key={x}>
                <rect x={x - 5} y="56" width="10" height="38" className="text-[#1D4ED8]" />
                <line x1={x} y1="32" x2={x} y2="118" strokeOpacity="0.3" />
              </g>
            ))}
            <line x1="30" y1="71" x2="210" y2="71" />
            <line x1="30" y1="79" x2="210" y2="79" />
            <line x1="30" y1="36" x2="210" y2="36" strokeOpacity="0.55" />
            <line x1="30" y1="114" x2="210" y2="114" strokeOpacity="0.55" />
          </>
        )}

        {kind === 'spiral_stair' && (
          <>
            <circle cx="120" cy="75" r="52" />
            <circle cx="120" cy="75" r="10" className="text-[#1D4ED8]" />
            {Array.from({ length: 14 }).map((_, i) => {
              const angle = (i * Math.PI * 2) / 14;
              const x1 = 120 + Math.cos(angle) * 10;
              const y1 = 75 + Math.sin(angle) * 10;
              const x2 = 120 + Math.cos(angle) * 52;
              const y2 = 75 + Math.sin(angle) * 52;
              return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} strokeOpacity={0.75} />;
            })}
            <path d="M 120 35 A 40 40 0 1 1 85 95" className="text-[#1D4ED8]" strokeDasharray="3 3" />
          </>
        )}

        {kind === 'palm_tree' && (
          <>
            <circle cx="80" cy="75" r="44" strokeDasharray="3 3" strokeOpacity="0.5" />
            <circle cx="80" cy="75" r="6" className="text-[#1D4ED8]" />
            {Array.from({ length: 8 }).map((_, i) => {
              const a = (i * Math.PI) / 4;
              const ex = 80 + Math.cos(a) * 40;
              const ey = 75 + Math.sin(a) * 40;
              return <line key={i} x1="80" y1="75" x2={ex} y2={ey} />;
            })}
            <circle cx="168" cy="75" r="30" strokeOpacity="0.8" />
            <circle cx="168" cy="75" r="18" strokeOpacity="0.4" />
            <circle cx="168" cy="75" r="4" className="text-[#1D4ED8]" />
          </>
        )}

        {kind === 'car_plan' && (
          <>
            <rect x="44" y="42" width="152" height="66" rx="14" />
            <rect x="78" y="49" width="76" height="52" rx="6" className="text-[#1D4ED8]" />
            <line x1="96" y1="49" x2="92" y2="101" strokeOpacity="0.65" />
            <line x1="138" y1="49" x2="142" y2="101" strokeOpacity="0.65" />
            <line x1="44" y1="54" x2="58" y2="54" />
            <line x1="44" y1="96" x2="58" y2="96" />
            <line x1="20" y1="75" x2="220" y2="75" strokeOpacity="0.25" strokeDasharray="5 4" />
          </>
        )}

        {kind === 'desk_studio' && (
          <>
            <rect x="45" y="34" width="150" height="58" rx="2" />
            <rect x="55" y="44" width="78" height="38" rx="1" className="text-[#1D4ED8]" strokeOpacity="0.7" />
            <rect x="145" y="44" width="38" height="38" rx="1" strokeOpacity="0.55" />
            <circle cx="120" cy="112" r="16" />
            <path d="M 104 112 A 16 16 0 0 0 136 112" strokeOpacity="0.45" />
          </>
        )}

        {kind === 'truss_roof' && (
          <>
            <line x1="22" y1="44" x2="218" y2="44" className="text-[#1D4ED8]" />
            <line x1="36" y1="98" x2="204" y2="98" />
            {[22, 58, 94, 130, 166, 202].map((x, idx) => (
              <g key={x}>
                <line x1={x} y1="44" x2={x + 18} y2="98" />
                {idx < 5 && <line x1={x + 18} y1="98" x2={x + 36} y2="44" />}
              </g>
            ))}
            <line x1="36" y1="98" x2="36" y2="122" strokeOpacity="0.55" />
            <line x1="204" y1="98" x2="204" y2="122" strokeOpacity="0.55" />
          </>
        )}

        {kind === 'urban_mass' && (
          <>
            <polygon points="40,95 90,70 140,95 90,120" fill="none" />
            <polygon points="40,95 40,55 90,30 90,70" fill="none" strokeOpacity="0.65" />
            <polygon points="90,30 140,55 140,95 90,70" fill="none" className="text-[#1D4ED8]" />
            <polygon points="148,104 185,84 214,98 177,118" fill="none" strokeOpacity="0.6" />
            <polygon points="148,104 148,68 185,48 185,84" fill="none" strokeOpacity="0.5" />
          </>
        )}

        {(kind === 'human_figures' || kind === 'sanitary_kit') && (
          <>
            <circle cx="72" cy="44" r="12" className="text-[#1D4ED8]" />
            <rect x="56" y="60" width="32" height="46" rx="10" />
            <rect x="116" y="38" width="74" height="72" rx="4" />
            <circle cx="153" cy="74" r="16" className="text-[#1D4ED8]" strokeOpacity="0.7" />
          </>
        )}
      </svg>
    </div>
  );
};

export const ArchitecturalDiagramBoard: React.FC<{
  diagramKind?: DiagramKind;
  title: string;
  scale: string;
  area: string;
}> = ({ diagramKind = 'courtyard_sun', title, scale, area }) => {
  return (
    <div className="relative w-full h-full bg-[#F8F9FA] arch-grid-bg flex flex-col justify-between p-5 text-[#14171A] select-none">
      <div className="flex items-center justify-between text-[11px] font-mono text-[#4A525D] border-b border-[#E2E5E9] pb-2">
        <span className="truncate max-w-[70%]">{title}</span>
        <span className="tabular-nums">{scale}</span>
      </div>

      <div className="flex-1 flex items-center justify-center py-4">
        <svg
          viewBox="0 0 260 220"
          className="w-full max-w-[240px] h-auto text-[#14171A]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
          aria-hidden="true"
        >
          {diagramKind === 'parametric_shell' ? (
            <>
              <path d="M 24 168 Q 130 28 236 168" className="text-[#1D4ED8]" strokeWidth="1.75" />
              <path d="M 38 168 Q 130 56 222 168" strokeOpacity="0.65" />
              <path d="M 56 168 Q 130 88 204 168" strokeOpacity="0.45" />
              {[48, 82, 130, 178, 212].map((x) => (
                <line key={x} x1={x} y1="168" x2={130} y2="62" strokeOpacity="0.25" strokeDasharray="3 3" />
              ))}
              <line x1="16" y1="168" x2="244" y2="168" strokeWidth="1.5" />
              <circle cx="130" cy="40" r="9" className="text-[#1D4ED8]" />
            </>
          ) : (
            <>
              {/* Courtyard solar & shadow study diagram */}
              <rect x="44" y="46" width="172" height="128" />
              <rect x="86" y="82" width="88" height="56" className="text-[#1D4ED8]" />
              <line x1="44" y1="82" x2="86" y2="82" strokeOpacity="0.4" />
              <line x1="174" y1="82" x2="216" y2="82" strokeOpacity="0.4" />
              <line x1="130" y1="46" x2="130" y2="82" strokeOpacity="0.4" />
              <line x1="130" y1="138" x2="130" y2="174" strokeOpacity="0.4" />
              <circle cx="212" cy="28" r="10" className="text-[#1D4ED8]" />
              <line x1="200" y1="38" x2="146" y2="96" className="text-[#1D4ED8]" strokeDasharray="4 3" />
              <line x1="204" y1="44" x2="164" y2="112" className="text-[#1D4ED8]" strokeDasharray="4 3" />
            </>
          )}
        </svg>
      </div>

      <div className="flex items-center justify-between text-[11px] font-mono text-[#4A525D] border-t border-[#E2E5E9] pt-2 tabular-nums">
        <span>AREA: {area}</span>
        <span>NORTH ▲</span>
      </div>
    </div>
  );
};
