import React from 'react';

interface IconProps {
  className?: string;
  size?: number;
}

const base = (size = 16, className = '') => ({
  width: size,
  height: size,
  viewBox: '0 0 16 16',
  fill: 'none',
  xmlns: 'http://www.w3.org/2000/svg',
  className: `shrink-0 ${className}`,
});

export const FigMoveIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base(size, className)}>
    <path d="M3.5 2.5L12.5 7.4L8.2 8.7L6.5 13L3.5 2.5Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
  </svg>
);

export const FigScaleIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base(size, className)}>
    <rect x="2.5" y="2.5" width="11" height="11" rx="1.2" stroke="currentColor" strokeWidth="1.2" />
    <path d="M6.5 9.5L10.5 5.5M10.5 5.5H7.5M10.5 5.5V8.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const FigFrameIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base(size, className)}>
    <path d="M5 2V14M11 2V14M2 5H14M2 11H14" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

export const FigSectionIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base(size, className)}>
    <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" stroke="currentColor" strokeWidth="1.2" />
    <path d="M2.5 5.5H7.5V2.5" stroke="currentColor" strokeWidth="1.2" />
  </svg>
);

export const FigRectIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base(size, className)}>
    <rect x="2.5" y="2.5" width="11" height="11" rx="1" stroke="currentColor" strokeWidth="1.2" />
  </svg>
);

export const FigEllipseIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base(size, className)}>
    <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.2" />
  </svg>
);

export const FigLineIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base(size, className)}>
    <path d="M3 13L13 3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

export const FigArrowIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base(size, className)}>
    <path d="M3 13L13 3M13 3H8.5M13 3V7.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const FigPenIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base(size, className)}>
    <path d="M12.2 12.2L4.2 4.2L9.8 6.4L13 10.6L12.2 12.2Z" stroke="currentColor" strokeWidth="1.15" strokeLinejoin="round" />
    <path d="M3.2 3.2L7.5 7.5" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" />
    <path d="M10.6 13L13 10.6" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" />
  </svg>
);

export const FigPencilIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base(size, className)}>
    <path d="M3 13L4.2 9.2L10.8 2.6L13.4 5.2L6.8 11.8L3 13Z" stroke="currentColor" strokeWidth="1.15" strokeLinejoin="round" />
  </svg>
);

export const FigTextIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base(size, className)}>
    <path d="M3 4.2V3H13V4.2M8 3V13M6.2 13H9.8" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const FigBracesIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base(size, className)}>
    <path d="M6 3C4.8 3 4.5 3.6 4.5 4.8V6.2C4.5 7.1 4 7.8 3 8C4 8.2 4.5 8.9 4.5 9.8V11.2C4.5 12.4 4.8 13 6 13" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    <path d="M10 3C11.2 3 11.5 3.6 11.5 4.8V6.2C11.5 7.1 12 7.8 13 8C12 8.2 11.5 8.9 11.5 9.8V11.2C11.5 12.4 11.2 13 10 13" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

export const FigCommentIcon: React.FC<IconProps & { hasDot?: boolean }> = ({ size = 16, className, hasDot }) => (
  <svg {...base(size, className)}>
    <path d="M8 2.5C11.1 2.5 13.5 4.8 13.5 7.8C13.5 10.8 11.1 13.2 8 13.2H3V8.2C3 5 5 2.5 8 2.5Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
    {hasDot && <circle cx="12.5" cy="3.5" r="2.1" fill="#FF7262" />}
  </svg>
);

export const FigPluginsIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base(size, className)}>
    <path d="M5 2.5L7.5 5L5 7.5L2.5 5L5 2.5Z" stroke="currentColor" strokeWidth="1.15" strokeLinejoin="round" />
    <circle cx="11.2" cy="5" r="2.2" stroke="currentColor" strokeWidth="1.15" />
    <rect x="2.8" y="9.2" width="4.4" height="4.4" rx="0.8" stroke="currentColor" strokeWidth="1.15" />
    <path d="M11.2 9.2V13.6M9 11.4H13.4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

export const FigDrawModeIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...base(size, className)}>
    <path d="M2.5 10.5C4.5 3.5 6.5 12.5 8 6.5C9.5 2 11 12.5 13.5 5.5" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
  </svg>
);

export const FigDesignModeIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...base(size, className)}>
    <path d="M3 3H6.5V13H3V3ZM3 6H4.8M3 9H4.8" stroke="currentColor" strokeWidth="1.15" strokeLinejoin="round" />
    <path d="M8.5 6.5L13.5 9.5L10.8 10.2L9.8 13L8.5 6.5Z" stroke="currentColor" strokeWidth="1.15" strokeLinejoin="round" />
  </svg>
);

export const FigMotionModeIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...base(size, className)}>
    <path d="M8 2.2L13.8 8L8 13.8L2.2 8L8 2.2Z" stroke="currentColor" strokeWidth="1.15" strokeLinejoin="round" />
    <path d="M7 5.8L9.8 8L7 10.2" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const FigDevModeIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...base(size, className)}>
    <path d="M5.5 5L2.5 8L5.5 11M10.5 5L13.5 8L10.5 11M8.8 3.5L7.2 12.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const FigStylesGridIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...base(size, className)}>
    <circle cx="5" cy="5" r="1.4" stroke="currentColor" strokeWidth="1.2" />
    <circle cx="11" cy="5" r="1.4" stroke="currentColor" strokeWidth="1.2" />
    <circle cx="5" cy="11" r="1.4" stroke="currentColor" strokeWidth="1.2" />
    <circle cx="11" cy="11" r="1.4" stroke="currentColor" strokeWidth="1.2" />
  </svg>
);

export const FigVariableIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base(size, className)}>
    <path d="M8 2L13 5V11L8 14L3 11V5L8 2Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
    <circle cx="8" cy="8" r="1.7" stroke="currentColor" strokeWidth="1.2" />
  </svg>
);

export const FigMonoLogo: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className}>
    <path d="M5.5 1.5H8V5.5H5.5A2 2 0 1 1 5.5 1.5Z" stroke="currentColor" strokeWidth="1.2" />
    <path d="M8 1.5H10.5A2 2 0 1 1 10.5 5.5H8V1.5Z" stroke="currentColor" strokeWidth="1.2" />
    <path d="M5.5 5.5H8V9.5H5.5A2 2 0 1 1 5.5 5.5Z" stroke="currentColor" strokeWidth="1.2" />
    <circle cx="10.2" cy="7.5" r="2" stroke="currentColor" strokeWidth="1.2" />
    <path d="M5.5 9.5H8V11.8A2 2 0 1 1 5.5 9.5Z" stroke="currentColor" strokeWidth="1.2" />
  </svg>
);

export const FigComponentIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...base(size, className)}>
    <path d="M8 2L10.3 4.3L8 6.6L5.7 4.3L8 2ZM11.7 5.7L14 8L11.7 10.3L9.4 8L11.7 5.7ZM8 9.4L10.3 11.7L8 14L5.7 11.7L8 9.4ZM4.3 5.7L6.6 8L4.3 10.3L2 8L4.3 5.7Z" stroke="currentColor" strokeWidth="1.15" strokeLinejoin="round" />
  </svg>
);

export const FigMaskIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...base(size, className)}>
    <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.2" />
    <path d="M8 2.5A5.5 5.5 0 0 1 8 13.5V2.5Z" fill="currentColor" />
  </svg>
);

export const FigAutoLayoutIcon: React.FC<IconProps & { dir?: 'vertical' | 'horizontal' }> = ({ size = 14, className, dir = 'vertical' }) => (
  <svg {...base(size, className)}>
    {dir === 'horizontal' ? (
      <>
        <rect x="2.5" y="3.5" width="3.5" height="9" rx="0.8" stroke="currentColor" strokeWidth="1.15" />
        <rect x="8.5" y="5" width="5" height="6" rx="0.8" stroke="currentColor" strokeWidth="1.15" />
      </>
    ) : (
      <>
        <rect x="3.5" y="2.5" width="9" height="3.5" rx="0.8" stroke="currentColor" strokeWidth="1.15" />
        <rect x="5" y="8.5" width="6" height="5" rx="0.8" stroke="currentColor" strokeWidth="1.15" />
      </>
    )}
  </svg>
);

export const FigGroupIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...base(size, className)}>
    <rect x="2.5" y="2.5" width="11" height="11" stroke="currentColor" strokeWidth="1.15" strokeDasharray="2 1.8" />
  </svg>
);

export const FigCornerRadiusIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...base(size, className)}>
    <path d="M2.5 6V4.5A2 2 0 0 1 4.5 2.5H6M10 2.5H11.5A2 2 0 0 1 13.5 4.5V6M13.5 10V11.5A2 2 0 0 1 11.5 13.5H10M6 13.5H4.5A2 2 0 0 1 2.5 11.5V10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

export const FigOpacityIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...base(size, className)}>
    <rect x="2.5" y="2.5" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="1.15" />
    <path d="M4.5 4.5H6.5V6.5H4.5ZM8.5 4.5H10.5V6.5H8.5ZM6.5 6.5H8.5V8.5H6.5ZM4.5 8.5H6.5V10.5H4.5ZM8.5 8.5H10.5V10.5H8.5ZM6.5 10.5H8.5V12.5H6.5Z" fill="currentColor" opacity="0.7" />
  </svg>
);

export const FigRotationIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...base(size, className)}>
    <path d="M3 13V4M3 13H12M3 9A4 4 0 0 1 7 13" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

export const FigPaddingHIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...base(size, className)}>
    <path d="M2.5 3V13M13.5 3V13" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    <rect x="5.5" y="5" width="5" height="6" rx="0.8" stroke="currentColor" strokeWidth="1.15" />
  </svg>
);

export const FigPaddingVIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...base(size, className)}>
    <path d="M3 2.5H13M3 13.5H13" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    <rect x="5" y="5.5" width="6" height="5" rx="0.8" stroke="currentColor" strokeWidth="1.15" />
  </svg>
);

export const FigGapIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...base(size, className)}>
    <path d="M3 3H13M3 13H13" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    <path d="M8 5.2V10.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

export const FigStrokeWeightIcon: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...base(size, className)}>
    <path d="M2.5 3.5H13.5" stroke="currentColor" strokeWidth="1.0" strokeLinecap="round" />
    <path d="M2.5 7.5H13.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    <path d="M2.5 12H13.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
  </svg>
);

export const FigIndividualStrokesIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...base(size, className)}>
    <rect x="2.5" y="2.5" width="11" height="11" rx="1.2" stroke="currentColor" strokeWidth="1.2" />
    <rect x="5" y="5" width="6" height="6" rx="0.6" stroke="currentColor" strokeWidth="1.1" />
  </svg>
);

export const FigFolderIcon: React.FC<IconProps> = ({ size = 13, className }) => (
  <svg {...base(size, className)}>
    <path d="M2 4.2C2 3.54 2.54 3 3.2 3H6.2L7.6 4.6H12.8C13.46 4.6 14 5.14 14 5.8V11.8C14 12.46 13.46 13 12.8 13H3.2C2.54 13 2 12.46 2 11.8V4.2Z" stroke="currentColor" strokeWidth="1.15" strokeLinejoin="round" />
  </svg>
);

export const FigConnectorIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base(size, className)}>
    <circle cx="3.2" cy="4" r="1.4" stroke="currentColor" strokeWidth="1.2" />
    <path d="M4.6 4H7.5A1.5 1.5 0 0 1 9 5.5V10.5A1.5 1.5 0 0 0 10.5 12H13.5" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M11.6 10.1L13.7 12L11.6 13.9" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const FigMultipleComponentsIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...base(size, className)}>
    <path d="M6.5 3.2L8.2 4.9L6.5 6.6L4.8 4.9L6.5 3.2ZM9.4 6.1L11.1 7.8L9.4 9.5L7.7 7.8L9.4 6.1ZM6.5 9L8.2 10.7L6.5 12.4L4.8 10.7L6.5 9ZM3.6 6.1L5.3 7.8L3.6 9.5L1.9 7.8L3.6 6.1Z" stroke="currentColor" strokeWidth="1.05" strokeLinejoin="round" />
    <path d="M10.8 2.6L13.8 5.6V10L10.8 13" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const FigComponentSetIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...base(size, className)}>
    <rect x="2" y="2" width="12" height="12" rx="1.8" stroke="currentColor" strokeWidth="1.15" strokeDasharray="2 1.8" />
    <path d="M8 5L10.8 8L8 11L5.2 8L8 5Z" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />
    <circle cx="8" cy="8" r="0.9" fill="currentColor" />
  </svg>
);

export const FigVariantIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...base(size, className)}>
    <path d="M8 2.4L13.6 8L8 13.6L2.4 8L8 2.4Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
  </svg>
);

export const FigBooleanPropIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...base(size, className)}>
    <rect x="2" y="4.5" width="12" height="7" rx="3.5" stroke="currentColor" strokeWidth="1.2" />
    <circle cx="5.7" cy="8" r="1.6" fill="currentColor" />
  </svg>
);

export const FigSlotPropIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...base(size, className)}>
    <rect x="2.5" y="2.5" width="11" height="11" rx="1.8" stroke="currentColor" strokeWidth="1.2" />
    <path d="M8 5.2V10.8M5.2 8H10.8" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
  </svg>
);

export const FigNestedExposeIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...base(size, className)}>
    <path d="M8 12.8V5.2M8 5.2L5 8.2M8 5.2L11 8.2" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M3 3.2L8 1.8L13 3.2" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const FigUnionIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...base(size, className)}>
    <path d="M2.5 2.5H9.5V6.5H13.5V13.5H6.5V9.5H2.5V2.5Z" fill="currentColor" />
  </svg>
);

export const FigSubtractIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...base(size, className)}>
    <rect x="2.5" y="2.5" width="7" height="7" rx="0.5" fill="currentColor" />
    <path d="M6.5 9.5H9.5V6.5H13.5V13.5H6.5V9.5Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
  </svg>
);

export const FigIntersectIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...base(size, className)}>
    <rect x="2.5" y="2.5" width="7" height="7" rx="0.5" stroke="currentColor" strokeWidth="1.15" />
    <rect x="6.5" y="6.5" width="7" height="7" rx="0.5" stroke="currentColor" strokeWidth="1.15" />
    <rect x="6.5" y="6.5" width="3" height="3" fill="currentColor" />
  </svg>
);

export const FigExcludeIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...base(size, className)}>
    <path d="M2.5 2.5H9.5V6.5H6.5V9.5H2.5V2.5Z" fill="currentColor" />
    <path d="M9.5 6.5H13.5V13.5H6.5V9.5H9.5V6.5Z" fill="currentColor" />
  </svg>
);

export const FigFlattenIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...base(size, className)}>
    <path d="M8 2.5V9.5M8 9.5L5.2 6.8M8 9.5L10.8 6.8" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M3 11.5H13M4.5 13.5H11.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

export const FigDevStatusIcon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...base(size, className)}>
    <path d="M5.5 4.8L2.5 8L5.5 11.2M10.5 4.8L13.5 8L10.5 11.2M9 3.5L7 12.5" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);


