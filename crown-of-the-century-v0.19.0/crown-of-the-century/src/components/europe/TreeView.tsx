import React, { useMemo } from 'react';

// HoI4 tarzı ağaç: sütunlar (yıl ya da kademe), satırlar (dallar), kartlar ve önkoşul çizgileri.
export type TreeNodeStatus = 'done' | 'active' | 'available' | 'locked';

export interface TreeNode {
  id: string;
  title: string;
  sub: string; // kart altındaki kısa satır (yıl · maliyet)
  col: number; // sütun indeksi
  lane: string;
  status: TreeNodeStatus;
  prereqs: string[];
  tip: string; // açıklama kutusu metni
  badge?: string; // ör. kültüre özgü işareti
  order?: number; // aynı sütunda dizilme sırası
}

interface TreeViewProps {
  nodes: TreeNode[];
  lanes: string[];
  columns: string[]; // sütun başlıkları
  onSelect: (id: string) => void;
  colWidth?: number;
}

const NODE_W = 150;
const NODE_H = 60;
const V_GAP = 8;
const LANE_PAD = 14;
const LABEL_W = 118;
const HEADER_H = 26;

const STATUS_STYLE: Record<TreeNodeStatus, string> = {
  done: 'bg-[#D4E3DB] border-[#4F7A3E] text-[#337048]',
  active: 'bg-[#F1E3BE] border-[#B8862F] text-[#836921] ring-1 ring-[#B8862F]',
  available: 'bg-[#E8DCBD] border-[#A88A5C] text-[#2F2117] hover:border-[#8E2B1E] hover:bg-[#E2D3AE] cursor-pointer',
  locked: 'bg-[#E8DCBD] border-[#BFA77E] text-[#5E4C38] opacity-70',
};

export const TreeView: React.FC<TreeViewProps> = ({ nodes, lanes, columns, onSelect, colWidth = 172 }) => {
  const layout = useMemo(() => {
    // Her dalda aynı sütuna düşen kartlar alt alta dizilir
    const pos = new Map<string, { x: number; y: number }>();
    const laneTop: Record<string, number> = {};
    const laneHeight: Record<string, number> = {};
    let y = HEADER_H + 6;
    for (const lane of lanes) {
      const inLane = nodes.filter((n) => n.lane === lane);
      const stacks = new Map<number, number>();
      let maxStack = 1;
      // Aynı sütunda veri sırası korunur (teknolojilerde yıla göre)
      for (const n of [...inLane].sort((a, b) => a.col - b.col || (a.order ?? 0) - (b.order ?? 0))) {
        const k = stacks.get(n.col) ?? 0;
        stacks.set(n.col, k + 1);
        maxStack = Math.max(maxStack, k + 1);
        pos.set(n.id, { x: LABEL_W + n.col * colWidth + 10, y: y + LANE_PAD / 2 + k * (NODE_H + V_GAP) });
      }
      laneTop[lane] = y;
      laneHeight[lane] = maxStack * (NODE_H + V_GAP) + LANE_PAD;
      y += laneHeight[lane];
    }
    return { pos, laneTop, laneHeight, height: y + 8, width: LABEL_W + columns.length * colWidth + 20 };
  }, [nodes, lanes, columns.length, colWidth]);

  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  return (
    <div className="overflow-auto border border-[#B89C6E] rounded-lg bg-[#E4D7B5]" style={{ maxHeight: '70vh' }}>
      <div className="relative" style={{ width: layout.width, height: layout.height }}>
        {/* Sütun başlıkları ve dikey ızgara */}
        {columns.map((c, i) => (
          <div
            key={c}
            className="absolute top-0 text-[10.5px] font-mono font-semibold text-[#87590F] border-l border-[#CDB78C]"
            style={{ left: LABEL_W + i * colWidth, width: colWidth, height: layout.height, paddingLeft: 8, paddingTop: 6 }}
          >
            {c}
          </div>
        ))}
        {/* Dal bantları */}
        {lanes.map((lane, i) => (
          <div
            key={lane}
            className={`absolute left-0 right-0 border-t border-[#CDB78C] ${i % 2 === 0 ? 'bg-[#EADFC2]/60' : ''}`}
            style={{ top: layout.laneTop[lane], height: layout.laneHeight[lane] }}
          >
            <div
              className="sticky left-0 h-full flex items-center px-2 text-[11px] font-semibold text-[#8E2B1E] bg-[#E6D9B8]/95 border-r border-[#B89C6E] leading-tight"
              style={{ width: LABEL_W }}
            >
              {lane}
            </div>
          </div>
        ))}
        {/* Önkoşul çizgileri */}
        <svg className="absolute inset-0 pointer-events-none" width={layout.width} height={layout.height}>
          {nodes.flatMap((n) =>
            n.prereqs
              .filter((p) => layout.pos.has(p))
              .map((p) => {
                const a = layout.pos.get(p)!;
                const b = layout.pos.get(n.id)!;
                const x1 = a.x + NODE_W;
                const y1 = a.y + NODE_H / 2;
                const x2 = b.x;
                const y2 = b.y + NODE_H / 2;
                const mid = x1 + Math.max(14, (x2 - x1) / 2);
                const done = byId.get(p)?.status === 'done';
                return (
                  <path
                    key={`${p}->${n.id}`}
                    d={x2 > x1 + 4 ? `M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}` : `M${a.x + NODE_W / 2},${a.y + NODE_H} L${b.x + NODE_W / 2},${b.y}`}
                    fill="none"
                    stroke={done ? '#4F7A3E' : '#A88A5C'}
                    strokeWidth={done ? 1.8 : 1.2}
                    strokeDasharray={done ? undefined : '4 3'}
                  />
                );
              })
          )}
        </svg>
        {/* Kartlar */}
        {nodes.map((n) => {
          const p = layout.pos.get(n.id);
          if (!p) return null;
          return (
            <button
              key={n.id}
              data-tip={n.tip}
              onClick={() => n.status === 'available' && onSelect(n.id)}
              className={`absolute text-left rounded-md border px-2 py-1 transition-colors ${STATUS_STYLE[n.status]}`}
              style={{ left: p.x, top: p.y, width: NODE_W, height: NODE_H }}
            >
              <div className="text-[10.5px] font-semibold leading-[1.2] line-clamp-2 pr-0.5">
                {n.badge && <span className="text-[#2C5A8E] mr-0.5">{n.badge}</span>}
                {n.title}
              </div>
              <div className="absolute bottom-1 left-2 right-2 text-[9.5px] font-mono tabular-nums opacity-80 truncate">{n.sub}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
