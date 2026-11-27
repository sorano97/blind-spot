// ==========================================================
// 初期デモデータ（仕様書 14章）
// すべて架空の企業・商品・担当者による検証用データです。
// ==========================================================
import type { AppState, Fields, MediaType, Usage } from './types';

export const SCHEMA_VERSION = 1;
export const DEMO_NOW = '2026-11-01T09:00:00.000+09:00';

export const DEMO_FIELDS_V1: Fields = {
  商品名: 'まるごとクッキー A',
  内容量: '12枚（1枚あたり約8g）',
  原材料: '小麦粉（国内製造）、砂糖、バター、鶏卵、アーモンド、食塩',
  アレルゲン: '小麦・卵・乳成分・アーモンド',
  保存方法: '直射日光・高温多湿を避けて保存してください',
  商品説明: 'バターの香りとアーモンドの食感を楽しめる、素朴な焼き菓子です。',
};

/** デモシナリオ STEP 3 で入力する変更（架空） */
export const DEMO_CHANGE = {
  fields: {
    ...DEMO_FIELDS_V1,
    原材料: '小麦粉（国内製造）、砂糖、バター、鶏卵、アーモンド、ごま、食塩',
    アレルゲン: '小麦・卵・乳成分・アーモンド・ごま',
  } as Fields,
  changeReason: '【架空】風味改良のため、原材料にごまを追加する仕様変更',
};

const usage = (
  n: number,
  name: string,
  type: MediaType,
  owner: string,
  referencedFields: string[],
  url = '',
): Usage => ({
  id: `U-${String(n).padStart(3, '0')}`,
  name,
  type,
  url,
  owner,
  evidenceId: 'E-001',
  referencedVersionId: 'V-001',
  referencedFields,
  applicableLots: ['DEMO-001'],
  applicablePeriod: null,
  verificationStatus: 'verified',
  lastVerifiedAt: DEMO_NOW,
});

export function createSeedState(): AppState {
  return {
    schemaVersion: SCHEMA_VERSION,
    products: [
      { id: 'P-001', name: 'まるごとクッキー A', gtin: '0000000000017（デモ用の架空番号）', manufacturer: 'MARUGOTO FOODS（架空）' },
    ],
    evidences: [
      {
        id: 'E-001',
        productId: 'P-001',
        sourceName: 'MARUGOTO FOODS 品質保証部（架空）',
        sourceUrl: 'https://example.com/marugoto-foods/cookie-a',
        contact: 'MARUGOTO FOODS お客様窓口（架空・デモ用）',
        currentVersionId: 'V-001',
        draftVersionId: null,
        createdAt: DEMO_NOW,
      },
    ],
    versions: [
      {
        id: 'V-001',
        evidenceId: 'E-001',
        versionNumber: '1.0',
        fields: { ...DEMO_FIELDS_V1 },
        applicableLots: ['DEMO-001'],
        validFrom: '2026-10-01',
        validTo: null,
        status: 'approved',
        changeReason: '初回登録',
        approvedBy: '品質保証部 担当者A（架空）',
        approvedAt: DEMO_NOW,
        createdAt: DEMO_NOW,
      },
    ],
    usages: [
      usage(1, 'メーカー公式EC', 'メーカー公式サイト', 'MARUGOTO FOODS EC担当（架空）', ['原材料', 'アレルゲン'], 'https://example.com/shop/cookie-a'),
      usage(2, '小売店A 商品ページ', 'ECサイト', '小売店A 商品登録担当（架空）', ['原材料', '内容量'], 'https://example.com/retail-a/item/001'),
      usage(3, '小売店B 商品ページ', 'ECサイト', '小売店B 商品登録担当（架空）', ['アレルゲン'], 'https://example.com/retail-b/item/001'),
      usage(4, '商品FAQ', 'FAQ', 'MARUGOTO FOODS お客様窓口（架空）', ['アレルゲン', '保存方法'], 'https://example.com/marugoto-foods/faq'),
      usage(5, '商品紹介資料', '商品紹介資料', 'MARUGOTO FOODS 営業部（架空）', ['原材料']),
      usage(6, 'SNS投稿', 'SNS', 'MARUGOTO FOODS 広報（架空）', ['原材料', '商品説明'], 'https://example.com/sns/post/001'),
      usage(7, '物流管理資料', 'その他', 'MARUGOTO FOODS 物流部（架空）', ['内容量']),
      usage(8, '商品紹介用バナー', 'その他', 'MARUGOTO FOODS 広報（架空）', ['商品名', '商品説明']),
    ],
    decisions: [
      {
        id: 'D-001',
        title: '消費者向け説明方針',
        evidenceId: 'E-001',
        referencedVersionId: 'V-001',
        referencedFields: ['原材料', 'アレルゲン'],
        applicableLots: ['DEMO-001'],
        applicablePeriod: null,
        owner: 'MARUGOTO FOODS お客様窓口（架空）',
        status: 'verified',
        createdAt: DEMO_NOW,
      },
    ],
    recallEvents: [],
    recallTasks: [],
    auditLogs: [
      {
        id: 'L-0001',
        action: 'デモデータを初期化',
        targetId: 'E-001',
        actor: 'システム',
        timestamp: DEMO_NOW,
        previousValue: null,
        newValue: '架空の検証用データ',
      },
    ],
    notifications: [],
    experiments: [],
    counters: { P: 1, E: 1, V: 1, U: 8, D: 1, L: 1 },
  };
}
