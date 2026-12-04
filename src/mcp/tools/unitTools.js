// mcp/tools/unitTools.js
export const unitTools = [
  {
    name: 'poker_proposeUnit',
    description: '単位設定セクションを提案します（YAMLファイルに未存在の場合のみ）。必須は length・angle・density（POKER 2.3.6 から radioactivity は使うときだけ、energy・emission は省略可）',
    inputSchema: {
      type: 'object',
      properties: {
        length: {
          type: 'string',
          enum: ['m', 'cm', 'mm'],
          description: '長さの単位',
          default: 'cm'
        },
        angle: {
          type: 'string',
          enum: ['radian', 'degree'],
          description: '角度の単位',
          default: 'radian'
        },
        density: {
          type: 'string',
          enum: ['g/cm3'],
          description: '密度の単位',
          default: 'g/cm3'
        },
        radioactivity: {
          type: 'string',
          enum: ['Bq', 'kBq', 'MBq', 'GBq', 'TBq'],
          description: '放射能の単位。inventory に radioactivity を書くときに要る（中性子のデッキや emission だけの線源では省ける）。POKER が読む段階で Bq に換算する（2.3.6 から接頭辞）'
        },
        energy: {
          type: 'string',
          enum: ['MeV', 'keV'],
          description: 'エネルギーの単位（inventory の energy と group_bounds）。省略すると MeV（POKER 2.3.6 から）'
        },
        emission: {
          type: 'string',
          enum: ['1/s'],
          description: '放出率の単位（inventory の emission）。1/s だけ。省略すると 1/s（POKER 2.3.6 から）'
        }
      },
      required: ['length', 'angle', 'density'],
      additionalProperties: false,
      title: '単位構造',
      description: 'length, angle, density は必須。radioactivity は inventory に radioactivity を書くときに要る。energy・emission は省略できる（POKER 2.3.6）。'
    }
  },
  {
    name: 'poker_getUnit',
    description: '現在の単位設定を取得します（書いてあるキーをすべて返却。radioactivity が要るのに無ければ知らせる）',
    inputSchema: {
      type: 'object',
      properties: {},
      required: [],
      additionalProperties: false,
      title: '単位の取得',
      description: '書いてある単位キー（length, angle, density と、あれば radioactivity, energy, emission）を返却します。'
    }
  },
  {
    name: 'poker_updateUnit',
    description: '既存単位設定を更新します（部分更新。energy・emission・radioactivity を足すこともできる）',
    inputSchema: {
      type: 'object',
      properties: {
        length: {
          type: 'string',
          enum: ['m', 'cm', 'mm'],
          description: '新しい長さの単位'
        },
        angle: {
          type: 'string',
          enum: ['radian', 'degree'],
          description: '新しい角度の単位'
        },
        density: {
          type: 'string',
          enum: ['g/cm3'],
          description: '新しい密度の単位'
        },
        radioactivity: {
          type: 'string',
          enum: ['Bq', 'kBq', 'MBq', 'GBq', 'TBq'],
          description: '新しい放射能の単位（値の換算はしない。単位を変えると書いてある radioactivity の意味が変わる）'
        },
        energy: {
          type: 'string',
          enum: ['MeV', 'keV'],
          description: '新しいエネルギーの単位（値の換算はしない）'
        },
        emission: {
          type: 'string',
          enum: ['1/s'],
          description: '放出率の単位'
        }
      },
      minProperties: 1,
      additionalProperties: false,
      title: '単位の更新',
      description: '部分更新。必須の length・angle・density は常に保持されます。'
    }
  },
  {
    name: 'poker_validateUnitIntegrity',
    description: '単位系（必須の 3 キー、radioactivity が要るか）と物理的整合性を包括検証します',
    inputSchema: {
      type: 'object',
      properties: {
        includeSystemAnalysis: {
          type: 'boolean',
          description: 'システム全体での単位使用状況分析を含めるか',
          default: true
        },
        generateReport: {
          type: 'boolean', 
          description: '詳細診断レポートを生成するか',
          default: true
        }
      },
      additionalProperties: false,
      title: '単位完全性検証',
      description: '単位の構造、物理的整合性、システム内使用状況を包括的に検証'
    }
  },
  {
    name: 'poker_analyzeUnitConversion',
    description: '異なる単位系間の変換係数を分析・計算します',
    inputSchema: {
      type: 'object',
      properties: {
        targetUnits: {
          type: 'object',
          properties: {
            length: { type: 'string', enum: ['m', 'cm', 'mm'] },
            angle: { type: 'string', enum: ['radian', 'degree'] },
            density: { type: 'string', enum: ['g/cm3'] },
            radioactivity: { type: 'string', enum: ['Bq', 'kBq', 'MBq', 'GBq', 'TBq'] },
            energy: { type: 'string', enum: ['MeV', 'keV'] },
            emission: { type: 'string', enum: ['1/s'] }
          },
          required: ['length', 'angle', 'density'],
          additionalProperties: false,
          description: '変換先単位系（length・angle・density は必須。省略したキーは既定の単位 Bq・MeV・1/s）'
        },
        includePhysicalAnalysis: {
          type: 'boolean',
          description: '物理的整合性分析を含めるか',
          default: true
        }
      },
      required: ['targetUnits'],
      additionalProperties: false,
      title: '単位変換分析',
      description: '現在の単位系から指定単位系への変換係数計算と物理的整合性分析'
    }
  }
];
