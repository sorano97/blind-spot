import { Link } from '../lib/router';

export default function NotFound() {
  return (
    <div className="py-24 text-center">
      <div className="text-sm text-sub">ページまたはデータが見つかりませんでした。</div>
      <Link to="/" className="mt-4 inline-block text-sm underline">ダッシュボードへ戻る</Link>
    </div>
  );
}
