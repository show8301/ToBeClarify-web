import { blockNames } from "@/components/weekly/presentation";
import type { EventBlock, EventLine } from "@/components/weekly/types";
import { AdminButton, AdminDragList, AdminField, newId } from "../shared/AdminShared.jsx";

type BlockProps = { blocks: EventBlock[]; change: (blocks: EventBlock[]) => void };

function line(): EventLine {
  return { id: newId(), text: "", label: "" };
}

function move<T>(items: T[], index: number, step: number) {
  const result = items.slice();
  result.splice(index + step, 0, ...result.splice(index, 1));
  return result;
}

export function BlockEditor({ blocks, change }: BlockProps) {
  function add(kind: EventBlock["kind"]) {
    change([...blocks, { id: newId(), title: blockNames[kind], kind, lines: [line()] }]);
  }
  function edit(block: EventBlock, patch: Partial<EventBlock>) {
    change(blocks.map((row) => row.id === block.id ? { ...row, ...patch } : row));
  }
  const kinds: EventBlock["kind"][] = ["rules", "prizes", "bonus", "text"];
  return (
    <div className="event-builder">
      <div className="event-tools">
        {kinds.map((kind) => (
          <AdminButton key={kind} variant="secondary" disabled={blocks.length >= 24} onClick={() => add(kind)}>
            ＋ {blockNames[kind]}
          </AdminButton>
        ))}
      </div>
      <AdminDragList items={blocks} onReorder={change} onItemClick={undefined} emptyText="選擇上方類型，加入第一個內容區塊。"
        renderItem={(block: EventBlock) => {
          const index = blocks.indexOf(block);
          const lines = (next: EventLine[]) => edit(block, { lines: next });
          return (
            <div className="event-block">
              <div className="event-tools">
                <strong>{index + 1} · {blockNames[block.kind]}</strong>
                <AdminButton variant="ghost" disabled={!index} onClick={() => change(move(blocks, index, -1))}>上移</AdminButton>
                <AdminButton variant="ghost" disabled={index + 1 === blocks.length} onClick={() => change(move(blocks, index, 1))}>下移</AdminButton>
                <AdminButton variant="danger" onClick={() => change(blocks.filter((b) => b !== block))}>移除區塊</AdminButton>
              </div>
              <AdminField label="區塊標題">
                <input maxLength={100} value={block.title} onChange={(e) => edit(block, { title: e.target.value })} />
              </AdminField>
              {block.lines.map((row, i) => {
                const update = (patch: Partial<EventLine>) => lines(block.lines.map((l) => l === row ? { ...l, ...patch } : l));
                return (
                  <div key={row.id} className="event-line">
                    {block.kind === "prizes" && (
                      <AdminField label="獎項">
                        <input placeholder={`第 ${i + 1} 名`} value={row.label} maxLength={100} onChange={(e) => update({ label: e.target.value })} />
                      </AdminField>
                    )}
                    <AdminField label={block.kind === "prizes" ? "獎品（每行一項）" : `內容 ${i + 1}`}>
                      <textarea rows={2} maxLength={2000} value={row.text} onChange={(e) => update({ text: e.target.value })} />
                    </AdminField>
                    <div className="event-tools">
                      <AdminButton variant="ghost" disabled={!i} onClick={() => lines(move(block.lines, i, -1))}>上移</AdminButton>
                      <AdminButton variant="ghost" disabled={i + 1 === block.lines.length} onClick={() => lines(move(block.lines, i, 1))}>下移</AdminButton>
                      <AdminButton variant="ghost" onClick={() => lines(block.lines.filter((l) => l !== row))}>移除</AdminButton>
                    </div>
                  </div>
                );
              })}
              <AdminButton variant="secondary" disabled={block.lines.length >= 40} onClick={() => lines([...block.lines, line()])}>＋ 新增一項</AdminButton>
            </div>
          );
        }}
      />
    </div>
  );
}
