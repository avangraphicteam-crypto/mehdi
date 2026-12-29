export type NodeType =
  | 'frame'
  | 'section'
  | 'group'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'polygon'
  | 'star'
  | 'text'
  | 'vector'
  | 'image'
  | 'connector'
  | 'component'
  | 'component-set'
  | 'instance'
  | 'boolean';

export type BooleanOp = 'union' | 'subtract' | 'intersect' | 'exclude';

export type ComponentPropertyType = 'variant' | 'text' | 'boolean' | 'instance-swap' | 'slot';

export interface ComponentProperty {
  id: string;
  name: string;
  type: ComponentPropertyType;
  defaultValue: string;
  options?: string[]; // for variant properties
}

export interface DocCollaboratorAccess {
  id: string;
  email: string;
  name: string;
  role: 'editor' | 'viewer';
  color: string;
  invitedAt: number;
}

export type ConnectorAnchor = 'top' | 'right' | 'bottom' | 'left';

export interface ConnectorData {
  fromId?: string;
  fromAnchor?: ConnectorAnchor;
  toId?: string;
  toAnchor?: ConnectorAnchor;
  fromPoint?: { x: number; y: number };
  toPoint?: { x: number; y: number };
  routing: 'elbow' | 'curved' | 'straight';
  label?: string;
  arrowEnd?: boolean;
}

export type ToolType =
  | 'move'
  | 'scale'
  | 'frame'
  | 'section'
  | 'rect'
  | 'line'
  | 'arrow'
  | 'ellipse'
  | 'polygon'
  | 'star'
  | 'pen'
  | 'pencil'
  | 'connector'
  | 'text'
  | 'hand'
  | 'comment';

export type BlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn'
  | 'hard-light'
  | 'soft-light'
  | 'difference'
  | 'exclusion'
  | 'hue'
  | 'saturation'
  | 'color'
  | 'luminosity';

export type FillType = 'solid' | 'linear-gradient' | 'radial-gradient' | 'image';

export interface GradientStop {
  offset: number; // 0..1
  color: string;
  opacity: number; // 0..1
}

export interface Fill {
  id: string;
  type: FillType;
  visible: boolean;
  opacity: number; // 0..1
  color: string; // hex
  styleId?: string;
  gradientStops?: GradientStop[];
  gradientAngle?: number; // degrees
  imageSrc?: string; // data URL or path
  imageScaleMode?: 'cover' | 'contain' | 'fill';
}

export type StrokeAlign = 'inside' | 'center' | 'outside';
export type StrokeStyle = 'solid' | 'dashed' | 'dotted';
export type LineCapMarker =
  | 'none'
  | 'round'
  | 'square'
  | 'line-arrow'
  | 'triangle-arrow'
  | 'reversed-triangle'
  | 'circle-arrow'
  | 'diamond-arrow';

export interface Stroke {
  id: string;
  visible: boolean;
  color: string;
  opacity: number; // 0..1
  weight: number;
  align: StrokeAlign;
  style: StrokeStyle;
  styleId?: string;
  dashPattern?: string;
  individualSides?: boolean;
  sideWeights?: { top: number; right: number; bottom: number; left: number };
  cap?: 'butt' | 'round' | 'square';
  startCap?: LineCapMarker;
  endCap?: LineCapMarker;
  join?: 'miter' | 'round' | 'bevel';
}

export type EffectType = 'drop-shadow' | 'inner-shadow' | 'layer-blur' | 'background-blur';

export interface Effect {
  id: string;
  type: EffectType;
  visible: boolean;
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: string;
  opacity: number;
}

export interface LayoutGrid {
  id: string;
  type: 'columns' | 'rows' | 'grid';
  visible: boolean;
  color: string;
  opacity: number;
  count: number;
  size: number;
  gutter: number;
  margin: number;
}

export interface AutoLayout {
  enabled: boolean;
  direction: 'horizontal' | 'vertical';
  gap: number;
  paddingTop: number;
  paddingRight: number;
  paddingBottom: number;
  paddingLeft: number;
  alignItems: 'start' | 'center' | 'end';
  justifyContent: 'start' | 'center' | 'end' | 'space-between';
  wrap: boolean;
}

export interface Constraints {
  horizontal: 'left' | 'right' | 'left-right' | 'center' | 'scale';
  vertical: 'top' | 'bottom' | 'top-bottom' | 'center' | 'scale';
}

export interface VectorPoint {
  x: number; // relative to node x,y
  y: number;
  handleInX?: number;
  handleInY?: number;
  handleOutX?: number;
  handleOutY?: number;
}

export interface PrototypeInteraction {
  id: string;
  trigger: 'on-click' | 'on-hover' | 'after-delay';
  action: 'navigate' | 'back' | 'open-url';
  destinationId?: string;
  url?: string;
  transition: 'instant' | 'dissolve' | 'smart-animate' | 'slide-left' | 'slide-right' | 'slide-up' | 'slide-down';
  durationMs: number;
  delayMs?: number;
}

export interface ExportSetting {
  id: string;
  scale: 0.5 | 1 | 2 | 3 | 4;
  format: 'png' | 'jpg' | 'svg' | 'webp';
  suffix?: string;
}

export interface CanvasNode {
  id: string;
  parentId: string | null;
  pageId: string;
  type: NodeType;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // degrees
  flipH?: boolean;
  flipV?: boolean;
  opacity: number; // 0..1
  blendMode: BlendMode;
  visible: boolean;
  locked: boolean;
  isExpanded?: boolean;
  // Border radii
  cornerRadius: number;
  independentCorners?: boolean;
  cornerRadii?: [number, number, number, number]; // TL, TR, BR, BL
  // Frame properties
  clipContent?: boolean;
  autoLayout?: AutoLayout;
  layoutGrids?: LayoutGrid[];
  constraints?: Constraints;
  overflowScroll?: 'none' | 'vertical' | 'horizontal' | 'both';
  isFlowStart?: boolean;
  flowName?: string;
  // Appearance
  fills: Fill[];
  strokes: Stroke[];
  effects: Effect[];
  // Polygon / Star
  sides?: number;
  innerRadius?: number; // 0.1..0.9 for star
  // Text properties
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  fontStyle?: 'normal' | 'italic';
  lineHeight?: number; // multiplier e.g. 1.4
  letterSpacing?: number; // px
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  verticalAlign?: 'top' | 'middle' | 'bottom';
  textDecoration?: 'none' | 'underline' | 'line-through';
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  textDirection?: 'auto' | 'ltr' | 'rtl';
  // Vector properties
  vectorPoints?: VectorPoint[];
  closedPath?: boolean;
  // Component properties
  componentId?: string; // for instances
  componentProperties?: ComponentProperty[];
  exposedNestedInstances?: boolean;
  variantValues?: Record<string, string>;
  // Boolean & Mask & Dev status
  booleanOp?: BooleanOp;
  isMask?: boolean;
  readyForDev?: boolean;
  // Workflow Connector properties
  connector?: ConnectorData;
  // Prototype
  interactions?: PrototypeInteraction[];
  // Export
  exports?: ExportSetting[];
  // Layer ordering within same parent (ascending = back to front)
  order: number;
  updatedAt: number;
}

export interface Guide {
  id: string;
  pageId: string;
  axis: 'x' | 'y';
  position: number;
}

export interface CanvasComment {
  id: string;
  pageId: string;
  x: number;
  y: number;
  authorName: string;
  authorColor: string;
  text: string;
  createdAt: number;
  resolved: boolean;
  replies: {
    id: string;
    authorName: string;
    authorColor: string;
    text: string;
    createdAt: number;
  }[];
}

export interface ColorStyle {
  id: string;
  name: string;
  group?: string;
  color: string;
  opacity: number;
  description?: string;
}

export interface TextStyle {
  id: string;
  name: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  lineHeight: number;
  letterSpacing: number;
}

export interface DesignVariable {
  id: string;
  name: string;
  collection: string;
  type: 'color' | 'number' | 'string' | 'boolean';
  lightValue: string;
  darkValue: string;
}

export interface CommunityPlugin {
  id: string;
  name: string;
  publisher: string;
  description: string;
  category: string;
  iconUrl?: string;
  installCount?: string;
  likeCount?: string;
  communityUrl: string;
  source: 'figma-live' | 'catalog' | 'custom';
  actionKey?: 'lorem' | 'contrast' | 'rename' | 'gradient' | 'chart' | 'icons' | 'grid' | 'rtl' | 'script';
  scriptCode?: string;
}

export interface FigmaPage {
  id: string;
  name: string;
  backgroundColor: string;
  order: number;
}

export interface DocumentVersion {
  id: string;
  label: string;
  createdAt: number;
  authorName: string;
  snapshot: {
    pages: FigmaPage[];
    nodes: Record<string, CanvasNode>;
    guides: Guide[];
    colorStyles: ColorStyle[];
  };
}

export interface FigmaDocument {
  id: string;
  name: string;
  folder: 'drafts' | 'projects' | 'templates';
  starred: boolean;
  trashed: boolean;
  createdAt: number;
  updatedAt: number;
  lastEditedBy: string;
  pages: FigmaPage[];
  nodes: Record<string, CanvasNode>;
  guides: Guide[];
  comments: CanvasComment[];
  colorStyles: ColorStyle[];
  textStyles?: TextStyle[];
  variables?: DesignVariable[];
  versions: DocumentVersion[];
  sharedWith?: DocCollaboratorAccess[];
  generalAccess?: 'restricted' | 'anyone-view' | 'anyone-edit';
  colorProfile?: 'srgb' | 'display-p3';
  thumbnailDataUrl?: string | null;
  parentBranchOf?: string;
}

export interface CollaboratorPresence {
  clientId: string;
  name: string;
  email?: string;
  role?: 'owner' | 'editor' | 'viewer';
  color: string;
  pageId: string;
  cursorX: number;
  cursorY: number;
  panX?: number;
  panY?: number;
  zoom?: number;
  spotlight?: boolean;
  selectedIds: string[];
  activeTool: ToolType;
  lastSeen: number;
}

export type SyncStatus = 'synced' | 'syncing' | 'offline' | 'error';

export type ServerMessage =
  | { type: 'doc:init'; doc: FigmaDocument; presence: CollaboratorPresence[] }
  | { type: 'node:upsert'; docId: string; nodes: CanvasNode[]; senderId: string }
  | { type: 'node:delete'; docId: string; nodeIds: string[]; senderId: string }
  | { type: 'page:upsert'; docId: string; page: FigmaPage; senderId: string }
  | { type: 'page:delete'; docId: string; pageId: string; senderId: string }
  | { type: 'guide:upsert'; docId: string; guide: Guide; senderId: string }
  | { type: 'guide:delete'; docId: string; guideId: string; senderId: string }
  | { type: 'comment:upsert'; docId: string; comment: CanvasComment; senderId: string }
  | { type: 'comment:delete'; docId: string; commentId: string; senderId: string }
  | { type: 'style:upsert'; docId: string; style: ColorStyle; senderId: string }
  | { type: 'style:delete'; docId: string; styleId: string; senderId: string }
  | {
      type: 'doc:meta';
      docId: string;
      patch: Partial<
        Pick<
          FigmaDocument,
          'name' | 'starred' | 'trashed' | 'folder' | 'updatedAt' | 'lastEditedBy' | 'sharedWith' | 'generalAccess' | 'colorProfile' | 'thumbnailDataUrl'
        >
      >;
      senderId: string;
    }
  | { type: 'doc:replace'; docId: string; doc: FigmaDocument; senderId: string }
  | { type: 'presence:state'; presence: CollaboratorPresence[] }
  | { type: 'presence:update'; member: CollaboratorPresence }
  | { type: 'presence:leave'; clientId: string };
