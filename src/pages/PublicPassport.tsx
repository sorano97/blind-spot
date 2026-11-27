import { ArrowLeft, Clock, History, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { RoleSwitcher } from '../components/Layout';
import { Badge, Select } from '../components/ui';
import { getPublicPassport } from '../domain/public';
import { fmtDate, fmtDateTime } from '../lib/format';
import { Link } from '../lib/router';
import { useStore } from '../store/StoreContext';

/** 消費者向け商品情報確認ページ（スマートフォン対応） */
export default function PublicPassport({ id }: { id: string }) {
  const { state, role } = useStore();
  const [lot, setLot] = useState<string>('');
  const p = getPublicPassport(state, id, lot || null);

  return (
    <div className="min-h-full bg-canvas">
      <header className="border-b border-line bg-card">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <div>
            <div className="text-sm font-bold">BLIND SPOT. <span className="font-normal text-sub">Public Passport</span></div>
          </div>
          {role !== 'consumer' ? (
            <Link to={`/evidence/${id}`} className="inline-flex items-center gap-1 text-xs text-sub hover:text-ink">
              <ArrowLeft size={13} /> 管理画面へ
            </Link>
          ) : (
            <div className="hidden sm:block"><RoleSwitcher /></div>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-4 pb-16 pt-5">
        <div className="rounded-lg border border-warn/40 bg-warn/10 px-4 py-2.5 text-xs leading-relaxed" data-testid="demo-disclaimer">
          これは<strong>架空商品によるデモ</strong>です。実在の商品・企業の情報ではありません。このページは情報の発信元と更新履歴を示すもので、商品の安全性を保証するものではありません。
        </div>

        {!p ? (
          <div className="py-20 text-center text-sm text-sub">指定された商品情報は見つかりませんでした。</div>
        ) : (
          <>
            <section className="mt-5 rounded-xl border border-line bg-card p-5">
              <div className="text-xs text-sub">{p.manufacturer}</div>
              <h1 className="mt-1 text-xl font-semibold" data-testid="public-product-name">{p.productName}</h1>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-xs text-sub">情報の発信元</dt>
                  <dd className="mt-0.5">{p.sourceName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-sub">最終確認日時</dt>
                  <dd className="mt-0.5">{fmtDateTime(p.lastCheckedAt)}</dd>
                </div>
              </dl>
            </section>

            {p.pendingNotice && (
              <section className="anim-fade-in mt-4 flex gap-3 rounded-xl border border-line bg-card p-4" data-testid="pending-notice">
                <Clock size={16} className="mt-0.5 shrink-0 text-warn" />
                <div className="text-sm">
                  <div className="font-semibold">確認中の事項</div>
                  <p className="mt-1 text-xs leading-relaxed text-sub">
                    {fmtDate(p.pendingNotice.since)} に「{p.pendingNotice.changedFieldNames.join('・')}」の情報が更新されました。
                    販売店などの表示が更新されるまで時間がかかる場合があります。お手元の商品の表示もあわせてご確認ください。
                  </p>
                </div>
              </section>
            )}

            <section className="mt-4 rounded-xl border border-line bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold">公開された商品情報</h2>
                {p.lots.length > 1 && (
                  <Select className="w-auto text-xs" value={lot} onChange={(e) => setLot(e.target.value)} aria-label="対象ロット">
                    <option value="">最新の承認済み情報</option>
                    {p.lots.map((l) => <option key={l} value={l}>ロット {l} の情報</option>)}
                  </Select>
                )}
              </div>
              {p.shown ? (
                <>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-sub">
                    <Badge tone={p.shown.isCurrent ? 'ok' : 'gray'}>
                      {p.shown.isCurrent ? '現在の承認済み' : '過去の承認済み'} v{p.shown.versionNumber}
                    </Badge>
                    <span>対象ロット：{p.shown.applicableLots.join(', ') || '—'}</span>
                    <span>適用期間：{fmtDate(p.shown.validFrom)}〜{p.shown.validTo ? fmtDate(p.shown.validTo) : ''}</span>
                  </div>
                  <dl className="mt-4 divide-y divide-line" data-testid="public-fields">
                    {Object.entries(p.shown.fields).map(([k, v]) => (
                      <div key={k} className="grid grid-cols-[96px_1fr] gap-3 py-2.5 text-sm">
                        <dt className="text-xs text-sub">{k}</dt>
                        <dd className="break-words">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-3 text-[11px] text-sub">承認日時：{fmtDateTime(p.shown.approvedAt)}</p>
                </>
              ) : (
                <p className="mt-3 text-sm text-sub">このロットに対応する承認済み情報はありません。</p>
              )}
            </section>

            <section className="mt-4 rounded-xl border border-line bg-card p-5">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold"><History size={15} /> 訂正履歴</h2>
              <ol className="mt-3 space-y-4 border-l border-line pl-4" data-testid="public-history">
                {p.history.map((h) => (
                  <li key={h.versionNumber} className="relative">
                    <span className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ${h.isCurrent ? 'bg-ok' : 'bg-line'}`} />
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-semibold">v{h.versionNumber}</span>
                      <span className="text-xs text-sub">{fmtDate(h.approvedAt)}</span>
                      {h.isCurrent && <Badge tone="ok">現在</Badge>}
                    </div>
                    <div className="mt-1 text-xs text-sub">
                      {h.changedFieldNames.length > 0 ? `変更された項目：${h.changedFieldNames.join('・')}` : '初回公開'}
                      {' ・ '}対象ロット：{h.applicableLots.join(', ')}
                    </div>
                    {h.changedFieldNames.length > 0 && <div className="mt-1 text-sm">{h.changeReason}</div>}
                  </li>
                ))}
              </ol>
            </section>

            <section className="mt-4 flex gap-3 rounded-xl border border-line bg-card p-5">
              <MessageCircle size={16} className="mt-0.5 shrink-0 text-sub" />
              <div className="text-sm">
                <div className="font-semibold">発信元への問い合わせ先</div>
                <p className="mt-1 text-sub">{p.contact || '—'}</p>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
