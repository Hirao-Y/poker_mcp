# 📋 API完全仕様書 - Poker MCP Server

**🎯 対象**: システム管理者・上級ユーザー・開発者  
**📚 マニュアル階層**: テクニカル層  
**🔧 対応システム**: Poker MCP Server v1.13.0  
**🔧 バージョン**: 1.13.0 MCP Edition  
**📅 最終更新**: 2026年11月

---

## 📖 本書の位置づけ

この文書は**テクニカル層**の完全API仕様書です。MCP(Model Context Protocol)に完全準拠したツール（既定 45）の詳細仕様を提供します。

> **ツール数は環境によって変わります。** 既定（Windows で POKER.exe あり）は 45（v1.12.0 で崩壊系列の 5、
> v1.13.0 で粒子の 2、v1.15.0 で中性子の補正の 2 を追加）。環境変数 `POKER_MCP_ASYNC=1` で非同期ジョブを有効にすると Job 系 3 メソッドが加わり 48 になります。
> GUI が使えない環境では `poker_openGui` が外れ、それぞれ 1 減ります（44 / 47）。
> 条件は下記の「Job操作系」と「poker_openGui」の項を参照してください。

### 🎯 対象読者
- **システム統合エンジニア**: 外部システムとの連携
- **上級ユーザー**: Claude Desktop上級活用・自動化
- **MCPプロトコル実装者**: MCP仕様に基づくクライアント開発
- **放射線遮蔽計算システム開発者**: 計算エンジンとの統合

### 📋 読み方ガイド
- **日常利用**: [QUICK_REFERENCE.md](QUICK_REFERENCE.md) を推奨
- **基礎学習**: [ESSENTIAL_GUIDE.md](ESSENTIAL_GUIDE.md) から開始
- **実用ワークフロー**: [RESEARCH_WORKFLOWS.md](RESEARCH_WORKFLOWS.md) を参照

---

## 📚 ツール一覧（既定 45）

### 🔷 **Body操作系(3メソッド) - 10種類立体タイプ完全対応**

| **メソッド名** | **機能** | **立体タイプ** |
|---------------|----------|---------------|
| **poker_proposeBody** | 3D立体作成(自動バックアップ付き) | SPH, RCC, RPP, BOX, CMB, TOR, ELL, REC, TRC, WED |
| **poker_updateBody** | 立体パラメータ更新 | 全10タイプ対応 |
| **poker_deleteBody** | 立体削除(依存関係チェック付き・cascade対応) | 全10タイプ対応 |

### 🎨 **Zone操作系(3メソッド) - 材料物理検証付き**

| **メソッド名** | **機能** | **対応材料** |
|---------------|----------|--------------|
| **poker_proposeZone** | 材料ゾーン作成(物理検証付き) | lib_material.dat 全材料・密度省略可 |
| **poker_updateZone** | ゾーン材料・密度更新 | 密度範囲: 0.001-30.0(g/cm³) |
| **poker_deleteZone** | ゾーン削除(ATMOSPHERE保護) | システム保護機能付き |

### 🔄 **Transform操作系(3メソッド) - 幾何変換**

| **メソッド名** | **機能** | **操作タイプ** |
|---------------|----------|---------------|
| **poker_proposeTransform** | 回転・移動変換作成 | translate, rotate_around_x/y/z（角度、または {angle, center}）, rotate_by_axis_angle, rotate_by_euler, rotate_by_rpy, rotate_by_matrix（POKER 2.3.4 以降） |
| **poker_updateTransform** | 変換操作更新 | 複数操作の連続実行対応 |
| **poker_deleteTransform** | 変換削除 | 依存関係チェック付き |

### 🧮 **BuildupFactor操作系 (4メソッド) - 物理補正**

| **メソッド名** | **機能** | **補正オプション** |
|---------------|----------|------------------|
| **poker_proposeBuildupFactor** | ビルドアップ係数設定(非標準材料はequivalent自動割当) | スラント補正、有限媒体補正 |
| **poker_updateBuildupFactor** | 係数設定更新(equivalent の変更・解除を含む) | 補正パラメータ変更 |
| **poker_deleteBuildupFactor** | 係数削除 | 計算精度影響評価付き |
| **poker_changeOrderBuildupFactor** | 係数順序変更 | 計算効率最適化 |

#### equivalent パラメータ

カスタム材料（`lib_material.dat` に登録されているがビルドアップデータを持たない材料）は、`equivalent` として標準材料を割り当てて計算します。減衰は自身の組成・密度で、ビルドアップ係数だけ等価材料のものを使います。

| 操作 | 指定 | 挙動 |
|---|---|---|
| 自動選定 | `equivalent` を省略 | 散乱／吸収比の一致で標準材料を選び、一致度スコアを応答に付与 |
| 明示指定 | `equivalent: "Lead"` | 指定した標準材料を使用 |
| 変更 | `updateBuildupFactor` に `equivalent` | 既存の指定を上書き |
| 解除 | `equivalent: ""` | YAML から `equivalent` を削除 |

制約は 2 つです。`equivalent` に指定できるのは単層ビルドアップデータを持つ標準材料のみで、標準材料自身に `equivalent` は指定できません。いずれも `-32007` の検証エラーになります。

一致度スコアが 0.30 を超える場合、標準材料に近いものが無いことを意味し、応答に警告と候補上位 3 件が付きます。選定原理の詳細は [MATERIAL_SYSTEM.md](MATERIAL_SYSTEM.md) を参照してください。

### ☢️ **Source操作系 (3メソッド) - 5種類線源タイプ対応**

| **メソッド名** | **機能** | **線源タイプ** |
|---------------|----------|---------------|
| **poker_proposeSource** | 放射線源作成（光子は核種と放射能、中性子は放出率。下記「粒子操作系」） | POINT, SPH, RCC, RPP, BOX |
| **poker_updateSource** | 線源パラメータ更新 | inventory, geometry, division対応 |
| **poker_deleteSource** | 線源削除 | 計算影響確認付き |

### 📡 **Detector操作系 (3メソッド) - 多次元検出器対応**

| **メソッド名** | **機能** | **検出器次元** |
|---------------|----------|---------------|
| **poker_proposeDetector** | 検出器作成 | 0D(点), 1D(線), 2D(面), 3D(体積)、曲線（`curve`、POKER 2.3.5 以降・v1.19.0） |
| **poker_updateDetector** | 検出器パラメータ更新 | 格子分割・曲線・押し出し（`extrude`）・計算する材料（`only_in`）・トレース設定（grid と curve はどちらか一方） |
| **poker_deleteDetector** | 検出器削除 | 出力データ影響確認 |

### ⚙️ **Unit操作系 (5メソッド) - 必須 3 キー（v1.20.0 で変更）**

| **メソッド名** | **機能** | **キー** |
|---------------|----------|----------------|
| **poker_proposeUnit** | 単位系作成（未存在時のみ） | length, angle, density 必須。radioactivity・energy・emission は書いたときだけ入力に書く |
| **poker_getUnit** | 単位系取得 | 書いてあるキーと、書いていないキーの既定値（`defaults`）。`integrity` は `complete` か `radioactivity-missing` |
| **poker_updateUnit** | 単位系更新（部分更新可能） | 書いたキーだけ変える |
| **poker_validateUnitIntegrity** | 単位完全性検証 | 必須 3 キー（`requiredKeysComplete`）・radioactivity の要否（`radioactivityIssue`）・物理整合性 |
| **poker_analyzeUnitConversion** | 単位変換分析 | 変換係数計算・物理整合性評価 |

**単位のキー（v1.20.0、POKER 2.3.6 に合わせて変更）**

| キー | 値 | 必須 | 既定 |
|---|---|---|---|
| `length` | m, cm, mm | 必須 | — |
| `angle` | radian, degree | 必須 | — |
| `density` | g/cm3 | 必須 | — |
| `radioactivity` | Bq, kBq, MBq, GBq, TBq | 放射能（`radioactivity`）を書いた線源があるとき | Bq |
| `energy` | MeV, keV | 任意（`energy`・`group_bounds` に効く） | MeV |
| `emission` | 1/s | 任意 | 1/s |

- v1.19.0 までは length・angle・density・radioactivity の 4 キーが必須で、radioactivity は Bq だけでした。
- 中性子だけ・放出率（`emission`）だけの入力では `radioactivity` を書かなくてよい。放射能を書いた線源があるのに
  `radioactivity` が無いと止めます（POKER も同じ）。
- `energy`・`emission` を書くときは `poker_cui --schema` で POKER が 2.3.6 以降か確かめ、古ければ止めます。

### 📉 **ThinnedIndices操作系 (3メソッド) - サマリー出力量の制御**

| **メソッド名** | **機能** | **特徴** |
|---------------|----------|----------|
| **poker_proposeThinnedIndices** | 出力量設定の作成（未存在時のみ） | 全キー省略可。省略キーは POKER の既定値 |
| **poker_getThinnedIndices** | 出力量設定の取得 | 明示キーと省略キーを区別して返却 |
| **poker_updateThinnedIndices** | 出力量設定の部分更新 | `fit_for_paths` で入力の実数に自動設定 |

サマリーに書き出す件数を制御する `thinnedindices` ノードを操作します。削除は
用意していません。削除しても POKER の既定値に戻るだけで、`update` で既定値を
指定すれば同じ結果になるためです。

**制御できる 7 キー**（括弧内は省略時の既定値）

| キー | 対象 | 既定 |
|---|---|---|
| `sourcepoint` | 入力パラメータの線源分割点 | 10 |
| `pseudosourcepoint` | 入力パラメータの仮想点線源 | 10 |
| `detectorgrid` | 入力パラメータの検出器評価点 | 10 |
| `detectorevaluation` | 計算結果のグリッド評価点 | 5 |
| `pathtrace` | `path_trace` の仮想点線源 | 5 |
| `buildupenergy` | 多層ビルドアップのエネルギー数 | 3 |
| `buildupmfp` | 各エネルギーの mfp 数 | 3 |

**既定値は poker_mcp 側で保持していません。** 省略しても `.summary` には全 7 キーが
値付きで出力されるので、実際の適用値はそちらを正とします。複製すると POKER 側の
変更に追随できず、静かに食い違うためです。

```javascript
// 現在の設定を確認（明示キーと省略キーが分かる）
poker_getThinnedIndices()
// → { thinnedindices: {...}, specified: [...], omitted: [...], note: "..." }

// .paths の生成向けに、入力の実数へ自動設定
poker_updateThinnedIndices({ fit_for_paths: true })
// → 線源分割定義(r×φ×z等)と検出器グリッドから必要数を計算して設定
```

**`fit_for_paths`** は `.paths` の生成で使います。全ての線源分割点と評価点が
必要ですが、既定では間引かれるためです。5000 のような固定値ではなく入力の実数に
合わせるので、なぜその値かが明確になります。

**`poker_generatePaths` はこれを自動で呼ぶ**ので、CAD 連携では手で設定する必要は
ありません。調整した場合は応答の `note` で知らせます。`poker_cui` を直接叩いて
`.paths` を作る場合だけ、事前にこのツールを使ってください。

`.paths` の生成に効くのは `sourcepoint`（線源分割点）と `detectorgrid`（検出器の
評価点）の 2 つです。他の項目（`pseudosourcepoint`、`pathtrace`、`buildupenergy`、
`buildupmfp`）はサマリーの出力量を変えるだけで、`.paths` には関与しません。

### 📐 **CAD操作系 (2メソッド) - CAD から入力と経路を生成**

| **メソッド名** | **機能** | **特徴** |
|---------------|----------|----------|
| **poker_generateInput** | CAD モデルから YAML 入力を生成 | 子孫核種を自動補完。生成物を poker_cui -c で検証 |
| **poker_generatePaths** | CAD モデルから経路ファイル(.paths)を生成 | FreeCAD をヘッドレス起動。分割点の取得から等価材料の解決まで自動 |

FreeCAD のソリッドモデルから線源分割点→検出器評価点の直線を追跡し、通過した
材質と厚さを記録します。フィレットや自由曲面のように CSG プリミティブで表現
しにくい形状を、そのまま遮蔽計算に使えます。

```javascript
poker_generatePaths({ fcstd: "C:/path/to/model.FCStd" })
```

CAD ファイルを指定するだけです。**内部で次を自動的に行います。**

- `poker_cui -p` の実行（分割点と検出器評価点の取得）
- 検出器の展開（グリッド検出器も評価点ごとに列挙）
- ビルドアップ等価材料の解決（`Source_Dry` → `Tungsten` など）
- FreeCAD のヘッドレス起動とトレース

**指定できる項目**

| 項目 | 既定 | 用途 |
|---|---|---|
| `deviation` | 0.5 | テッセレーション偏差[mm]。球面主体なら下げる |
| `unit_scale` | 0.1 | CAD → POKER の倍率（mm → cm） |
| `mu_energy` | 1.25 | 層の縮約に使う参照エネルギー |
| `source_name` | 全線源 | 対象の線源名 |
| `buildup_exclude` | VOID, Air | ビルドアップ層の候補から除く材質 |
| `chunk` | 32768 | レイトレースのバッチサイズ |

応答の `spec_used` に、自動設定された内容（等価材料、FreeCAD のパスなど）が
含まれます。

**生成した経路で計算する**には `executeCalculation` に `path_input` を渡します。

```javascript
poker_executeCalculation({
  yaml_file: "poker.yaml",
  path_input: "poker.paths"
})
```

立体・ゾーン定義の代わりに経路が使われますが、線源・検出器・材料・ビルドアップ
設定は従来どおり YAML から取得します。**入力の正本は YAML に保たれる**ので、
線源条件を変えても幾何が同じなら `.paths` を作り直す必要はありません。

**`path_input` は任意です。** 省略すれば従来どおり YAML の立体・ゾーン定義から
計算します。CAD 連携を使わない体系には影響しません。

```javascript
// 従来どおりの計算（CSG）
poker_executeCalculation({ yaml_file: "poker.yaml" })
```

同じ体系を両方で計算すると、テッセレーション由来のわずかな差が出ます
（平板 0.005%、円筒 0.23%、球 0.63%）。

### CAD が正本の運用

`poker_generateInput` は CAD のカスタムプロパティから YAML を組み立てます。
**YAML は生成物であり、人が編集するものではありません。**

```javascript
poker_generateInput({ fcstd: "C:/path/to/model.FCStd" })
poker_generatePaths({ fcstd: "C:/path/to/model.FCStd" })
poker_executeCalculation({ yaml_file: "poker.yaml", path_input: "poker.paths" })
```

| CAD のプロパティ | 対象 | 内容 |
|---|---|---|
| `PokerRole` | 全体 | `shield`（既定）/ `source` / `detector` |
| `PokerMaterial` | 遮蔽体 | 材質名 |
| `PokerDensity` | 遮蔽体 | 密度の上書き。省略時はカタログ密度 |
| `PokerNuclides` | 線源 | `"Cs137:1.0e13, Co60:5.0e11"` |
| `PokerDivision` | 線源・検出器 | 分割数。省略時は自動 |
| `PokerCutoff` | 線源 | 打ち切り率。既定 1e-4 |
| `PokerShowPathTrace` | 検出器 | 既定 false |
| PokerSourceType | 線源 | olume で体積汚染として点線源を散布 |
| PokerInnerNuclides / PokerOuterNuclides | 線源 | 内面・外面の汚染密度 [Bq/cm2] |
| PokerComposition + PokerConcentration | 線源 | 組成比と総濃度 |
| PokerPointSpacing | 線源 | 散布する点の間隔 [mm] |
| PokerRegionFor | 領域 | 汚染範囲を限る立体（App::PropertyLink） |

**立体型はソリッドの形から判定されます。** 曲面の種別（円柱面・球面・平面）で
判定するので、傾いた円柱も軸を正しく取得します。対応する型がない形状
（円錐、トーラスなど）はエラーにし、黙って近似しません。

**自動で決まるもの**は、子孫核種の補完（Cs137 → Ba137m）、線源の分割数
（1 区画が 2 mfp 以下）、参照エネルギー（光子放出率の加重平均）、
`thinnedindices`（分割点数・評価点数に合わせる）です。

生成直後に `poker_cui -c` で検証し、結果を `validation` として返します。
既存の YAML は `backups/` に退避してから上書きします。

### FreeCAD の場所

環境変数 `FREECAD_PATH` で指定します。実行ファイルでもインストールフォルダでも
受け付けます。

```json
"env": {
  "POKER_INSTALL_PATH": "C:\\Poker",
  "FREECAD_PATH": "C:\\Program Files\\FreeCAD 1.1"
}
```

未設定なら PATH を見たうえで、既定のインストール先（`Program Files` 等の
`FreeCAD*`）を新しいバージョンから順に探します。見つからなければ設定方法を
案内して中止します。

### 🔧 **System操作系 (6メソッド) - システム制御**

| **メソッド名** | **機能** | **特徴** |
|---------------|----------|----------|
| **poker_applyChanges** | 変更適用・保存 | 自動バックアップ・整合性確認 |
| **poker_executeCalculation** | POKER計算実行 | 出力オプション・統計情報・環境変数依存 |
| **poker_resetYaml** | YAMLファイルリセット | 3段階リセットレベル・ATMOSPHERE保護 |
| **poker_confirmDaughterNuclides** | 子孫核種の除外・復活・手動指定 | 生成は propose/updateSource 時に自動。除外は線源ごと |
| **poker_openGui** | POKER GUI 起動 | applyChanges自動実行・Windows専用・POKER_INSTALL_PATH依存。GUI が使える環境でだけ登録（v1.10.0） |
| **poker_getDoseMap** | グリッド検出器の線量マップ取得 | `.dose` から全評価点を取得（1D/2D/3D）・サマリーの間引きを回避。`dose_type` は lib_setting.dat の設定で出力される線量（後述）。非同期有効時は `job_id` 指定可 |

### ⏳ **Job操作系(3メソッド) - 計算の非同期実行（POKER_MCP_ASYNC=1 のときだけ）**

| **メソッド名** | **機能** | **特徴** |
|---------------|----------|----------|
| **poker_submitCalculation** | 計算を投入し、すぐにジョブ ID を返す | 投入時点の YAML（と .paths）をジョブ専用フォルダにコピーして計算 |
| **poker_getJobStatus** | ジョブの状態を取得 | queued / running / succeeded / failed。job_id 省略で最近 20 件の一覧 |
| **poker_getJobResult** | 終わったジョブの結果を取得 | `poker_executeCalculation` と同じ形式。未完了なら `ready: false` |

この 3 メソッドは環境変数 `POKER_MCP_ASYNC=1`（`1` / `true` / `yes` / `on`）のときだけ
登録され、同時に `poker_getDoseMap` に `job_id` 引数が付きます。設定しなければツール一覧も
動作も v1.9.9 と同じです。詳細は後述の「Job系メソッド」を参照してください。

### 📜 **Schema操作系 (1メソッド) - ファイル書式の機械可読な取得**

| **メソッド名** | **機能** | **特徴** |
|---------------|----------|----------|
| **poker_getSchema** | POKER のファイル書式を JSON Schema で取得 | 入力YAML・`.paths`・`.summary`・`.dose` の4種類・材料名/核種名の一覧は実行環境のライブラリから |

**引数**

| 引数 | 型 | 説明 |
|---|---|---|
| `kind` | string | `input`（既定） / `paths` / `summary` / `dose` |

**返り値**

```json
{
  "success": true,
  "kind": "input",
  "schema_id": "https://pointkernel.com/schema/poker-input-2.2.1.schema.json",
  "generator": "POKER 2.2.1",
  "schema": { "$schema": "https://json-schema.org/draft/2020-12/schema", "...": "..." }
}
```

**4種類の内容**

| kind | 対象 | 備考 |
|---|---|---|
| `input` | 入力 YAML | `particle`（POKER 2.3.0 以降）/ `unit` / `body` / `zone` / `transform` / `buildup_factor` / `source` / `detector` / `thinnedindices`。中性子の核種・材料は `properties.particle` の `x-poker-neutron-*`。材料名・核種名・ビルドアップ材料名は `$defs` の `x-poker-names` に実在する名前が列挙される |
| `paths` | `.paths`（CAD から抽出した経路） | `paths` ノードは1行1レコードの平文。書式はその `description` に記載 |
| `summary` | `.summary` | `information` / `sources` / `result_total` / `warnings`。`-l` の旧形式 `result_total` も `oneOf` で許容 |
| `dose` | `.dose` | YAML の頭部のみを規定。数値表の読み方（ブロック・列・行の索引）は `x-poker-data-layout` に記載 |

**静的ファイルを配らない理由**

`poker_cui --schema` をその場で呼ぶため、スキーマは常に実行環境の POKER の版と
材料ライブラリに一致します。利用者が `lib_material.dat` に材料を追加していても、
`x-poker-names` にはその材料が含まれます。

**--validate との役割分担**

スキーマが規定するのは書式・型・値域までです。次の検査はスキーマでは表現できず、
`poker_cui --validate`（`poker_executeCalculation` も内部で実施）の担当になります。

- 参照の解決（`zone.body_name` が `body` に在るか、`transform` 名が在るか）
- 名前の存在確認（材料名・核種名がライブラリに在るか）
- `CMB` の式に現れる立体名の解決
- 幾何の整合（線源が遮蔽体の外に出ていないか等）

材料名・核種名の照合は**大文字小文字を区別しない**ため、`x-poker-names` は
`enum` ではなく参考値として置かれています。`Iron` と書いても `iron` と書いても
POKER は受け付けます。

### ⚛️ **粒子操作系 (2メソッド) - 光子・中性子（v1.13.0）**

| **メソッド名** | **機能** | **特徴** |
|---------------|----------|----------|
| **poker_setParticle** | 計算する粒子（`photon` / `neutron`）を設定 | `poker_applyChanges` で確定。neutron は POKER 2.3.0 以降 |
| **poker_getParticle** | 現在の粒子を取得 | 保留中の変更があれば `pending` に示す |

**引数**（`poker_setParticle`）

| 引数 | 型 | 説明 |
|---|---|---|
| `particle` | string | `photon`（既定）または `neutron` |

**動作**

- `neutron` にすると、入力 YAML の最上位に `particle: neutron` を書きます。計算は POKER の部品
  poker_neutron（点減衰核法、中性子と 2 次γ線）が行います。`photon` にすると `particle` の行を消し、
  従来の光子の計算に戻ります（POKER の既定）。
- `neutron` にする前に、計算に使う poker_cui（PATH 上）の `--schema` に `properties.particle` があるかを
  確かめます。古い POKER（2.2.x）なら「POKER 2.3.0 以降が必要」と止めます（`-32007`）。poker_cui を呼べず
  確かめられないときは止めずに、応答に `note` を付けます。
- 既にある線源の inventory と粒子が食い違う場合（中性子にするのに `radioactivity` の線源がある、光子にするのに
  核種に `emission` を書いた線源がある、など）は止めます。光子と中性子の線源を 1 つの入力に混ぜることはできません。
  光子にするとき、エネルギ線・群に `emission` を書いた線源は光子の放出率として読まれるので、その旨を応答に付けます（v1.20.0）。

**中性子の線源の inventory**（`poker_proposeSource` / `poker_updateSource`）

| 書き方 | 内容 |
|---|---|
| `{ nuclide, emission }` | 核種名と放出率 [n/s]。核種は `Cf252`・`AmBe`（ISO 8529）・`AmBe-Large`（ISO 8529 の大型線源）・`AmBe-Sources4C`・`PuBe`・`Cm244`・`Cm244-Watt` |
| `{ energy, spectrum, emission }` | エネルギ線 [MeV]。その行の強さは `spectrum`（省略時 1）× `emission` [n/s] |
| `{ group_bounds, spectrum, emission }` | 群スペクトル（v1.20.0、POKER 2.3.6 以降）。境界 n+1 個・値 n 個 |

- `radioactivity` は使えません。
- 1 つの線源で、核種とエネルギ線・群スペクトルは混ぜられません。核種は 1 つだけ（v1.20.0）。エネルギ線と群は混ぜてよい。
- 中性子の線源では子孫核種の自動補完をしません。
- 材料は中性子の目録にあるもの（VOID・Air・Water・Polyethylene・Concrete・Soil・Iron・Lead）だけで、
  密度は目録の値と 1% 以内であること。`buildup_factor` は無視されます。
- 使える核種・材料・密度は `poker_getSchema` の `properties.particle` の `x-poker-neutron-nuclides` /
  `x-poker-neutron-materials` にあります。
- 2 種類以上の遮蔽材を通る経路（多層。空気・VOID は数えない）は計算されますが、適用範囲外として
  summary の警告 `NEUTRON_MULTILAYER` が付きます。

```
poker_setParticle(particle="neutron")
poker_proposeSource(name="Cf", type="POINT", position="0 0 0",
                    inventory=[{nuclide:"Cf252", emission:2.3e9}])
poker_applyChanges()
```

### ⚛️ **中性子の有限媒質補正 (2メソッド) - neutron_correction（v1.15.0）**

| **メソッド名** | **機能** | **特徴** |
|---------------|----------|----------|
| **poker_setNeutronCorrection** | 中性子の線量の有限媒質補正（`neutron_correction`）を設定 | `poker_applyChanges` で確定。中性子のデッキだけ。POKER 2.3.2 以降 |
| **poker_getNeutronCorrection** | 書いてある値と、計算で使われる値を取得 | 保留中の変更があれば `pending` に示す |

**引数**（`poker_setNeutronCorrection`。すべて省略可）

| 引数 | 型 | 説明 |
|---|---|---|
| `use_geometry_correction` | boolean | 体系補正 G。線源が遮蔽体の外にあるとき、1 種類の遮蔽体（コンクリート・鉄）に 1 回だけ入る経路の線量を G で割る |
| `use_finite_medium_correction` | boolean | 有限媒質補正 F。遮蔽体の外の検出点では、さらに F で割る。体系の外に何もない野外の前提。G と一緒のときだけ働く |
| `reset` | boolean | `true` で `neutron_correction` を消し、既定（両方 true）に戻す。値と同時には指定できない |

**動作**

- 入力 YAML の最上位に `neutron_correction: { use_geometry_correction, use_finite_medium_correction }` を書きます。
  位置は `unit` の直後（無ければ `particle` の直後）で、既にあればその位置で書き換えます。
- 値を 1 つだけ指定したときも、指定しなかった方を今の値（書いていなければ true）で明示して書きます。
  入力を見ただけで補正の有無が分かるようにするためです。
- 値を両方省略するか `reset: true` にすると、節を消して既定（両方 true）に戻します。
- F は G と一緒のときだけ働きます。G false・F true は止めます。G だけ false にしたときは F も false にし、その旨を `note` で返します。
- 中性子のデッキ（`particle: neutron`）でだけ設定できます。光子のデッキでは止めます（POKER の入力エラーになるため）。
  `poker_setParticle(particle="photon")` にすると `neutron_correction` も消します。
- 値を書くときは、計算に使う poker_cui の `--schema` に `properties.neutron_correction` があるかを確かめます。
  POKER 2.3.0 なら「POKER 2.3.2 以降が必要」と止めます（`-32007`）。確かめられないときは止めずに `note` を付けます。既定に戻すだけなら確かめません。

**使い分け**

| 体系 | 設定 |
|---|---|
| 入力に書いたもの以外に何も無い（野外。POKER の前提） | 書かない（G・F とも true） |
| 床・壁・天井を書いた部屋の中 | `use_finite_medium_correction: false`（G だけ） |
| 補正しない（表のまま。過大評価側） | 両方 false |

- 補正は中性子の線量だけに掛かります。2 次γ線は補正しません。
- 補正するのは 1 種類の遮蔽体に 1 回だけ入る経路で、線源がその遮蔽体の外にあるものです。2 回以上入る経路（間に空気を挟む 2 枚の壁など）と、
  表の無い材料の経路は補正せず、summary にその割合を知らせます（`NEUTRON_CORRECTION`）。
- F を掛けた経路の外に入力の構造物（床・壁など、戻りの元になりうるもの）があると `NEUTRON_FINITE_MEDIUM_STRUCTURES`、遮蔽体の法線から 45° を超える斜め入射があると
  `NEUTRON_OBLIQUE` の警告が付きます（いずれも summary に 1 回だけ）。

**戻り値**（`poker_getNeutronCorrection`）

| 項目 | 内容 |
|---|---|
| `particle` | `photon` / `neutron` |
| `neutron_correction` | YAML に書いてある値（書いていなければ `null`） |
| `effective` | 計算で使われる値（書いていなければ両方 true。G が false なら F も false）。光子のデッキでは `null` |
| `pending` / `pending_count` | 保留中の変更（あるときだけ） |

```
poker_setParticle(particle="neutron")
poker_setNeutronCorrection(use_finite_medium_correction=false)   # 床・壁を書いた部屋の中
poker_applyChanges()
poker_getNeutronCorrection()
```

### 🧬 **崩壊系列・放射平衡 (5メソッド) - EquilibriumSheet（v1.12.0）**

POKER の付属ツール EquilibriumSheet のコマンドライン版 `EquilibriumSheet_CUI.exe` を呼びます。
計算は EquilibriumSheet と同じコードで、結果も同じです。実行ファイルは `EQUIL_CUI_PATH`、
`POKER_INSTALL_PATH` の `EquilibriumSheet_CUI.exe`（Linux・macOS は `EquilibriumSheet_CUI`）、PATH の順に探し、無い環境では呼んだときに
`EQUIL_CUI_NOT_AVAILABLE` を返します。核種名は `Cs-137` の形（`cs137` も可）、時間は数値＋単位
（`s` / `m` / `h` / `d` / `y`、y = 365 日。例: `10y`、`30d`）です。

| **メソッド名** | **機能** | **主な引数** |
|---------------|----------|-------------|
| **equil_listNuclides** | 核種の一覧（ICRP Publ.107、1,252 核種）。半減期・崩壊様式・娘と分岐比 | `filter`（名前の一部） |
| **equil_getChain** | 崩壊系列と放射平衡の表（永続・過渡・非平衡の判定） | `nuclide`、`detail`（`table` / `full`） |
| **equil_calculateDecay** | 経過時間後の原子数・質量・放射能（Bateman 式）、親との比、tmax | `nuclide`、`time`、`initial` |
| **equil_getSeries** | 原子数または放射能の時間変化（EquilibriumSheet のグラフと同じ点） | `nuclide`、`time`、`points`、`quantity` |
| **equil_getEmissions** | 光子の放出（1 壊変あたりの数 `per_decay`。POKER の線源と同じ値）とベータスペクトル | `nuclide`、`kind`、`min_yield`、`types` |

**共通の引数**（`equil_getChain` / `equil_calculateDecay` / `equil_getSeries`）

| 引数 | 型 | 説明 |
|---|---|---|
| `parent_halflife` | boolean | 半減期を直上の親と比べる（既定 false：頂点の親と比べる） |
| `keep_nonequilibrium` | boolean | 非平衡の核種も表に残す（既定 false） |
| `threshold_transient` | number | 半減期の比（親／自分）がこれ未満なら非平衡（既定 10） |
| `threshold_secular` | number | 半減期の比がこれ以上なら永続平衡、間は過渡平衡（既定 1000） |
| `initial` | object | 頂点の親の初期量。`activity_Bq`・`atoms`・`mass_g` のどれか 1 つ（省略時 1E10 個） |
| `daughters_initial` | array | 娘の初期量 `{ nuclide, value }`（省略時 0）。単位は `daughters_initial_unit`（`Bq` / `atoms` / `g`） |

`equil_getEmissions` は娘核種の放出を含みません。平衡の娘は核種ごとに取得してください。

### ☢️ **子孫核種の自動管理（v1.4.0）**

親核種を指定すると子孫核種が自動生成され、親の更新・削除に追随する。
生成は `poker_proposeSource` / `poker_updateSource` の実行時に行われる。

```
poker_proposeSource(name="Src", type="POINT", position="0 0 0",
                    inventory=[{nuclide:"Cs137", radioactivity:1e12}])
  → 提案: 線源 Src (POINT) を追加
    子孫核種を自動生成: Ba137m=9.4399e+11Bq(←Cs137)
```

親を更新すると娘が追随する。

```
poker_updateSource(name="Src",
                   inventory=[{nuclide:"Cs137", radioactivity:2e12}])
  → 子孫核種を再計算: Ba137m=1.8880e+12Bq(←Cs137)
```

派生エントリは `x_meta.derived_from` を持ち、ユーザ指定エントリと区別される。
ユーザが自分で入力した核種は上書きも重複追加もされない。

**poker_confirmDaughterNuclides の引数**

| 引数 | 型 | 説明 |
|---|---|---|
| `action` | string | `check` / `reject` / `confirm` / `confirm_with_modifications` |
| `source_name` | string | 対象線源名。`check` 以外では必須 |
| `nuclides` | array | 対象核種名。省略時は全件（v1.4.0 で追加） |
| `modifications` | array | `confirm_with_modifications` 用 |

| action | 動作 |
|---|---|
| `check` | 派生核種・ユーザ指定核種・除外設定の一覧を表示 |
| `reject` | 対象線源で除外登録。**他の線源には影響しない** |
| `confirm` | 除外を解除し、次回の再計算で復活させる |
| `confirm_with_modifications` | 放射能を手動指定（同時に除外登録される） |

除外は `source.x_meta.excluded_daughters` に永続化されるため、以後
`updateSource` で親を変更しても復活しない。

**v1.3.0 からの変更点**

- 発火が `executeCalculation` 時から `propose/updateSource` 時へ移動。
  計算が子孫核種の未確認で中断することはなくなった
- `reject` が線源ごとになった。従来はグローバルフラグを立てており、
  1つの線源で拒否すると全線源の検出が無効になっていた
- 平衡が成立しない組み合わせは生成せず警告を返す（従来は分岐比を
  そのまま掛けていた）

---

## 🔄 propose と applyChanges の二段階

変更系のツールは `propose` / `update` で**保留**され、`poker_applyChanges` で
YAML に書き込まれます。

```javascript
poker_proposeBody({ name: 'SHIELD', type: 'RPP', ... })   // 保留
poker_proposeZone({ body_name: 'SHIELD', material: 'Iron' })
poker_applyChanges()                                       // ここで YAML に反映
```

**二段階にしている理由は原子性です。** 立体を 3 つ追加してゾーンを 2 つ作る、と
いった一連の操作が途中で失敗したとき、中途半端に反映された YAML が残りません。
POKER 側の「立体を確定してからゾーンを定義する」という制約にも、`applyChanges`
の区切りが対応します。

### get 系は保留分も示す

`get` 系ツールは YAML に書かれた確定値を返しますが、**保留中の変更があれば
`pending` として併記**します。

```javascript
poker_proposeThinnedIndices({ sourcepoint: 100 })
poker_getThinnedIndices()
// → {
//     thinnedindices: null,              ← YAML はまだ空
//     pending: { sourcepoint: 100 },     ← 保留中の提案
//     pending_count: 1,
//     note: "保留中の変更があります。poker_applyChanges で確定するまで…"
//   }

poker_applyChanges()
poker_getThinnedIndices()
// → { thinnedindices: { sourcepoint: 100 }, ... }   ← pending は消える
```

これが無いと、`propose` が成功したのに `get` が空を返すため「反映されていない」と
誤解し、再度 `propose` して重複エラーになる流れが起こり得ます。

複数の保留は**マージして**示されます（部分更新系の場合）。確定値は書き換えず、
別項目として並べるので、確定済みと未確定を区別できます。

## 🌐 システムアーキテクチャ

### 🏗️ **MCP準拠アーキテクチャ**

```
📱 Claude Desktop Client
    ↕ (MCP Protocol v1.0)
🔧 JSON-RPC 2.0 over STDIO（または Streamable HTTP、v1.11.0）
    ↕
⚙️ Poker MCP Server v1.11.0
    ↕ (Internal API)
📊 Task Manager (YAML処理)
    ↕
📄 YAML Data Files (Claude App Directory)
    ↕
💾 Automatic Backup System
    ↕
🗂️ Nuclear Database (ICRP-07.NDX)
```

#### **環境変数システム**

| **環境変数** | **目的** | **デフォルト値** | **必須性** |
|------------|----------|----------------|-----------|
| **POKER_INSTALL_PATH** | 核種データベース参照 | なし | 推奨 |
| **NODE_ENV** | 動作モード | "production" | オプション |
| **LOG_LEVEL** | ログレベル | "info" | オプション |
| **POKER_MCP_ASYNC** | 非同期ジョブ（Job系 3 メソッド）の有効化。`1` / `true` / `yes` / `on` で有効 | 無効 | オプション |
| **POKER_MCP_ASYNC_CONCURRENCY** | 非同期ジョブの同時実行数 | 1 | オプション |
| **POKER_MCP_JOB_RETENTION_DAYS** | 終わったジョブを残す日数 | 7 | オプション |
| **POKER_MCP_JOB_TIMEOUT_MIN** | ジョブ 1 件の打ち切り時間（分） | 1440 | オプション |
| **POKER_MCP_GUI** | `0` / `false` / `no` / `off` で `poker_openGui` を登録しない | 有効 | オプション |
| **POKER_MCP_HTTP_HOST** | HTTP 版の待ち受けアドレス（v1.11.0） | 127.0.0.1 | オプション |
| **POKER_MCP_HTTP_PORT** | HTTP 版のポート。0 で空きポート（v1.11.0） | 3939 | オプション |
| **POKER_MCP_HTTP_TOKEN** | HTTP 版のトークン。`Authorization: Bearer <token>` で照合。16 文字以上（v1.11.0） | なし | 外から届く設定では必須 |
| **POKER_MCP_HTTP_ALLOWED_HOSTS** | HTTP 版で受け付ける Host 名（カンマ区切り。ポートは無視）（v1.11.0） | なし | オプション |

**リモート公開するサーバの設定例**（非同期ジョブを有効にし、GUI を外す）:
```json
"env": {
  "POKER_MCP_HOME": "C:\\poker_mcp_workspace",
  "POKER_INSTALL_PATH": "C:/Poker",
  "POKER_MCP_ASYNC": "1",
  "POKER_MCP_GUI": "0"
}
```

**POKER_INSTALL_PATH設定例**:
```bash
# Windows
setx POKER_INSTALL_PATH "C:/Poker"

# Linux/macOS
export POKER_INSTALL_PATH="/usr/local/share/poker"
```

**Claude Desktop設定での環境変数指定**:
```json
{
  "mcpServers": {
    "poker-mcp": {
      "command": "node",
      "args": ["path/to/mcp_server_stdio_v4.js"],
      "env": {
        "POKER_INSTALL_PATH": "C:/Poker"
      }
    }
  }
}
```

#### **コアコンポーネント**

| **コンポーネント** | **役割** | **実装ファイル** | **依存関係** |
|------------------|----------|----------------|-------------|
| **MCP Server** | プロトコル処理 | `src/mcp_server_stdio_v4.js`（stdio）、`src/mcp_server_http.js`（HTTP、v1.11.0） | @modelcontextprotocol/sdk |
| **HTTP の受け口** | 認証・Host / Origin の検査（v1.11.0） | `src/mcp/httpServer.js`、`src/utils/httpConfig.js` | @modelcontextprotocol/sdk |
| **Task Manager** | データ管理 | `src/services/TaskManager.js` | js-yaml |
| **Validator** | 入力検証 | `src/validators/*.js` | zod |
| **Logger** | ログ管理 | `src/utils/logger.js` | winston |
| **Backup System** | 自動バックアップ | `src/services/DataManager.js` | - |

### 🔌 **MCP通信プロトコル**

#### **標準JSON-RPC 2.0形式**
```json
{
  "jsonrpc": "2.0",
  "method": "poker_methodName",
  "params": {
    "parameter1": "value1",
    "parameter2": "value2"
  },
  "id": "unique_request_id"
}
```

#### **成功レスポンス**
```json
{
  "jsonrpc": "2.0",
  "result": {
    "success": true,
    "data": { /* 結果データ */ },
    "message": "操作が正常に完了しました"
  },
  "id": "unique_request_id"
}
```

#### **エラーレスポンス**
```json
{
  "jsonrpc": "2.0",
  "error": {
    "code": -32600,
    "message": "Invalid Request",
    "data": {
      "details": "具体的なエラー内容",
      "suggestion": "修正提案"
    }
  },
  "id": "unique_request_id"
}
```

#### **ツールの失敗と `isError`（v1.9.9）**

ツールが処理の結果として失敗（`success: false`）を返した場合は、MCP の `tools/call` 結果に
`isError: true` が付きます。本文（`content` の JSON テキスト）は従来どおりで、`success: false` と
`error` などが入ります。引数の形式や必須項目の誤りなどで処理に入る前に例外になった場合は、`isError` の結果ではなく、従来どおり JSON-RPC のエラー（`-32xxx`）として返ります。

```json
{
  "content": [{ "type": "text", "text": "{\n  \"success\": false,\n  \"error\": \"...\"\n}" }],
  "isError": true
}
```

- ハンドラが `{ success: false, ... }` を返した場合も `isError: true` になります
  （立体・ゾーン・線源などの検証エラーを含む）。
- v1.9.8 までは CAD 系・ThinnedIndices 系・`poker_resetYaml` の応答が二重に包まれ、
  失敗しても成功として伝わっていました。v1.9.9 で修正しています。
- 実装は `src/mcp/middleware/errorHandler.js` の `toCallToolResult()` です。

#### **HTTP のエンドポイント（v1.11.0）**

HTTP 版（`src/mcp_server_http.js`、bin `poker-mcp-http`）は MCP の Streamable HTTP で受けます。
セッションを持たない方式（stateless）で、応答は SSE ではなく素の JSON です。ツール一覧と
`tools/call` の結果は stdio 版と同一です。

| メソッド・パス | 内容 |
|---|---|
| `POST /mcp` | MCP の要求。トークンを設定したときは `Authorization: Bearer <token>` |
| `GET /health` | 死活確認（認証なし）。`{"status":"ok","name":"poker-mcp","version":"1.11.0"}` |

| 状態 | 起きる条件 | 本文 |
|---|---|---|
| 400 | 本文が JSON として読めない | JSON-RPC エラー `-32700` |
| 401 | トークンが無い・一致しない（`WWW-Authenticate: Bearer` 付き） | JSON-RPC エラー `-32001` |
| 403 | Host ヘッダが許可されていない（`/health` も対象）、または Origin ヘッダ付き（ブラウザから） | JSON-RPC エラー `-32000` |
| 404 | `/mcp`・`/health` 以外のパス | `{"error":"not found"}` |
| 405 | `/mcp` に POST 以外（`GET`・`DELETE` など。サーバからの通知の受け口は無い） | JSON-RPC エラー `-32000` |
| 413 | 本文が 10 MB を超える | JSON-RPC エラー `-32000` |

設定と運用は [ADMIN_GUIDE.md](ADMIN_GUIDE.md)、クライアントの接続は [INTEGRATION_GUIDE.md](INTEGRATION_GUIDE.md) を参照してください。

---

## 📊 主なメソッドの詳細仕様

> 非同期ジョブ有効時（`POKER_MCP_ASYNC=1`）は Job 系 3 メソッドを加えた 48 メソッドになります。

### 📐 **Body系メソッド（立体管理）**

#### **poker_proposeBody** - 立体作成
```json
{
  "jsonrpc": "2.0",
  "method": "poker_proposeBody",
  "params": {
    "name": "shield_wall",
    "type": "RPP",
    "min": "0 0 0",
    "max": "100 50 30"
  },
  "id": 1
}
```

**パラメータ仕様**:
- `name` (必須): 立体の一意名 (string, 1-50文字, [a-zA-Z0-9_])
- `type` (必須): 立体タイプ (enum: SPH, RCC, RPP, BOX, CMB, TOR, ELL, REC, TRC, WED)
- 形状別必須パラメータ:

| **立体タイプ** | **必須パラメータ** | **例** |
|---------------|------------------|-------|
| **SPH** | center, radius | "center": "0 0 0", "radius": 2.0 |
| **RCC** | bottom_center, height_vector, radius | "bottom_center": "0 0 0", "height_vector": "0 0 10", "radius": 1.0 |
| **RPP** | min, max | "min": "0 0 0", "max": "10 10 10" |
| **BOX** | vertex, edge_1, edge_2, edge_3 | "vertex": "0 0 0", "edge_1": "10 0 0" |
| **TOR** | center, normal, major_radius, minor_radius_horizontal, minor_radius_vertical | "center": "0 0 0", "normal": "0 0 1" |

**Claude Desktop使用例**:
```
「直方体の遮蔽壁を作成してください。
名前をshield_wall、サイズを100cm×50cm×30cmで、
最小座標を原点にしてください。」
```

#### **poker_updateBody** - 立体更新
**Claude Desktop使用例**:
```
「shield_wallの幅を120cmに拡大してください。」
```

#### **poker_deleteBody** - 立体削除
**依存関係チェック**: 削除対象立体を参照するゾーン・変換の存在をチェック

**Claude Desktop使用例**:
```
「shield_wallを削除してください。」
```

### 🧪 **Zone系メソッド（材料管理）**

#### **poker_proposeZone** - 材料ゾーン作成
```json
{
  "jsonrpc": "2.0",
  "method": "poker_proposeZone",
  "params": {
    "body_name": "shield_wall", 
    "material": "CONCRETE",
    "density": 2.3
  },
  "id": 4
}
```

**対応材料23種**（lib_material.dat から読み込み）:
> **材料の正は `%POKER_INSTALL_PATH%/LIB/lib_material.dat`。** 材料名は大文字小文字を無視して指定でき（内部で正式名へ正規化。`Aluminum`→`Aluminium`）、`proposeZone` の密度は省略時にカタログ密度が採用されます。全材料・ビルドアップ等価材料の詳細は [MATERIAL_SYSTEM.md](./MATERIAL_SYSTEM.md) を参照。

**標準材料（固有ビルドアップデータを持つ 13 種）**

| 材料名 | 密度 (g/cm³) |
|--------|-------------|
| Carbon | 2.2 |
| Aluminium | 2.7 |
| Iron | 7.8 |
| Copper | 8.9 |
| Tungsten | 19.0 |
| Lead | 11.0 |
| Air | 0.001205 |
| Water | 1.0 |
| Concrete | 2.1 |
| PyrexGlass | 2.23 |
| AcrylicResin | 1.19 |
| Polyethylene | 0.92 |
| Soil | 1.5 |
| VOID | -（非遮蔽領域） |

**ユーザ材料**（`Source_Dry`, `Concrete_Si/Ca`, `Heavy_concrete_T/FP/IL`, `SUS_A/B`, `Cast_Iron`）もカタログにあれば使用可。ビルドアップは光子実効Zで最近傍の標準材料を自動割当（例 `Source_Dry`→`Lead`）。

**Claude Desktop使用例**:
```
「shield_wallにコンクリート材料を設定してください。
密度は標準の2.3g/cm³でお願いします。」
```

### 📡 **Source系メソッド（線源管理）**

#### **poker_proposeSource** - 線源作成
```json
{
  "jsonrpc": "2.0",
  "method": "poker_proposeSource",
  "params": {
    "name": "co60_source",
    "type": "POINT", 
    "position": "0 0 0",
    "inventory": [
      {
        "nuclide": "Co60",
        "radioactivity": 3.7e10
      }
    ],
    "cutoff_rate": 0.0001
  },
  "id": 8
}
```

**光子の inventory の書き方**（v1.20.0 で放出率と群スペクトルを追加。POKER 2.3.6 以降）

| 書き方 | 内容 |
|---|---|
| `{ nuclide, radioactivity }` | 核種と放射能（unit.radioactivity）。子孫核種を自動で補う |
| `{ energy, spectrum, radioactivity }` | エネルギ線。`spectrum` は 1 崩壊あたりの光子数 |
| `{ energy, emission }` | エネルギ線と放出率 [1/s]。`spectrum` は割合（省略時 1） |
| `{ group_bounds, spectrum, radioactivity }` / `{ group_bounds, spectrum, emission }` | 群スペクトル。境界 n+1 個（昇順）・値 n 個。数の並びか空白区切りの文字列 |

- 1 つの項目に `radioactivity` と `emission` の両方は書けません。核種に `emission` は書けません。
- 1 つの線源に核種・エネルギ線・群を混ぜて書けます。
- 群は POKER が 1 桁あたり 50 本のエネルギ線に分けて計算します。0.01〜30 MeV の外は切り捨て、
  summary に警告 `SOURCE_ENERGY_OUT_OF_RANGE` が付きます。
- `emission` を書いた光子の項目・`group_bounds` を書くときは `poker_cui --schema` で POKER が 2.3.6 以降か
  確かめ、古ければ止めます（確かめられないときは `note`）。

```json
"inventory": [
  { "energy": 0.662, "emission": 1.0e6 },
  { "group_bounds": "0.1 0.5 1 2", "spectrum": "1 2 3", "emission": 1.0e6 }
]
```

**線源タイプ**:
| **タイプ** | **用途** | **必須パラメータ** |
|-----------|----------|------------------|
| POINT | 点線源 | position |
| SPH | 球体線源 | geometry.center, geometry.radius |
| RCC | 円柱線源 | geometry.bottom_center, geometry.height_vector, geometry.radius |
| RPP | 直方体線源 | geometry.min, geometry.max |
| BOX | ボックス線源 | geometry.vertex, geometry.edge_1, geometry.edge_2, geometry.edge_3 |

**主要核種**:
| **核種** | **半減期** | **主γ線エネルギー** | **用途** |
|---------|-----------|-------------------|---------|
| Co60 | 5.3年 | 1.17, 1.33 MeV | 標準γ線源・工業用 |
| Cs137 | 30年 | 0.662 MeV | 医療用・校正源 |
| F18 | 110分 | 0.511 MeV | PET医学診断 |
| Tc99m | 6時間 | 0.140 MeV | 核医学診断 |
| I131 | 8日 | 0.364 MeV | 甲状腺治療 |

**Claude Desktop使用例**:
```
「Co-60線源を中央に配置してください。
放射能は37GBq（1Ci相当）で設定してください。」
```

### ⚙️ **System系メソッド（システム制御）**

#### **poker_applyChanges** - 変更適用・保存
```json
{
  "jsonrpc": "2.0",
  "method": "poker_applyChanges", 
  "params": {
    "backup_comment": "CT室遮蔽モデル v1.0"
  },
  "id": 12
}
```

**自動実行処理**:
1. データ整合性チェック
2. 現在データの自動バックアップ
3. YAMLファイル更新
4. 更新内容の検証

**Claude Desktop使用例**:
```
「作成したモデルを保存してください。
コメントに『CT室遮蔽モデル v1.0』と記録してください。」
```

#### **poker_executeCalculation** - POKER計算実行
```json
{
  "jsonrpc": "2.0",
  "method": "poker_executeCalculation",
  "params": {
    "yaml_file": "shielding_model.yaml",
    "output_files": {
      "summary_file": "results_summary.yaml",
      "dose_file": "dose_distribution.yaml"
    },
    "summary_options": {
      "show_source_data": true,
      "show_total_dose": true,
      "show_parameters": false
    }
  },
  "id": 13
}
```

**📂 `yaml_file` パス解決ルール（v1.2.6）**:
- **ファイル名のみ指定**（例: `"poker.yaml"`）→ `POKER_MCP_HOME/tasks/poker.yaml` に自動解決
- **絶対パス指定**（例: `"C:\\path\\to\\model.yaml"`）→ そのまま使用（後方互換）
- `output_files` のファイル名も同様に `POKER_MCP_HOME/tasks/` 配下に自動配置

**🔴 環境変数依存性**:
- **POKER_MCP_HOME**: 作業ディレクトリ（未設定時は `~/.poker-mcp/`）
- **POKER_INSTALL_PATH**: 核種データベース `LIB/ICRP-07.NDX` と材料カタログ `LIB/lib_material.dat` の参照元、POKER実行ファイルの場所（未設定時は `C:/Poker`）
- **poker_cui**: PATH上に実行可能ファイルが必要

**計算オプション**:
- `show_source_data`: 各線源の詳細データ表示
- `show_total_dose`: 全線源の総合線量表示  
- `show_parameters`: 計算パラメータ表示

**Claude Desktop使用例**:
```
「POKERによる遮蔽計算を実行してください。
結果は線量分布データと統計サマリーで出力してください。」
```

**長い計算**: 1 回の呼び出しで計算の終了まで待つため、MCP クライアントの待ち時間の上限や
中継の上限で切られることがあります。時間のかかる計算は、非同期ジョブ
（`poker_submitCalculation`、`POKER_MCP_ASYNC=1` のとき）を使ってください。
数十秒で終わる計算は従来どおりこのメソッドを使います。

---

#### **poker_openGui** - POKER GUI 起動（v1.2.8新設）
```json
{
  "jsonrpc": "2.0",
  "method": "poker_openGui",
  "params": {
    "yaml_file": "poker.yaml"
  },
  "id": 15
}
```

**📂 動作フロー**:
1. 保留中の変更を `applyChanges` で自動保存
2. `POKER_INSTALL_PATH/POKER.exe`（デフォルト: `C:/Poker/POKER.exe`）を起動
3. `yaml_file` を引数として渡し、GUI上で入力内容を確認

**パラメータ**:
- `yaml_file`（省略可）: デフォルト `poker.yaml`。ファイル名のみ指定で `POKER_MCP_HOME/tasks/` を自動参照。

**🔴 制限・依存性**:
- **Windows 専用**（POKER.exe は Windows アプリケーション）
- **POKER_INSTALL_PATH**: POKER インストールディレクトリ（デフォルト: `C:/Poker`）
- 起動時に `POKER.exe` が無ければツール自体が登録されない（下記）。起動後に `POKER.exe` が無くなった場合は `POKER_EXE_NOT_FOUND` のエラーを返し、起動しない

**📋 登録される条件（v1.10.0）**:

次のどれかに当たると、`poker_openGui` はツール一覧から外れ、ハンドラも登録されません
（ツール名で直接呼ばれても実行しません）。

| 条件 | 理由 |
|---|---|
| `POKER_MCP_GUI` が `0` / `false` / `no` / `off` | リモート公開するサーバで設定する。サーバに POKER が入っていても、GUI はサーバの画面に開き、利用者からは見えないため |
| Windows 以外で動いている | POKER.exe は Windows 専用 |
| `POKER_INSTALL_PATH`（既定 `C:/Poker`）に `POKER.exe` が無い | 起動できないため |

- 判定はサーバの起動時に 1 回だけ行います。起動ログに
  `poker_openGui: 有効（理由）` または `poker_openGui: 無効（理由）` が出ます。
  後から POKER を入れた場合はサーバを再起動してください。
- 手元の Windows に POKER を入れた普段の環境では、従来どおり登録されます。
- POKER.exe を使うのは `poker_openGui` だけです。計算・検証・スキーマ・CAD 連携・非同期ジョブは
  `POKER_CUI.exe`（と FreeCAD）を使うため、GUI が外れても影響しません。
- 実装: `src/utils/guiConfig.js`

**Claude Desktop使用例**:
```
「現在の入力設定をGUIで確認してください」
「作成したモデルをPOKERで開いて確認してください」
```

---

### ⏳ **Job系メソッド（計算の非同期実行、v1.10.0）**

> **この 3 メソッドは `POKER_MCP_ASYNC=1`（`1` / `true` / `yes` / `on`）のときだけ登録されます。**
> 設定しなければツール一覧にも現れず、動作は v1.9.9 と同じです。

1 回のツール呼び出しで長い計算を待つと、MCP クライアントの待ち時間の上限や、リモート公開した
サーバでの中継（Cloudflare Tunnel は約 100 秒）で切られます。投入・状態確認・結果取得に分けると、
各呼び出しは数秒で終わります。

```
poker_submitCalculation → job_id
poker_getJobStatus(job_id)   … succeeded / failed になるまで間をおいて確認
poker_getJobResult(job_id)   → executeCalculation と同じ形式の結果
poker_getDoseMap(job_id, detector_name)  … グリッド検出器の線量マップ（必要なら）
```

**共通の仕組み**:
- 計算そのものは同期の `poker_executeCalculation` と同じ処理（`CalculationService.executeCalculation`）です。
  `.summary`・`.dose`・線量マップが同期実行と全行一致すること（生成日時・計算時間・`input_file` 行を除く）を
  `npm run test:jobs` で確認しています。
- ジョブは `POKER_MCP_HOME/jobs/<ジョブID>/` に置かれます。ジョブ ID は `20261013-053012-a1b2c3`
  のような形（UTC の投入日時＋乱数）で、並べると投入順になります。
- ジョブフォルダの中身: `job.json`（状態）、入力 YAML のコピー、`.paths` のコピー（指定時）、
  出力 2 つ（`.summary` / `.dose`）、`stdout.txt`、`stderr.txt`。
- 出力はジョブフォルダに書きます。作業フォルダ（`tasks/`）の `poker.yaml.summary` などは上書きしません。
- 同時実行は既定 1 件です（POKER_CUI は OpenMP で全スレッドを使うため）。超えた分は待ち行列に並びます。
  `POKER_MCP_ASYNC_CONCURRENCY` で変更できます。
- 状態は `job.json` に保存されます。サーバを再起動すると、`running` だったジョブは
  `INTERRUPTED_BY_RESTART` で `failed` になり、`queued` だったジョブは再び並んで実行されます。
- 終わったジョブは既定 7 日で自動削除されます（`POKER_MCP_JOB_RETENTION_DAYS`）。
- 1 件の打ち切り時間は既定 1440 分です（`POKER_MCP_JOB_TIMEOUT_MIN`）。

#### **poker_submitCalculation** - 計算の投入
```json
{
  "jsonrpc": "2.0",
  "method": "poker_submitCalculation",
  "params": {
    "yaml_file": "poker.yaml",
    "path_input": "poker.paths",
    "summary_options": {
      "show_source_data": true,
      "show_total_dose": true,
      "show_parameters": false
    }
  },
  "id": 16
}
```

**パラメータ**（`poker_executeCalculation` と同じ）:

| 引数 | 型 | 説明 |
|---|---|---|
| `yaml_file` | string | **必須**。ファイル名のみなら `POKER_MCP_HOME/tasks/` 配下。絶対パスも可 |
| `path_input` | string | 任意。CAD から抽出した経路ファイル（`.paths`） |
| `summary_options` | object | 任意。`show_parameters`（既定 false）/ `show_source_data`（既定 true）/ `show_total_dose`（既定 true） |
| `output_files` | object | 任意。`summary_file` / `dose_file`（ファイル名のみ、`.yaml` / `.yml`）。ジョブフォルダに置かれる。省略時は `<YAML名>.summary` / `<YAML名>.dose` |

**動作**:
1. 計算前の事前検証（同期の `poker_executeCalculation` と同じ `performPreCalculationValidation`）を投入時に行う。
   立体干渉以外の重大エラーがあれば受け付けない
2. 投入した時点の YAML（と `.paths`）をジョブフォルダにコピーし、SHA-256 を記録する
3. 待ち行列に並べ、すぐに `job_id` を返す

- **保留中の変更は含まれません。** 必要なら先に `poker_applyChanges` で確定してください。
- 投入後に YAML を編集しても、そのジョブの計算には影響しません。

**応答**:
```json
{
  "success": true,
  "message": "計算を受け付けました。poker_getJobStatus で進み具合を確認し、…",
  "job_id": "20261013-053012-a1b2c3",
  "status": "queued",
  "queue_position": 1,
  "input": {
    "yaml_file": "C:\\poker_mcp_workspace\\tasks\\poker.yaml",
    "yaml_sha256": "…",
    "path_input": "C:\\poker_mcp_workspace\\tasks\\poker.paths"
  }
}
```

`queue_position` は待機中のときの順番（1 始まり）で、空きがありすぐに実行が始まった場合は `null` です。

**失敗の返り方**:
- 事前検証で重大エラーがあった場合（`error: "CRITICAL_VALIDATION_ERRORS"`、
  `error_type: "PRE_VALIDATION_FAILED"`、`critical_errors` に一覧）は受け付けず、`isError: true` になります。
- `yaml_file` の指定漏れ・拡張子の誤り、YAML や `.paths` が見つからない、`output_files` の名前が不正、
  といった引数の誤りは、JSON-RPC のエラー（入力検証エラー）として返ります。
  `poker_executeCalculation` はこれらを `success: false`（`isError: true`）で返すので、返り方が異なります。

#### **poker_getJobStatus** - ジョブの状態
```json
{
  "jsonrpc": "2.0",
  "method": "poker_getJobStatus",
  "params": { "job_id": "20261013-053012-a1b2c3" },
  "id": 17
}
```

**パラメータ**:

| 引数 | 型 | 説明 |
|---|---|---|
| `job_id` | string | 任意。省略すると最近 20 件の一覧を返す |

**status の値**:

| status | 意味 |
|---|---|
| `queued` | 待機中（`queue_position` に順番） |
| `running` | 実行中 |
| `succeeded` | 完了 |
| `failed` | 失敗（`error` に内容） |

**応答（job_id 指定時）**:
```json
{
  "success": true,
  "job_id": "20261013-053012-a1b2c3",
  "status": "running",
  "submitted_at": "2026-10-13T05:30:12.345Z",
  "started_at": "2026-10-13T05:30:12.400Z",
  "finished_at": null,
  "queue_position": null,
  "running_seconds": 42,
  "input_file": "C:\\poker_mcp_workspace\\tasks\\poker.yaml",
  "path_input": null
}
```

**応答（job_id 省略時）**: `running`（実行中の件数）、`queued`（待機中の件数）、
`concurrency`（同時実行数）、`jobs`（最近 20 件、各要素は上と同じ項目）。

**isError**: ジョブが失敗していても、問い合わせ自体は成功なので `isError` は付きません
（`status: "failed"` と `error` で示します）。存在しない `job_id` を指定した場合は
`error_type: "JOB_NOT_FOUND"` で `isError: true` になります。

#### **poker_getJobResult** - ジョブの結果
```json
{
  "jsonrpc": "2.0",
  "method": "poker_getJobResult",
  "params": { "job_id": "20261013-053012-a1b2c3" },
  "id": 18
}
```

**パラメータ**:

| 引数 | 型 | 説明 |
|---|---|---|
| `job_id` | string | **必須**。`poker_submitCalculation` が返したジョブ ID |

**応答（完了時）**: `poker_executeCalculation` と同じ形式に、ジョブの情報が加わります。

| 項目 | 内容 |
|---|---|
| `ready` | `true` |
| `job_id`, `status`, `submitted_at`, `started_at`, `finished_at`, `running_seconds` など | ジョブ情報（`poker_getJobStatus` と同じ） |
| `result_total` | 検出器ごとの座標と線量内訳（`.summary` から構造化） |
| `dose_columns` | 線量列の一覧 |
| `calculation_warnings` / `calculation_notes` | 警告フッタ・注記（ある場合） |
| `calculation.input_file` | 投入元の YAML |
| `calculation.snapshot_file` | ジョブフォルダにコピーした YAML（実際に計算した入力） |
| `calculation.yaml_sha256` | コピーした YAML の SHA-256 |
| `calculation.execution_time_ms` / `options` | 実行時間・サマリーオプション |
| `outputs.files` | `summary_file` / `dose_file` の有無・サイズ・パス |
| `details.stdout` / `details.stderr` | POKER_CUI の出力 |

**応答（未完了時）**: `ready: false` とジョブ情報を返します。`isError` は付きません。
間をおいて `poker_getJobStatus` で確認してください。

**isError**: ジョブが失敗していれば `isError: true` になり、`ready: true`、`error`（内容）、
`error_type`（例: `INTERRUPTED_BY_RESTART`、無ければ `JOB_FAILED`）、`details`（終了コード・stdout・stderr）
を返します。存在しない `job_id` は `JOB_NOT_FOUND` で `isError: true` です。

#### **poker_getDoseMap の `dose_type`（v1.13.0）**

出力される線量の種類と並びは POKER の `lib/lib_setting.dat`（利用者が手で編集する）で決まります。
`dose_type` には、`poker_executeCalculation` の応答の `dose_columns` の `name`（lib_setting.dat の
`summary_name`。例: `E(AP)`・`Kair`・`H*(10)`・`DskinM(AP)`）を指定します。省略時は `E(AP)`（無ければ最初の線量）。

- 同じ計算の `.summary` の `result_total.columns` で `.dose` の列に名前と単位を付けます。`.summary` が
  読めないときは `.dose` の表示名を lib_setting.dat の既知の名前に当てます。
- その計算に無い種類を指定すると、`success: false` と使える種類 `available_dose_types` を返します。
- 応答の `unit` は lib_setting.dat の単位（例: Kair は µGy/h）、`dose_display` は表示名です。

v1.12.0 までは E(AP)・DskinM(AP)・H*(10) の並びを決め打ちしていたため、設定によっては別の線量の列を
返していました（2 番目が空気カーマの設定で `DskinM(AP)` を求めると Kair の値）。

#### **曲線の検出器（`curve`、POKER 2.3.5 以降、v1.19.0）**

`poker_proposeDetector`・`poker_updateDetector` で、`grid` の代わりに `curve` を書くと、曲線に沿った 1 次元の検出器になります。
最初の点は `origin`。点は 1000 個まで。`transform` は点ごとに掛かります。

| type | 書くもの | 点の置き方 | グラフの横軸 |
|---|---|---|---|
| `arc` | `center`・`axis`・`angle`・`number` | origin を center を通る axis のまわりに angle（unit の角度、右ねじ）回す。角度で等間隔 | 始点からの角度 |
| `polyline` | `through`・`number` | 整数 1 つ：全体を長さで等間隔。区間ごとの並び：各区間を等分（角の点が入る） | 曲線に沿った長さ |
| `spline` | `through`・`number` | through を通る滑らかな曲線（向心カットマル・ロム）に沿って等間隔 | 曲線に沿った長さ |
| `points` | `through` | 書いた点をそのまま | 点を結んだ長さ |

`coordinates: relative` にすると `center`・`through` を origin からのベクトルで書けます（既定 `absolute`）。

```json
{ "name": "around", "origin": "200 0 230", "show_path_trace": false,
  "curve": { "type": "arc", "center": "0 0 230", "axis": "0 0 1", "angle": 180, "number": 37 } }
```

- 提案のときに `poker_cui --schema` で POKER が曲線に対応しているか確かめ、古い POKER（2.3.4 まで）なら止めます。
- `poker_updateDetector` で `grid` を書くと `curve` は外れ、`curve` を書くと `grid` は外れます。`curve: null` で外すと点検出器になります。
- `poker_getDoseMap` は、曲線の検出器では `grid` が `[i]`、`points` に `i`・座標・横軸の値（`angle` か `length`）、
  `curve` に種類と横軸の種類・単位（`axis`・`axis_unit`）を返します。

#### **曲線を押し出した面（`extrude`、POKER 2.3.5 以降、v1.19.0）**

`curve` に `extrude`（`edge`・`number`）を足すと、曲線を `edge` の向きに押し出した 2 次元の検出器（面）になります。
`number` は押し出しの向きの点の数（両端を含む、2〜1000）です。円筒面は円弧（360 度）を軸の向きに押し出します。

```json
{ "name": "drum", "origin": "200 0 0", "show_path_trace": false,
  "curve": { "type": "arc", "center": "0 0 0", "axis": "0 0 1", "angle": 360, "number": 37 },
  "extrude": { "edge": "0 0 300", "number": 11 } }
```

- 点の並びは i + j × ni（i が曲線に沿う、j が押し出し）で、2 次元の grid と同じです。曲線が全体で `edge` と平行だと面にならないので誤りです。
- `poker_updateDetector` で `extrude: null` にすると外れます（曲線に戻る）。`grid` を書くか `curve: null` にすると `extrude` も外れます。
- `poker_getDoseMap` は `dimensionality` 2、`dims` の i・j、`grid` を [j][i] で、`points` に i・j・座標・曲線の横軸の値（`angle` か `length`）、
  `extrude` にベクトルと段の数を返します。

#### **計算する材料（`only_in`、POKER 2.3.5 以降、v1.19.0）**

`poker_proposeDetector`・`poker_updateDetector` に `only_in`（材料の名前 1 つか並び）を書くと、その材料の zone の中の点だけを計算します。
部屋の中の空気の点だけを計算し、壁の中の点を除くときなどに使います。点・grid・曲線のどの検出器にも書けます。

```json
{ "name": "floor", "origin": "-330 -330 100", "show_path_trace": false,
  "grid": [{ "edge": "660 0 0", "number": 45 }, { "edge": "0 660 0", "number": 45 }], "only_in": ["Air"] }
```

- 名前は入力の zone の材料（ATMOSPHERE を含む）から選びます（大文字小文字は区別しません）。zone に無い名前は誤りです
  （zone を提案したばかりのときは、先に `poker_applyChanges` で適用してください）。
- 境界にちょうど乗った点（壁の表面の点）は計算します。除いた点も番号と並びはそのままで、`.dose` では `NaN`、サマリーでは `excluded`
  （どの zone・材料の中か）になります。
- `poker_getDoseMap` は、除いた点の `value` を `null` にし、`excluded_points` に数を返します。`min`・`max`・`max_at` は除いた点を数えません。
- `poker_updateDetector` で `only_in: null` にすると外れます（全部の点を計算する）。
- 提案のときに `poker_cui --schema` で POKER が `only_in` に対応しているか確かめ、古い POKER（2.3.4 まで）なら止めます。
- `.paths` を読む計算（`--path-input`）とは一緒に使えません（POKER が入力の誤りにします）。

#### **poker_getDoseMap の `job_id` 引数**

非同期有効時は `poker_getDoseMap` に `job_id` 引数が付きます。指定すると、そのジョブの
ジョブフォルダにある `.dose` から線量マップを返します（`yaml_file` は無視）。

```json
{
  "jsonrpc": "2.0",
  "method": "poker_getDoseMap",
  "params": {
    "job_id": "20261013-053012-a1b2c3",
    "detector_name": "ceiling_area"
  },
  "id": 19
}
```

ジョブが `succeeded` でなければ `isError: true`（`status` に現在の状態）、存在しなければ
`JOB_NOT_FOUND` で `isError: true` になります。

**Claude Desktop使用例**:
```
「poker.yaml の計算を非同期で投入して、終わったら結果を見せてください」
「さっき投入したジョブの状態を確認してください」
```

---

## 🔍 エラーコード完全一覧

### **JSON-RPC標準エラー**
| **コード** | **意味** | **対応** |
|-----------|----------|----------|
| -32700 | Parse error | JSON構文エラー確認 |
| -32600 | Invalid Request | リクエスト形式確認 |
| -32601 | Method not found | メソッド名確認 |
| -32602 | Invalid params | パラメータ形式確認 |
| -32603 | Internal error | システム状態確認 |

### **Poker MCP固有エラー**
| **コード** | **カテゴリ** | **意味** | **対応** |
|-----------|-------------|----------|----------|
| -32010 | Body | 立体名重複 | 異なる名前で再作成 |
| -32011 | Body | 必須パラメータ不足 | パラメータ確認・追加 |
| -32012 | Body | 幾何学的不正 | 座標・寸法の確認 |
| -32020 | Zone | 立体が存在しない | 対象立体の作成確認 |
| -32021 | Zone | 材料名が無効 | 材料名スペルチェック |
| -32022 | Zone | 密度範囲外 | 0.001-30.0の範囲確認 |
| -32030 | Transform | 変換名重複 | 異なる名前で再作成 |
| -32031 | Transform | 参照立体なし | CMB式の立体存在確認 |
| -32040 | BuildupFactor | 材料重複 | 既存設定の確認 |
| -32050 | Source | 線源名重複 | 異なる名前で再作成 |
| -32051 | Source | 核種名無効 | 核種名スペルチェック |
| -32060 | Detector | 検出器名重複 | 異なる名前で再作成 |
| -32070 | Unit | 不完全な単位設定 | length・angle・density と、放射能を書くなら radioactivity を確認 |
| -32080 | System | ファイルアクセスエラー | 権限・ディスク容量確認 |
| -32081 | System | 計算実行エラー | 入力データ整合性確認 |
| -32082 | System | 環境変数未設定 | POKER_INSTALL_PATH設定確認 |
| -32083 | System | 核種データベース不在 | ICRP-07.NDXファイル確認 |
| -32084 | System | poker_cui実行失敗 | 実行ファイルパス・権限確認 |

---

## 📈 パフォーマンス・スケーラビリティ

### ⚡ **性能特性**

| **操作** | **平均応答時間** | **最大応答時間** | **メモリ使用** |
|---------|----------------|-----------------|-------------|
| 立体作成 | 8ms | 30ms | +2MB |
| 材料設定 | 6ms | 25ms | +1MB |
| 線源配置 | 10ms | 35ms | +3MB |
| 検出器配置 | 12ms | 40ms | +4MB |
| 計算実行 | 500ms-10s | データ依存 | 50-500MB |
| データ保存 | 45ms | 200ms | +10MB |

### 📊 **スケーラビリティ制限**

| **項目** | **推奨上限** | **最大上限** | **制限要因** |
|---------|-------------|-------------|-------------|
| 立体数 | 1,000個 | 10,000個 | メモリ・処理時間 |
| 材料種類 | 50種類 | 100種類 | 計算複雑度 |
| 線源数 | 100個 | 1,000個 | 計算時間 |
| 検出器数 | 100個 | 1,000個 | 出力データサイズ |
| YAMLファイルサイズ | 10MB | 100MB | パース時間 |

---

## 🎯 まとめ: API完全活用のために

### ✨ **効果的なAPI活用**

#### **開発者向け推奨事項**
1. **環境設定**: POKER_INSTALL_PATH環境変数の適切な設定
2. **エラーハンドリング**: 全APIコールで適切なエラー処理実装
3. **非同期処理**: 大量データ処理時の非同期パターン使用
4. **バッチ処理**: 複数操作の効率的なバッチ実行
5. **キャッシュ戦略**: 頻繁アクセスデータのキャッシュ活用

#### **システム統合での考慮事項**
1. **環境変数管理**: 本番・開発環境での環境変数統一管理
2. **トランザクション管理**: 複数操作の原子性確保
3. **データ同期**: 外部システムとのデータ同期戦略
4. **性能監視**: API使用パターンの継続監視
5. **障害対応**: 障害時の自動復旧・フェイルオーバー

#### **核種データベース管理**
1. **データ整合性**: ICRP-07.NDXファイルの定期的な整合性確認
2. **バージョン管理**: 核種データベースのバージョン管理体制
3. **バックアップ戦略**: データベースファイルの定期バックアップ
4. **アクセス制御**: データファイルへの適切なアクセス権限設定

### 🚀 **継続的改善**

この API 仕様書は実際の使用経験と技術進歩に基づいて継続的に改善されます。新機能の要望、性能改善の提案、バグ報告等があれば、Claude Desktop で共有してください。

**🎯 高度な活用**: この完全仕様を参照して、Poker MCP Server を最大限活用してください。

---

**📚 関連マニュアル**
- [ESSENTIAL_GUIDE.md](ESSENTIAL_GUIDE.md): 基本操作・15分スタート  
- [QUICK_REFERENCE.md](QUICK_REFERENCE.md): 日常操作早見表
- [INTEGRATION_GUIDE.md](INTEGRATION_GUIDE.md): システム統合・自動化
- [RESEARCH_WORKFLOWS.md](RESEARCH_WORKFLOWS.md): 分野別実用ワークフロー
- [TROUBLESHOOTING.md](TROUBLESHOOTING.md): 問題解決・復旧手順
