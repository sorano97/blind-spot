import type { FieldChange } from '../domain/types';
import { Empty } from './ui';

export function DiffTable({ changes, emptyText = '差分はありません' }: { changes: FieldChange[]; emptyText?: string }) {
  if (changes.length === 0) return <Empty>{emptyText}</Empty>;
  return (
    <div className="overflow-hidden rounded-lg border border-line" data-testid="diff-table">
      <table className="w-full text-left text-sm">
        <thead className="bg-canvas text-xs text-sub">
          <tr>
            <th className="w-28 px-3 py-2 font-medium">項目</th>
            <th className="px-3 py-2 font-medium">変更前</th>
            <th className="px-3 py-2 font-medium">変更後</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {changes.map((c) => (
            <tr key={c.field} className="anim-fade-in align-top">
              <td className="px-3 py-2.5 text-xs font-semibold">{c.field}</td>
              <td className="px-3 py-2.5 text-sub">
                {c.before === null ? <em className="text-xs">（項目なし）</em> : <span className="line-through decoration-ng/50">{c.before}</span>}
              </td>
              <td className="px-3 py-2.5">
                {c.after === null ? <em className="text-xs text-ng">（削除）</em> : <HighlightAdded before={c.before ?? ''} after={c.after} />}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 「、」「・」区切りの要素単位で、追加された部分を強調する */
function HighlightAdded({ before, after }: { before: string; after: string }) {
  const sep = /([、・,，])/;
  const beforeSet = new Set(before.split(sep).map((x) => x.trim()));
  const parts = after.split(sep);
  return (
    <span>
      {parts.map((p, i) =>
        sep.test(p) || beforeSet.has(p.trim()) ? (
          <span key={i}>{p}</span>
        ) : (
          <mark key={i} className="rounded bg-ng/10 px-0.5 font-semibold text-ng">
            {p}
          </mark>
        ),
      )}
    </span>
  );
}
