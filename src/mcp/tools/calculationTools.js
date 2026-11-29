// mcp/tools/calculationTools.js
export const calculationTools = [
  {
    name: 'poker_getDoseMap',
    description: 'グリッド（線/面/体積 = 1D/2D/3D）検出器の全評価点の線量を .dose ファイルから取得し、線量マップとして返します（grid: 1D→[i], 2D→[j][i], 3D→[k][j][i]、points に i/j/k と座標）。サマリーはグリッドを間引く（一部省略）ため、完全なマップはこのツールで取得します。曲線の検出器（curve、POKER 2.3.5 以降）は grid が [i]、points に i と座標と横軸の値（円弧は angle、ほかは曲線に沿った length）、curve に種類と横軸の種類・単位を返します。',
    inputSchema: {
      type: 'object',
      properties: {
        detector_name: { type: 'string', description: 'グリッド検出器名（曲線の検出器も可）' },
        yaml_file: { type: 'string', description: '入力YAMLファイル名（.dose はこの名前に .dose を付したもの）。省略時は poker.yaml。' },
        dose_type: { type: 'string', description: '線量種別。executeCalculation の dose_columns の name（POKER の lib/lib_setting.dat の summary_name。例: E(AP)、H*(10)、Kair、DskinM(AP)）。出力される線量の種類と並びは lib_setting.dat の設定で決まり、無い種類を指定すると使える種類の一覧を返す。省略時は E(AP)（無ければ最初の線量）' },
        ray: { type: 'string', enum: ['g1', 'n', 'g12', 'TOTAL'], description: '線種（既定 TOTAL）' }
      },
      required: ['detector_name'],
      additionalProperties: false
    }
  },
  {
    name: 'poker_executeCalculation',
    description: '作成したYAMLファイルを使用してpoker_cuiで放射線遮蔽計算を実行します。path_input に .paths を指定すると、CAD から抽出した経路を幾何として使います。応答には .summary(YAML) から抽出した構造化 result_total（検出器ごとの座標と線量の内訳。線量の種類と並びは POKER の lib_setting.dat の設定で決まる。例: E(AP)/Kair/H*(10)）、dose_columns、警告フッタ calculation_warnings、注記 calculation_notes を含みます。',
    inputSchema: {
      type: 'object',
      properties: {
        yaml_file: {
          type: 'string',
          description: '計算に使用するYAMLファイル名（拡張子.yamlを含む）。ファイル名のみ指定（例: poker.yaml）で、POKER_MCP_HOME/tasks/ 配下のファイルが自動的に参照されます。絶対パスも指定可能です。',
          pattern: '^([a-zA-Z0-9_\\-\\.]+\\.(yaml|yml)|([a-zA-Z]:[\\\\\/]|\\/)[^\\\\]+\\.(yaml|yml))$'
        },
        path_input: {
          type: 'string',
          description: 'CAD から抽出した経路ファイル（.paths）。指定すると、YAML の立体・ゾーン定義の代わりにこのファイルの経路を幾何として使います（poker_cui の --path-input）。poker_generatePaths で生成できます。線源・検出器・材料・ビルドアップ設定は従来どおり YAML から取得するので、入力の正本は YAML に保たれます。ファイル名のみの指定で POKER_MCP_HOME/tasks/ 配下が参照されます。'
        },
        summary_options: {
          type: 'object',
          description: 'サマリー出力オプション（注意: show_source_dataとshow_total_doseの少なくとも一方は必須です）',
          properties: {
            show_parameters: {
              type: 'boolean',
              description: '入力パラメータをサマリーに表示（-pオプション）',
              default: false
            },
            show_source_data: {
              type: 'boolean',
              description: '各線源による計算データ及び線量をサマリーに表示（-sオプション）',
              default: true
            },
            show_total_dose: {
              type: 'boolean',
              description: '各検出器に対する全線源からの総和線量をサマリーに表示（-tオプション）',
              default: true
            }
          },
          additionalProperties: false
        },
        output_files: {
          type: 'object',
          description: '出力ファイル指定（入力YAMLファイルと同じフォルダに自動作成、全てYAML形式）',
          properties: {
            summary_file: {
              type: 'string',
              description: '出力サマリーファイル名（-oオプション、ファイル名のみ指定、自動的に入力ファイルと同じディレクトリに配置）',
              pattern: '^[a-zA-Z0-9_\\-\\.]+\\.(yaml|yml)$'
            },
            dose_file: {
              type: 'string',
              description: '線量ファイル名（-dオプション、ファイル名のみ指定、自動的に入力ファイルと同じディレクトリに配置）',
              pattern: '^[a-zA-Z0-9_\\-\\.]+\\.(yaml|yml)$'
            }
          },
          additionalProperties: false
        }
      },
      required: ['yaml_file'],
      additionalProperties: false
    }
  }
];
