import { CanvasNode, FigmaDocument, Fill, Stroke } from '../types/figma';

export function uid(prefix = 'n'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function solidFill(color: string, opacity = 1): Fill {
  return { id: uid('f'), type: 'solid', visible: true, opacity, color };
}

export function gradientFill(c1: string, c2: string, angle = 135, opacity = 1): Fill {
  return {
    id: uid('f'),
    type: 'linear-gradient',
    visible: true,
    opacity,
    color: c1,
    gradientAngle: angle,
    gradientStops: [
      { offset: 0, color: c1, opacity: 1 },
      { offset: 1, color: c2, opacity: 1 },
    ],
  };
}

export function makeStroke(color: string, weight = 1, align: 'inside' | 'center' | 'outside' = 'inside', opacity = 1): Stroke {
  return { id: uid('s'), visible: true, color, opacity, weight, align, style: 'solid' };
}

function baseNode(partial: Partial<CanvasNode> & Pick<CanvasNode, 'id' | 'pageId' | 'type' | 'name' | 'x' | 'y' | 'width' | 'height' | 'order'>): CanvasNode {
  return {
    parentId: null,
    rotation: 0,
    opacity: 1,
    blendMode: 'normal',
    visible: true,
    locked: false,
    isExpanded: true,
    cornerRadius: 0,
    fills: [],
    strokes: [],
    effects: [],
    updatedAt: Date.now(),
    ...partial,
  };
}

export function createBlankDocument(name = 'Untitled'): FigmaDocument {
  const now = Date.now();
  const pageId = uid('p');
  return {
    id: uid('doc'),
    name,
    folder: 'drafts',
    starred: false,
    trashed: false,
    createdAt: now,
    updatedAt: now,
    lastEditedBy: 'You',
    pages: [{ id: pageId, name: 'Page 1', backgroundColor: '#1e1e1e', order: 0 }],
    nodes: {},
    guides: [],
    comments: [],
    colorStyles: [
      { id: uid('cs'), name: 'Brand / Primary', color: '#0d99ff', opacity: 1 },
      { id: uid('cs'), name: 'Brand / Purple', color: '#9747ff', opacity: 1 },
      { id: uid('cs'), name: 'Neutral / Dark', color: '#18181b', opacity: 1 },
      { id: uid('cs'), name: 'Neutral / Muted', color: '#71717a', opacity: 1 },
      { id: uid('cs'), name: 'Semantic / Success', color: '#0acf83', opacity: 1 },
    ],
    versions: [],
  };
}

export function createStarterDocuments(): FigmaDocument[] {
  const now = Date.now();

  // DOC 1: Mobile Finance App (3 connected prototype screens!)
  const d1Id = 'doc_starter_mobile_kit';
  const d1p1 = 'p_d1_screens';
  const d1p2 = 'p_d1_components';
  const fHome = 'n_f_home';
  const fAnalytics = 'n_f_analytics';
  const fTransfer = 'n_f_transfer';
  const nodes1: Record<string, CanvasNode> = {};
  const add1 = (n: CanvasNode) => { nodes1[n.id] = n; };

  // Frame 1: Home Screen (iPhone 16 Pro 393x852)
  add1(baseNode({
    id: fHome, pageId: d1p1, type: 'frame', name: 'Home Screen',
    x: 80, y: 80, width: 393, height: 852, order: 0,
    cornerRadius: 44, clipContent: true, isFlowStart: true, flowName: 'Main App Flow',
    fills: [solidFill('#0f1115')],
    strokes: [makeStroke('#2d3139', 1.5, 'outside')],
    effects: [{ id: uid('e'), type: 'drop-shadow', visible: true, x: 0, y: 24, blur: 48, spread: 0, color: '#000000', opacity: 0.45 }],
  }));
  add1(baseNode({
    id: 'n_h_title', parentId: fHome, pageId: d1p1, type: 'text', name: 'Greeting',
    x: 24, y: 64, width: 220, height: 22, order: 0,
    text: 'Good morning, Sara', fontFamily: 'DM Sans', fontSize: 15, fontWeight: 500, lineHeight: 1.3,
    fills: [solidFill('#9ca3af')],
  }));
  add1(baseNode({
    id: 'n_h_name', parentId: fHome, pageId: d1p1, type: 'text', name: 'Total Balance Label',
    x: 24, y: 92, width: 280, height: 38, order: 1,
    text: '$48,290.50', fontFamily: 'Plus Jakarta Sans', fontSize: 34, fontWeight: 700, letterSpacing: -1, lineHeight: 1.15,
    fills: [solidFill('#ffffff')],
  }));
  add1(baseNode({
    id: 'n_h_avatar', parentId: fHome, pageId: d1p1, type: 'ellipse', name: 'Profile Avatar',
    x: 325, y: 68, width: 44, height: 44, order: 2,
    fills: [gradientFill('#a259ff', '#1abcfe', 135)],
    strokes: [makeStroke('#ffffff', 2, 'inside', 0.2)],
  }));
  // Card visual
  add1(baseNode({
    id: 'n_h_card', parentId: fHome, pageId: d1p1, type: 'frame', name: 'Debit Card',
    x: 24, y: 162, width: 345, height: 196, order: 3, cornerRadius: 24, clipContent: true,
    fills: [gradientFill('#1d4ed8', '#7c3aed', 130)],
    effects: [{ id: uid('e'), type: 'drop-shadow', visible: true, x: 0, y: 14, blur: 32, spread: 0, color: '#3b82f6', opacity: 0.28 }],
  }));
  add1(baseNode({
    id: 'n_h_card_orb', parentId: 'n_h_card', pageId: d1p1, type: 'ellipse', name: 'Glow Orb',
    x: 210, y: -60, width: 200, height: 200, order: 0,
    fills: [solidFill('#38bdf8', 0.35)],
    effects: [{ id: uid('e'), type: 'layer-blur', visible: true, x: 0, y: 0, blur: 40, spread: 0, color: '#38bdf8', opacity: 1 }],
  }));
  add1(baseNode({
    id: 'n_h_card_brand', parentId: 'n_h_card', pageId: d1p1, type: 'text', name: 'Card Title',
    x: 24, y: 24, width: 160, height: 24, order: 1,
    text: 'Pulse Platinum', fontFamily: 'Plus Jakarta Sans', fontSize: 16, fontWeight: 600,
    fills: [solidFill('#ffffff')],
  }));
  add1(baseNode({
    id: 'n_h_card_num', parentId: 'n_h_card', pageId: d1p1, type: 'text', name: 'Card Number',
    x: 24, y: 126, width: 240, height: 24, order: 2,
    text: '••••  ••••  ••••  4821', fontFamily: 'JetBrains Mono', fontSize: 16, fontWeight: 500, letterSpacing: 1,
    fills: [solidFill('#ffffff', 0.92)],
  }));
  add1(baseNode({
    id: 'n_h_card_exp', parentId: 'n_h_card', pageId: d1p1, type: 'text', name: 'Expiry',
    x: 24, y: 158, width: 120, height: 18, order: 3,
    text: 'EXP 09/29', fontFamily: 'JetBrains Mono', fontSize: 11, fontWeight: 500,
    fills: [solidFill('#dbeafe', 0.8)],
  }));
  // Action buttons
  add1(baseNode({
    id: 'n_h_btn_send', parentId: fHome, pageId: d1p1, type: 'frame', name: 'Send Button',
    x: 24, y: 382, width: 165, height: 52, order: 4, cornerRadius: 16,
    fills: [solidFill('#0d99ff')],
    interactions: [{ id: uid('i'), trigger: 'on-click', action: 'navigate', destinationId: fTransfer, transition: 'slide-left', durationMs: 320 }],
  }));
  add1(baseNode({
    id: 'n_h_btn_send_t', parentId: 'n_h_btn_send', pageId: d1p1, type: 'text', name: 'Send',
    x: 0, y: 16, width: 165, height: 22, order: 0,
    text: 'Send Money', fontFamily: 'DM Sans', fontSize: 15, fontWeight: 600, textAlign: 'center',
    fills: [solidFill('#ffffff')],
  }));
  add1(baseNode({
    id: 'n_h_btn_stats', parentId: fHome, pageId: d1p1, type: 'frame', name: 'Analytics Button',
    x: 204, y: 382, width: 165, height: 52, order: 5, cornerRadius: 16,
    fills: [solidFill('#1f242d')],
    strokes: [makeStroke('#333a47', 1, 'inside')],
    interactions: [{ id: uid('i'), trigger: 'on-click', action: 'navigate', destinationId: fAnalytics, transition: 'dissolve', durationMs: 280 }],
  }));
  add1(baseNode({
    id: 'n_h_btn_stats_t', parentId: 'n_h_btn_stats', pageId: d1p1, type: 'text', name: 'Analytics',
    x: 0, y: 16, width: 165, height: 22, order: 0,
    text: 'View Analytics', fontFamily: 'DM Sans', fontSize: 15, fontWeight: 600, textAlign: 'center',
    fills: [solidFill('#e5e7eb')],
  }));
  // Recent Activity Section
  add1(baseNode({
    id: 'n_h_sec', parentId: fHome, pageId: d1p1, type: 'text', name: 'Section Header',
    x: 24, y: 468, width: 200, height: 24, order: 6,
    text: 'Recent Activity', fontFamily: 'Plus Jakarta Sans', fontSize: 17, fontWeight: 600,
    fills: [solidFill('#f3f4f6')],
  }));
  const tx = [
    { name: 'Apple Store', sub: 'Today, 10:24 AM', amt: '-$1,299.00', color: '#f43f5e' },
    { name: 'Stripe Payout', sub: 'Yesterday', amt: '+$4,850.00', color: '#10b981' },
    { name: 'Blue Bottle Coffee', sub: 'Dec 26', amt: '-$14.50', color: '#f59e0b' },
    { name: 'Figma Pro Plan', sub: 'Dec 24', amt: '-$45.00', color: '#a259ff' },
  ];
  tx.forEach((item, idx) => {
    const rid = `n_h_tx_${idx}`;
    add1(baseNode({
      id: rid, parentId: fHome, pageId: d1p1, type: 'frame', name: `Tx: ${item.name}`,
      x: 24, y: 508 + idx * 72, width: 345, height: 60, order: 7 + idx, cornerRadius: 16,
      fills: [solidFill('#171a21')],
    }));
    add1(baseNode({
      id: `${rid}_dot`, parentId: rid, pageId: d1p1, type: 'rect', name: 'Icon',
      x: 12, y: 12, width: 36, height: 36, order: 0, cornerRadius: 10,
      fills: [solidFill(item.color, 0.2)],
    }));
    add1(baseNode({
      id: `${rid}_n`, parentId: rid, pageId: d1p1, type: 'text', name: 'Merchant',
      x: 60, y: 12, width: 170, height: 20, order: 1,
      text: item.name, fontFamily: 'DM Sans', fontSize: 14, fontWeight: 600,
      fills: [solidFill('#f9fafb')],
    }));
    add1(baseNode({
      id: `${rid}_s`, parentId: rid, pageId: d1p1, type: 'text', name: 'Date',
      x: 60, y: 32, width: 150, height: 16, order: 2,
      text: item.sub, fontFamily: 'DM Sans', fontSize: 12, fontWeight: 400,
      fills: [solidFill('#6b7280')],
    }));
    add1(baseNode({
      id: `${rid}_a`, parentId: rid, pageId: d1p1, type: 'text', name: 'Amount',
      x: 225, y: 20, width: 106, height: 20, order: 3,
      text: item.amt, fontFamily: 'JetBrains Mono', fontSize: 13, fontWeight: 600, textAlign: 'right',
      fills: [solidFill(item.amt.startsWith('+') ? '#10b981' : '#f3f4f6')],
    }));
  });

  // Frame 2: Analytics Screen
  add1(baseNode({
    id: fAnalytics, pageId: d1p1, type: 'frame', name: 'Analytics Screen',
    x: 560, y: 80, width: 393, height: 852, order: 1,
    cornerRadius: 44, clipContent: true,
    fills: [solidFill('#0f1115')],
    strokes: [makeStroke('#2d3139', 1.5, 'outside')],
    effects: [{ id: uid('e'), type: 'drop-shadow', visible: true, x: 0, y: 24, blur: 48, spread: 0, color: '#000000', opacity: 0.45 }],
  }));
  add1(baseNode({
    id: 'n_a_back', parentId: fAnalytics, pageId: d1p1, type: 'frame', name: 'Back Button',
    x: 24, y: 60, width: 82, height: 34, order: 0, cornerRadius: 10,
    fills: [solidFill('#1f242d')],
    interactions: [{ id: uid('i'), trigger: 'on-click', action: 'navigate', destinationId: fHome, transition: 'slide-right', durationMs: 280 }],
  }));
  add1(baseNode({
    id: 'n_a_back_t', parentId: 'n_a_back', pageId: d1p1, type: 'text', name: 'Back',
    x: 0, y: 8, width: 82, height: 18, order: 0,
    text: '← Back', fontFamily: 'DM Sans', fontSize: 13, fontWeight: 500, textAlign: 'center',
    fills: [solidFill('#e5e7eb')],
  }));
  add1(baseNode({
    id: 'n_a_head', parentId: fAnalytics, pageId: d1p1, type: 'text', name: 'Analytics Title',
    x: 24, y: 118, width: 300, height: 34, order: 1,
    text: 'Spending Overview', fontFamily: 'Plus Jakarta Sans', fontSize: 26, fontWeight: 700,
    fills: [solidFill('#ffffff')],
  }));
  add1(baseNode({
    id: 'n_a_chart', parentId: fAnalytics, pageId: d1p1, type: 'frame', name: 'Bar Chart Card',
    x: 24, y: 176, width: 345, height: 240, order: 2, cornerRadius: 22,
    fills: [solidFill('#171a21')], strokes: [makeStroke('#262c36', 1, 'inside')],
  }));
  const bars = [84, 128, 96, 162, 118, 174, 140];
  const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  bars.forEach((h, i) => {
    add1(baseNode({
      id: `n_a_bar_${i}`, parentId: 'n_a_chart', pageId: d1p1, type: 'rect', name: `Bar ${days[i]}`,
      x: 26 + i * 44, y: 196 - h, width: 28, height: h, order: i, cornerRadius: 8,
      fills: [i === 5 ? gradientFill('#0d99ff', '#38bdf8', 180) : solidFill('#2a3140')],
    }));
    add1(baseNode({
      id: `n_a_day_${i}`, parentId: 'n_a_chart', pageId: d1p1, type: 'text', name: `Day ${days[i]}`,
      x: 26 + i * 44, y: 206, width: 28, height: 16, order: 10 + i,
      text: days[i], fontFamily: 'JetBrains Mono', fontSize: 11, fontWeight: 500, textAlign: 'center',
      fills: [solidFill(i === 5 ? '#38bdf8' : '#6b7280')],
    }));
  });
  // Category summary cards
  const cats = [
    { label: 'Design Tools', val: '$420', pct: '32%', color: '#9747ff' },
    { label: 'Travel & Transit', val: '$1,180', pct: '48%', color: '#0d99ff' },
    { label: 'Dining Out', val: '$390', pct: '20%', color: '#0acf83' },
  ];
  cats.forEach((c, i) => {
    const cid = `n_a_cat_${i}`;
    add1(baseNode({
      id: cid, parentId: fAnalytics, pageId: d1p1, type: 'frame', name: c.label,
      x: 24, y: 444 + i * 86, width: 345, height: 72, order: 3 + i, cornerRadius: 18,
      fills: [solidFill('#171a21')],
    }));
    add1(baseNode({
      id: `${cid}_lbl`, parentId: cid, pageId: d1p1, type: 'text', name: 'Category',
      x: 18, y: 16, width: 180, height: 20, order: 0,
      text: c.label, fontFamily: 'DM Sans', fontSize: 15, fontWeight: 600,
      fills: [solidFill('#ffffff')],
    }));
    add1(baseNode({
      id: `${cid}_val`, parentId: cid, pageId: d1p1, type: 'text', name: 'Value',
      x: 240, y: 16, width: 88, height: 20, order: 1,
      text: c.val, fontFamily: 'JetBrains Mono', fontSize: 15, fontWeight: 600, textAlign: 'right',
      fills: [solidFill('#e5e7eb')],
    }));
    add1(baseNode({
      id: `${cid}_track`, parentId: cid, pageId: d1p1, type: 'rect', name: 'Track',
      x: 18, y: 48, width: 309, height: 6, order: 2, cornerRadius: 99,
      fills: [solidFill('#262c36')],
    }));
    add1(baseNode({
      id: `${cid}_fill`, parentId: cid, pageId: d1p1, type: 'rect', name: 'Progress',
      x: 18, y: 48, width: Math.round(309 * (parseInt(c.pct) / 100)), height: 6, order: 3, cornerRadius: 99,
      fills: [solidFill(c.color)],
    }));
  });

  // Frame 3: Quick Transfer Screen
  add1(baseNode({
    id: fTransfer, pageId: d1p1, type: 'frame', name: 'Quick Transfer',
    x: 1040, y: 80, width: 393, height: 852, order: 2,
    cornerRadius: 44, clipContent: true,
    fills: [solidFill('#0f1115')],
    strokes: [makeStroke('#2d3139', 1.5, 'outside')],
    effects: [{ id: uid('e'), type: 'drop-shadow', visible: true, x: 0, y: 24, blur: 48, spread: 0, color: '#000000', opacity: 0.45 }],
  }));
  add1(baseNode({
    id: 'n_t_back', parentId: fTransfer, pageId: d1p1, type: 'frame', name: 'Close Button',
    x: 24, y: 60, width: 82, height: 34, order: 0, cornerRadius: 10,
    fills: [solidFill('#1f242d')],
    interactions: [{ id: uid('i'), trigger: 'on-click', action: 'navigate', destinationId: fHome, transition: 'slide-right', durationMs: 280 }],
  }));
  add1(baseNode({
    id: 'n_t_back_t', parentId: 'n_t_back', pageId: d1p1, type: 'text', name: 'Close',
    x: 0, y: 8, width: 82, height: 18, order: 0,
    text: '← Home', fontFamily: 'DM Sans', fontSize: 13, fontWeight: 500, textAlign: 'center',
    fills: [solidFill('#e5e7eb')],
  }));
  add1(baseNode({
    id: 'n_t_title', parentId: fTransfer, pageId: d1p1, type: 'text', name: 'Title',
    x: 24, y: 118, width: 260, height: 34, order: 1,
    text: 'Send Money', fontFamily: 'Plus Jakarta Sans', fontSize: 26, fontWeight: 700,
    fills: [solidFill('#ffffff')],
  }));
  add1(baseNode({
    id: 'n_t_amt', parentId: fTransfer, pageId: d1p1, type: 'text', name: 'Amount Display',
    x: 24, y: 230, width: 345, height: 70, order: 2,
    text: '$1,250.00', fontFamily: 'Plus Jakarta Sans', fontSize: 52, fontWeight: 700, textAlign: 'center',
    fills: [solidFill('#ffffff')],
  }));
  add1(baseNode({
    id: 'n_t_note', parentId: fTransfer, pageId: d1p1, type: 'text', name: 'Recipient Note',
    x: 24, y: 312, width: 345, height: 22, order: 3,
    text: 'To: Ali Rahimi · Instant transfer', fontFamily: 'DM Sans', fontSize: 14, fontWeight: 500, textAlign: 'center',
    fills: [solidFill('#60a5fa')],
  }));
  add1(baseNode({
    id: 'n_t_confirm', parentId: fTransfer, pageId: d1p1, type: 'frame', name: 'Confirm Send',
    x: 24, y: 740, width: 345, height: 58, order: 4, cornerRadius: 18,
    fills: [solidFill('#0acf83')],
    interactions: [{ id: uid('i'), trigger: 'on-click', action: 'navigate', destinationId: fHome, transition: 'dissolve', durationMs: 260 }],
  }));
  add1(baseNode({
    id: 'n_t_confirm_t', parentId: 'n_t_confirm', pageId: d1p1, type: 'text', name: 'Confirm Label',
    x: 0, y: 18, width: 345, height: 24, order: 0,
    text: 'Confirm Transfer', fontFamily: 'Plus Jakarta Sans', fontSize: 16, fontWeight: 700, textAlign: 'center',
    fills: [solidFill('#052e16')],
  }));

  // Page 2: Reusable Components
  const compBtn = 'n_comp_btn';
  add1(baseNode({
    id: compBtn, pageId: d1p2, type: 'component', name: 'Button / Primary',
    x: 100, y: 100, width: 180, height: 48, order: 0, cornerRadius: 12,
    autoLayout: { enabled: true, direction: 'horizontal', gap: 8, paddingTop: 12, paddingRight: 24, paddingBottom: 12, paddingLeft: 24, alignItems: 'center', justifyContent: 'center', wrap: false },
    fills: [solidFill('#0d99ff')],
  }));
  add1(baseNode({
    id: 'n_comp_btn_t', parentId: compBtn, pageId: d1p2, type: 'text', name: 'Label',
    x: 24, y: 13, width: 132, height: 22, order: 0,
    text: 'Primary Action', fontFamily: 'DM Sans', fontSize: 15, fontWeight: 600, textAlign: 'center',
    fills: [solidFill('#ffffff')],
  }));
  const compCard = 'n_comp_card';
  add1(baseNode({
    id: compCard, pageId: d1p2, type: 'component', name: 'Card / Surface',
    x: 340, y: 100, width: 280, height: 160, order: 1, cornerRadius: 16,
    fills: [solidFill('#171a21')], strokes: [makeStroke('#2d3139', 1, 'inside')],
  }));
  add1(baseNode({
    id: 'n_comp_card_t', parentId: compCard, pageId: d1p2, type: 'text', name: 'Heading',
    x: 20, y: 20, width: 240, height: 24, order: 0,
    text: 'Card Title', fontFamily: 'Plus Jakarta Sans', fontSize: 18, fontWeight: 600,
    fills: [solidFill('#ffffff')],
  }));

  const doc1: FigmaDocument = {
    id: d1Id,
    name: 'Pulse Mobile Banking App',
    folder: 'drafts',
    starred: true,
    trashed: false,
    createdAt: now - 86400000 * 3,
    updatedAt: now - 1800000,
    lastEditedBy: 'You',
    pages: [
      { id: d1p1, name: 'App Screens', backgroundColor: '#1e1e1e', order: 0 },
      { id: d1p2, name: 'Components', backgroundColor: '#1e1e1e', order: 1 },
    ],
    nodes: nodes1,
    guides: [],
    comments: [
      {
        id: 'c_seed_1',
        pageId: d1p1,
        x: 410,
        y: 260,
        authorName: 'Mina',
        authorColor: '#a259ff',
        text: 'Love the card glow here. Click "Send Money" in Present mode to test the slide transition.',
        createdAt: now - 3600000,
        resolved: false,
        replies: [],
      },
    ],
    colorStyles: [
      { id: 'cs1', name: 'Brand / Blue', color: '#0d99ff', opacity: 1 },
      { id: 'cs2', name: 'Brand / Violet', color: '#7c3aed', opacity: 1 },
      { id: 'cs3', name: 'Surface / Canvas', color: '#0f1115', opacity: 1 },
      { id: 'cs4', name: 'Surface / Card', color: '#171a21', opacity: 1 },
      { id: 'cs5', name: 'Semantic / Green', color: '#0acf83', opacity: 1 },
    ],
    versions: [],
  };

  // DOC 2: SaaS Web Landing Page
  const d2Id = 'doc_starter_landing';
  const d2p1 = 'p_d2_web';
  const fWeb = 'n_f_web';
  const nodes2: Record<string, CanvasNode> = {};
  const add2 = (n: CanvasNode) => { nodes2[n.id] = n; };

  add2(baseNode({
    id: fWeb, pageId: d2p1, type: 'frame', name: 'Desktop — 1440',
    x: 60, y: 60, width: 1440, height: 900, order: 0, clipContent: true, isFlowStart: true, flowName: 'Marketing Site',
    fills: [solidFill('#ffffff')],
    effects: [{ id: uid('e'), type: 'drop-shadow', visible: true, x: 0, y: 20, blur: 40, spread: 0, color: '#000000', opacity: 0.28 }],
  }));
  add2(baseNode({
    id: 'n_w_logo', parentId: fWeb, pageId: d2p1, type: 'text', name: 'Brand',
    x: 80, y: 36, width: 140, height: 28, order: 0,
    text: 'Linearity', fontFamily: 'Plus Jakarta Sans', fontSize: 22, fontWeight: 800, letterSpacing: -0.5,
    fills: [solidFill('#09090b')],
  }));
  add2(baseNode({
    id: 'n_w_nav_cta', parentId: fWeb, pageId: d2p1, type: 'frame', name: 'Top CTA',
    x: 1220, y: 28, width: 140, height: 42, order: 1, cornerRadius: 10,
    fills: [solidFill('#09090b')],
  }));
  add2(baseNode({
    id: 'n_w_nav_cta_t', parentId: 'n_w_nav_cta', pageId: d2p1, type: 'text', name: 'Get Started',
    x: 0, y: 11, width: 140, height: 20, order: 0,
    text: 'Get Started', fontFamily: 'DM Sans', fontSize: 14, fontWeight: 600, textAlign: 'center',
    fills: [solidFill('#ffffff')],
  }));
  add2(baseNode({
    id: 'n_w_h1', parentId: fWeb, pageId: d2p1, type: 'text', name: 'Hero Headline',
    x: 80, y: 168, width: 680, height: 180, order: 2,
    text: 'Design systems built for speed and precision.', fontFamily: 'Plus Jakarta Sans', fontSize: 64, fontWeight: 800, letterSpacing: -2, lineHeight: 1.06,
    fills: [solidFill('#09090b')],
  }));
  add2(baseNode({
    id: 'n_w_sub', parentId: fWeb, pageId: d2p1, type: 'text', name: 'Hero Subcopy',
    x: 80, y: 380, width: 520, height: 64, order: 3,
    text: 'Collaborate in real time online, or keep shipping smoothly offline from your local workspace.', fontFamily: 'DM Sans', fontSize: 19, fontWeight: 400, lineHeight: 1.55,
    fills: [solidFill('#52525b')],
  }));
  add2(baseNode({
    id: 'n_w_cta', parentId: fWeb, pageId: d2p1, type: 'frame', name: 'Primary Button',
    x: 80, y: 476, width: 196, height: 54, order: 4, cornerRadius: 12,
    fills: [solidFill('#0d99ff')],
  }));
  add2(baseNode({
    id: 'n_w_cta_t', parentId: 'n_w_cta', pageId: d2p1, type: 'text', name: 'Start Designing',
    x: 0, y: 16, width: 196, height: 22, order: 0,
    text: 'Start Designing →', fontFamily: 'DM Sans', fontSize: 15, fontWeight: 600, textAlign: 'center',
    fills: [solidFill('#ffffff')],
  }));
  add2(baseNode({
    id: 'n_w_hero_box', parentId: fWeb, pageId: d2p1, type: 'frame', name: 'Hero Preview Panel',
    x: 820, y: 140, width: 540, height: 520, order: 5, cornerRadius: 28, clipContent: true,
    fills: [gradientFill('#18181b', '#27272a', 145)],
    effects: [{ id: uid('e'), type: 'drop-shadow', visible: true, x: 0, y: 30, blur: 60, spread: 0, color: '#000000', opacity: 0.2 }],
  }));
  add2(baseNode({
    id: 'n_w_shape1', parentId: 'n_w_hero_box', pageId: d2p1, type: 'ellipse', name: 'Blue Accent',
    x: 120, y: 100, width: 220, height: 220, order: 0,
    fills: [gradientFill('#1abcfe', '#0d99ff', 135)],
  }));
  add2(baseNode({
    id: 'n_w_shape2', parentId: 'n_w_hero_box', pageId: d2p1, type: 'star', name: 'Vector Star',
    x: 260, y: 240, width: 160, height: 160, order: 1, sides: 5, innerRadius: 0.45,
    fills: [gradientFill('#a259ff', '#ff7262', 120)],
  }));
  add2(baseNode({
    id: 'n_w_fa', parentId: fWeb, pageId: d2p1, type: 'text', name: 'Persian Sample Text',
    x: 80, y: 580, width: 520, height: 40, order: 6,
    text: 'پشتیبانی کامل از تایپوگرافی فارسی و چیدمان راست‌به‌چپ', fontFamily: 'Vazirmatn', fontSize: 18, fontWeight: 500, textAlign: 'right', textDirection: 'rtl',
    fills: [solidFill('#71717a')],
  }));

  const doc2: FigmaDocument = {
    id: d2Id,
    name: 'Linearity Web Landing Page',
    folder: 'drafts',
    starred: false,
    trashed: false,
    createdAt: now - 86400000 * 6,
    updatedAt: now - 86400000,
    lastEditedBy: 'You',
    pages: [{ id: d2p1, name: 'Desktop', backgroundColor: '#1e1e1e', order: 0 }],
    nodes: nodes2,
    guides: [],
    comments: [],
    colorStyles: [
      { id: 'cs_w1', name: 'Ink / 950', color: '#09090b', opacity: 1 },
      { id: 'cs_w2', name: 'Ink / 500', color: '#71717a', opacity: 1 },
      { id: 'cs_w3', name: 'Accent / Blue', color: '#0d99ff', opacity: 1 },
    ],
    versions: [],
  };

  return [doc1, doc2];
}
