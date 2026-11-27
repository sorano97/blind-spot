# BLIND SPOT.

**情報社会にも、安全運転支援を。**

第13回マイナビキャリア甲子園向けの、情報トレーサビリティ / Decision Recall のプロトタイプです。
元となる商品情報（根拠情報）が変わったとき、その情報を使っている媒体・資料・意思決定を自動で抽出し、訂正状況を管理します。

> 表示されるデータはすべて **架空の企業・商品（MARUGOTO FOODS / まるごとクッキー A）による検証用データ** です。

---

## 1. 起動手順

必要なもの：Node.js 20 以上

```bash
npm install
npm run dev        # → http://localhost:5173
```

| コマンド | 内容 |
|---|---|
| `npm run dev` | 開発サーバー起動 |
| `npm test` | ユニットテスト・必須テスト（34件） |
| `npm run build` | 本番ビルド（`dist/`） |
| `npm run preview` | ビルド結果の確認 |
| `npm run typecheck` | TypeScript の型チェック |

バックエンド・外部API・生成AI・認証は使いません。データはブラウザの localStorage に保存されます。

静的ホスティング（Vercel / Netlify など）に公開する場合は、すべてのパスを `index.html` に返す設定（SPA フォールバック）にしてください。

## 2. 技術構成

React 19 / TypeScript / Vite / Tailwind CSS v4 / Lucide React / React Flow（`@xyflow/react`）/ localStorage

ルーティングは依存を増やさないため、History API を使った小さな自作ルーター（`src/lib/router.tsx`）です。

## 3. デモの操作手順（約90秒）

事前に `/demo` で「デモデータを初期状態に戻す」を実行してください。

| STEP | 操作 | 見せるポイント |
|---|---|---|
| 1 | `/` ダッシュボード | 根拠情報1件・利用先8件・判断記録1件。KPIは実データから計算 |
| 2 | Evidence Passport →「まるごとクッキー A」 | 根拠情報と、それを使っている9つの利用先 |
| 3 | 「情報を編集」→「デモ用の変更を入力」 | 原材料・アレルゲンに「ごま」追加。新旧差分と **影響7件（利用先6＋判断記録1）** がリアルタイム表示 |
| 4 | 「承認・公開へ進む」→「承認して公開する」 | v1.1 公開、Decision Recall R-001 が発生 |
| 5 | 情報流通マップ | 影響あり（赤・点線）と影響なし（物流管理資料・バナーは薄く表示）の違い |
| 6 | 訂正対応画面で「通知」→ 各行「状況を更新」→ 対応確認済み | 更新確認率が 0% → 14% → … と変化 |
| 7 | Public Passport | 消費者側で最新の承認済み情報（v1.1）と訂正履歴 |

画面上部で役割（メーカー担当者 / 小売・情報利用者 / 消費者）を切り替えられます。

## 4. 画面構成

| URL | 画面 |
|---|---|
| `/` | ダッシュボード |
| `/evidence` | 根拠情報一覧（検索・新規登録） |
| `/evidence/:id` | Evidence Passport 詳細（現在の情報・利用先・バージョン差分・更新履歴） |
| `/evidence/:id/edit` | 根拠情報編集（差分と影響範囲のライブ表示、下書き保存、承認・公開） |
| `/network` | 情報流通マップ（React Flow） |
| `/usage` | 情報利用先一覧・登録（媒体・資料／意思決定記録） |
| `/recalls` | Decision Recall 一覧 |
| `/recalls/:id` | 訂正対応管理 |
| `/public/:id` | Public Passport（消費者向け・スマホ対応） |
| `/demo` | デモ手順・初期化・比較実験 |

## 5. 中核ロジック

すべて `src/domain/` にある純粋関数で、UI とテストが同じ関数を使います。

### 影響範囲の抽出（`impact.ts`）

次のすべてを満たす利用先だけを再確認対象にします。

1. 同じ Evidence ID を参照している
2. 参照している情報項目のうち、少なくとも1つが変更された（**項目単位で判定**）
3. 適用範囲（ロット・期間）が変更後バージョンと重なる
4. 変更後バージョンへの対応がまだ確認されていない

さらに、同一バージョンへの重複した訂正案件は作りません。

適用範囲の判定（`scope.ts`）：判断できる軸（ロット・期間）のどれかが重ならなければ対象外、すべて重なれば対象、どちらも分からなければ **「確認不能」として対象に含め、要確認と表示** します。

### バージョン管理（`actions.ts`）

- 下書き保存（`saveDraft`）では訂正案件を作りません
- 承認・公開（`approveAndPublish`）のときだけ新バージョンを作り、旧バージョンは `superseded` として残します（削除しない）
- 変更がない承認は拒否します

### 更新確認率（`metrics.ts`）

完了 ＝ 対応確認済み ＋ 対応不要（理由あり）。未通知〜対応中・対応状況不明は完了に含めません。
表示は「登録済み利用先における確認率」で、インターネット全体の更新率ではありません。

### 対応ステータス

未通知 / 通知済み / 受領確認済み / 対応中 / 対応確認済み / 対応状況不明 / 対応不要

- 対応確認済み：対応したバージョン・確認者・確認方法・変更内容が必須（確認日時は自動記録）
- 対応不要：理由と判断者が必須（メーカー担当者のみ選択可）
- 通知はアプリ内通知の模擬です。メール送信や外部サイトの自動確認・書き込みは行いません

## 6. データ構造

`src/domain/types.ts` に定義。仕様書12章の項目に、実装上必要な項目を少し追加しています。

| 型 | 主な項目 | 仕様からの追加 |
|---|---|---|
| Product | id, name, gtin, manufacturer | — |
| Evidence | id, productId, sourceName, sourceUrl, currentVersionId, createdAt | `contact`（消費者向け問い合わせ先）, `draftVersionId` |
| EvidenceVersion | id, evidenceId, versionNumber, fields, applicableLots, validFrom, validTo, status, changeReason, approvedBy, approvedAt, createdAt | status は `draft` / `approved` / `superseded` |
| Usage | id, name, type, url, owner, evidenceId, referencedVersionId, referencedFields, applicableLots, applicablePeriod, verificationStatus, lastVerifiedAt | applicableLots / applicablePeriod の `null` ＝「分からない」 |
| Decision | id, title, evidenceId, referencedVersionId, referencedFields, applicableLots, applicablePeriod, owner, status, createdAt | — |
| RecallEvent | id, evidenceId, previousVersionId, newVersionId, changedFields, affectedUsageIds, affectedDecisionIds, createdAt, status | changedFields は変更前後の値も保持 |
| RecallTask | id, recallEventId, targetId, targetType, status, assignedTo, targetVersionId, verifiedVersionId, verifiedBy, verifiedAt, verificationMethod, notes | `matchedFields`（影響を受けた項目）, `scopeMatch`, `updatedAt` |
| AuditLog | id, action, targetId, actor, timestamp, previousValue, newValue | — |
| AppNotification | アプリ内通知（模擬） | 追加 |
| Experiment | 比較実験の記録 | 追加 |

ID は `E-001`, `U-009`, `R-001` のように連番で採番します（`counters`）。
保存キーは `blind-spot:state:v1`。形式が合わないデータは初期デモデータに戻します。

## 7. 比較実験（`/demo`）

1. 手法（BLIND SPOT. / 手作業）と、正解データにする訂正案件を選んで「実験開始」
2. 参加者が「訂正が必要」と判断した対象にチェック（必要なら追加作業タイマーも使用）
3. 「実験終了」で、作業時間・正しく特定・見落とし・誤って特定・対応確認件数・追加作業時間を記録
4. 「CSV出力」（Excel で開けるよう BOM 付き UTF-8）

正解データは、選んだ訂正案件の影響範囲（BLIND SPOT. のルールで算出したもの）です。値はすべて実際の操作から計算し、架空の結果は生成しません。

## 8. ディレクトリ

```
src/
  domain/        型・差分・適用範囲・影響範囲・状態遷移・集計・初期データ・保存（UI非依存）
  store/         React の状態管理（localStorage 永続化・別タブ同期）
  lib/           ルーター・マップ用グラフ生成・表示用フォーマット
  components/    共通UI・情報流通マップ・差分表・レイアウト
  pages/         各画面
tests/           node:test によるテスト（必須テスト1〜15＋ユニットテスト）
docs/screenshots 検証時の画面キャプチャ
TEST_RESULTS.md  テスト実行結果
```

## 9. 今回実装していない機能

全SNSの自動監視、実在ECサイトへの自動書き込み、安全性の自動判定、ブロックチェーン、決済、企業向け認証、AIによる真偽判定、未登録の利用先の網羅的な検出（仕様書18章のとおり）。
P2 のうち QRコード生成・CSVインポートも未実装です（CSVは実験結果の出力のみ）。

## 10. 既知の制約

- 認証がないため、役割の切り替えは画面上の模擬です。
- データはブラウザごとに保存されます（端末・ブラウザ間では共有されません）。
- 影響範囲は「登録された利用先」についてのみ計算されます。
