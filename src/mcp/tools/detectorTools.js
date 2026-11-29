// mcp/tools/detectorTools.js
const COORD = '^-?\\d+(\\.\\d+)?\\s+-?\\d+(\\.\\d+)?\\s+-?\\d+(\\.\\d+)?$';

// 曲線の1次元検出器（curve、POKER 2.3.5 以降）。grid の代わりに書く（v1.19.0）
export const CURVE_SCHEMA = {
  type: 'object',
  description: '曲線の1次元検出器（POKER 2.3.5 以降。grid の代わりに書く）。最初の点は origin。' +
    'arc：origin を、center を通る axis のまわりに angle（入力の unit の角度。axis に対して右ねじの向きが正。1 回転以内）だけ回す円弧で、' +
    'number 点を角度で等間隔に置く。線量のグラフの横軸は始点からの角度。360 度で円周（最後の点は始点と同じ）。' +
    'polyline：origin から through の点を順に結ぶ折れ線。number は整数 1 つ（折れ線全体を長さで等間隔）か、区間ごとの整数の並び' +
    '（各区間を grid の edge と同じく等分し、角の点が必ず入る。並びの長さは区間の数）。' +
    'spline：origin と through の点を通る滑らかな曲線（向心カットマル・ロム）。number 点を曲線に沿って等間隔に置く。' +
    'points：origin と through の点をそのまま使う（number は書かない）。polyline・spline・points のグラフの横軸は曲線に沿った長さ。' +
    'coordinates：absolute（既定）は center・through を座標で、relative は origin からのベクトルで書く。axis は向きだけ。' +
    'transform は点ごとに掛かる。点は 1000 個まで。',
  properties: {
    type: { type: 'string', enum: ['arc', 'polyline', 'spline', 'points'], description: '曲線の種類' },
    coordinates: { type: 'string', enum: ['absolute', 'relative'], description: 'center・through の書き方（既定 absolute）' },
    center: { type: 'string', description: 'arc：回転の中心（x y z形式）', pattern: COORD },
    axis: { type: 'string', description: 'arc：回転の軸の向き（x y z形式）', pattern: COORD },
    angle: { type: 'number', description: 'arc：始点から終点までの角度（入力の unit の角度。0 でなく 1 回転以内）' },
    through: {
      type: 'array', minItems: 1, maxItems: 999,
      description: 'polyline・spline・points：origin の後に通る点（x y z形式）',
      items: { type: 'string', pattern: COORD }
    },
    number: {
      description: '点の数（両端を含む、2〜1000）。arc・spline は整数 1 つ。polyline は整数 1 つか区間ごとの並び。points には書かない',
      oneOf: [
        { type: 'integer', minimum: 2, maximum: 1000 },
        { type: 'array', minItems: 1, items: { type: 'integer', minimum: 2, maximum: 1000 } }
      ]
    }
  },
  required: ['type'],
  additionalProperties: false
};

// 曲線を押し出した面（extrude、POKER 2.3.5 以降）。curve と一緒に書く（v1.19.0）
export const EXTRUDE_SCHEMA = {
  type: 'object',
  description: '曲線を押し出した面（POKER 2.3.5 以降。curve と一緒に書く）。曲線を edge のベクトルの向きに押し出して 2 次元の検出器にする。' +
    'number は押し出しの向きの点の数（両端を含む、2〜1000）。点の並びは i + j * ni（i が曲線に沿う、j が押し出し。grid の 2 次元と同じ）。' +
    '円筒面は円弧（arc、360 度）を軸の向きに押し出す。曲線が全体で edge と平行だと面にならない（誤り）。',
  properties: {
    edge: { type: 'string', description: '押し出しのベクトル（x y z形式）', pattern: COORD },
    number: { type: 'integer', description: '押し出しの向きの点の数（両端を含む）', minimum: 2, maximum: 1000 }
  },
  required: ['edge', 'number'],
  additionalProperties: false
};

// 計算する材料（only_in、POKER 2.3.5 以降）。この材料の zone の中の点だけ計算する（v1.19.0）
export const ONLY_IN_SCHEMA = {
  description: '計算する材料（POKER 2.3.5 以降）。材料の名前 1 つか並び。この材料の zone の中の点だけを計算し、' +
    'ほかの点（壁の中など）は計算しない（点の番号と並びはそのままで、.dose では NaN、サマリーでは excluded、poker_getDoseMap では value が null）。' +
    '境界にちょうど乗った点は計算する。名前は入力の zone の材料（ATMOSPHERE を含む）から選ぶ（大文字小文字は区別しない）。' +
    '書かなければ全部の点を計算する。.paths を読む計算（--path-input）とは一緒に使えない。',
  oneOf: [
    { type: 'string', minLength: 1 },
    { type: 'array', minItems: 1, items: { type: 'string', minLength: 1 } }
  ]
};

const NAME = { type: 'string', description: '検出器の名前（一意である必要があります）', pattern: '^[a-zA-Z0-9_]+$', maxLength: 50 };
const ORIGIN = { type: 'string', description: '検出器の基準位置（x y z形式）。曲線の検出器では最初の点', pattern: COORD };
const TRANSFORM = { type: 'string', description: '適用する変換名（オプション）', pattern: '^[a-zA-Z0-9_]+$', maxLength: 50 };
const SHOW = { type: 'boolean', description: '透過線の経路トレースをサマリーに出力するか', default: false };
const GRID_ITEM = {
  type: 'object',
  properties: {
    edge: { type: 'string', description: 'エッジベクトル（x y z形式）', pattern: COORD },
    number: { type: 'integer', description: '分割数', minimum: 1, maximum: 10000 }
  },
  required: ['edge', 'number'],
  additionalProperties: false
};

export const detectorTools = [
  {
    name: 'poker_proposeDetector',
    description: '新しい検出器を提案します（点・grid の線/面/体積・curve の曲線（POKER 2.3.5 以降））',
    inputSchema: {
      type: 'object',
      oneOf: [
        {
          // 点検出器スキーマ（grid・curve なし）
          properties: { name: NAME, origin: ORIGIN, transform: TRANSFORM, only_in: ONLY_IN_SCHEMA, show_path_trace: SHOW },
          required: ['name', 'origin', 'show_path_trace'],
          additionalProperties: false,
          not: { anyOf: [{ required: ['grid'] }, { required: ['curve'] }, { required: ['extrude'] }] } // grid・curve・extrude の存在を禁止
        },
        {
          // 線/面/体積検出器スキーマ（gridプロパティ必須）
          properties: {
            name: NAME,
            origin: ORIGIN,
            grid: {
              type: 'array',
              description: 'エッジベクトルと分割数の組の配列（1要素=線検出器、2要素=面検出器、3要素=体積検出器）',
              minItems: 1,
              maxItems: 3,
              items: GRID_ITEM
            },
            transform: TRANSFORM,
            only_in: ONLY_IN_SCHEMA,
            show_path_trace: SHOW
          },
          required: ['name', 'origin', 'grid', 'show_path_trace'],
          additionalProperties: false
        },
        {
          // 曲線の1次元検出器スキーマ（curve 必須、POKER 2.3.5 以降。v1.19.0）
          properties: { name: NAME, origin: ORIGIN, curve: CURVE_SCHEMA, extrude: EXTRUDE_SCHEMA, transform: TRANSFORM, only_in: ONLY_IN_SCHEMA, show_path_trace: SHOW },
          required: ['name', 'origin', 'curve', 'show_path_trace'],
          additionalProperties: false
        }
      ]
    }
  },

  {
    name: 'poker_updateDetector',
    description: '既存検出器のパラメータを更新します（grid を書くと curve・extrude は外れ、curve を書くと grid は外れます）',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: '更新する検出器の名前' },
        origin: { type: 'string', description: '新しい検出器の基準位置（x y z形式）', pattern: COORD },
        grid: {
          type: 'array',
          description: '新しいエッジベクトルと分割数の組の配列',
          minItems: 0,
          maxItems: 3,
          items: GRID_ITEM
        },
        curve: {
          description: '新しい曲線（POKER 2.3.5 以降）。null で曲線を外す（点検出器になる）',
          oneOf: [CURVE_SCHEMA, { type: 'null' }]
        },
        transform: { type: 'string', description: '新しい変換名', pattern: '^[a-zA-Z0-9_]+$', maxLength: 50 },
        extrude: {
          description: '新しい押し出し（POKER 2.3.5 以降。曲線の検出器だけ）。null で外す（曲線に戻る）',
          oneOf: [EXTRUDE_SCHEMA, { type: 'null' }]
        },
        only_in: {
          description: '新しい計算する材料（POKER 2.3.5 以降。材料の名前 1 つか並び）。null で外す（全部の点を計算する）',
          oneOf: [...ONLY_IN_SCHEMA.oneOf, { type: 'null' }]
        },
        show_path_trace: { type: 'boolean', description: '透過線の経路トレースをサマリーに出力するか' }
      },
      required: ['name'],
      additionalProperties: false
    }
  },

  {
    name: 'poker_deleteDetector',
    description: '検出器を削除します',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: '削除する検出器の名前' }
      },
      required: ['name'],
      additionalProperties: false
    }
  }
];
