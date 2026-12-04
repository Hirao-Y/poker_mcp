# 🚀 QUICK_REFERENCE.md - 放射線遮蔽計算クイックリファレンス

**対象読者**: 放射線遮蔽研究者・実務者  
**更新日**: 2026年10月  
**バージョン**: 1.13.0 MCP Edition  
**目的**: 日常業務での迅速な参照と効率的な作業支援

---

## 📐 CAD連携（最短手順）

```javascript
// 1. CAD から YAML を生成（子孫核種・分割数・thinnedindices は自動）
poker_generateInput({ fcstd: "C:/path/to/model.FCStd" })

// 2. 経路を抽出
poker_generatePaths({ fcstd: "C:/path/to/model.FCStd" })

// 3. その経路で計算
poker_executeCalculation({ yaml_file: "poker.yaml", path_input: "poker.paths" })
```

| 困ったとき | 対処 |
|---|---|
| FreeCAD が見つからない | `FREECAD_PATH` を設定（実行ファイルでもフォルダでも可） |
| count mismatch / position mismatch | 入力を変えたら `.paths` を再生成する |
| 評価点が間引かれている | `generatePaths` が自動調整。直接 `poker_cui` なら `poker_updateThinnedIndices({ fit_for_paths: true })` |
| CSG 経由と差が出る | まずテッセレーション偏差を疑う（`deviation` を下げる） |

詳細は [CAD_RAYTRACE.md](CAD_RAYTRACE.md)、トラブル対応は
[TROUBLESHOOTING.md](TROUBLESHOOTING.md) 第2.6章。

## 📖 第1章: ツール早見表

> 既定（Windows で POKER.exe あり）は 45。`POKER_MCP_ASYNC=1` で Job 系 3 が加わり 48。
> GUI が使えない環境では `poker_openGui` が外れて 1 減る（44 / 47）。

### 🔷 Body操作系(3メソッド) - 10種類立体完全対応

| メソッド | 機能 | Claude指示例 |
|---------|------|-------------|
| **poker_proposeBody** | 新規立体作成 | 「球体を作成してください。中心(0,0,0)、半径50cm」 |
| **poker_updateBody** | 立体修正 | 「shield_wallの厚さを40cmに変更してください」 |
| **poker_deleteBody** | 立体削除 | 「test_sphereを削除」（ゾーンごと消すなら cascade=true） |

### 🧪 Zone操作系(3メソッド) - 材料設定

| メソッド | 機能 | Claude指示例 |
|---------|------|-------------|
| **poker_proposeZone** | 材料設定 | 「shield_wallにコンクリート（密度2.3(g/cm³)）を設定」 |
| **poker_updateZone** | 材料変更 | 「密度を2.5(g/cm³)に変更してください」 |
| **poker_deleteZone** | 材料削除 | 「test_sphereの材料設定を削除」 |

### 🔄 Transform操作系(3メソッド) - 幾何変換

| メソッド | 機能 | Claude指示例 |
|---------|------|-------------|
| **poker_proposeTransform** | 変換作成 | 「X軸周りに45度回転する変換を作成」 |
| **poker_updateTransform** | 変換修正 | 「回転角度を30度に変更」 |
| **poker_deleteTransform** | 変換削除 | 「rotation_transformを削除」 |

### 🧮 BuildupFactor操作系(4メソッド) - 物理補正

| メソッド | 機能 | 標準設定 |
|---------|------|---------|
| **poker_proposeBuildupFactor** | 係数設定 | スラント補正・有限媒体補正=false |
| **poker_updateBuildupFactor** | 係数変更 | 必要時のみ補正を有効化 |
| **poker_deleteBuildupFactor** | 係数削除 | 材料変更時に使用 |
| **poker_changeOrderBuildupFactor** | 順序変更 | 計算効率最適化用 |

### ☢️ Source操作系(3メソッド) - 線源管理

| メソッド | 機能 | 主要パラメータ |
|---------|------|-------------|
| **poker_proposeSource** | 線源作成 | name, type, position/geometry, inventory |
| **poker_updateSource** | 線源変更 | 放射能・位置・分割設定更新 |
| **poker_deleteSource** | 線源削除 | 削除前に影響確認 |

### 📡 Detector操作系(3メソッド) - 検出器配置

| メソッド | 機能 | 検出器タイプ |
|---------|------|-------------|
| **poker_proposeDetector** | 検出器作成 | 点・線・面・体積検出器 |
| **poker_updateDetector** | 検出器変更 | 位置・格子・トレース設定 |
| **poker_deleteDetector** | 検出器削除 | 出力への影響確認 |

### ⚙️ Unit操作系（5メソッド）- 必須 3 キー＋使うときのキー（v1.20.0）

| メソッド | 機能 | キー |
|---------|------|----------|
| **poker_proposeUnit** | 単位系作成 | 必須 length, angle, density。radioactivity（Bq〜TBq）は放射能を書く線源があるとき必須。energy（MeV/keV）・emission（1/s）は任意 |
| **poker_getUnit** | 単位系確認 | 書いてあるキーと、書いていないキーの既定値 |
| **poker_updateUnit** | 単位系変更 | 部分更新可能 |
| **poker_validateUnitIntegrity** | 整合性検証 | 必須 3 キー・radioactivity の要否・物理整合性確認 |
| **poker_analyzeUnitConversion** | 変換分析 | 単位変換係数計算 |

### 🔧 System操作系（6メソッド）- システム制御

| メソッド | 機能 | 主要機能 |
|---------|------|----------|
| **poker_applyChanges** | 変更適用 | 自動バックアップ付き保存 |
| **poker_executeCalculation** | 計算実行 | poker_cui実行・構造化result_total取得 |
| **poker_getDoseMap** | 線量マップ取得 | グリッド検出器の全評価点（1D/2D/3D）。`dose_type` は `dose_columns` の name（lib_setting.dat の設定で決まる。例 E(AP)・Kair・H*(10)）。非同期有効時は `job_id` 指定可 |
| **poker_resetYaml** | 初期化 | 3段階リセット・ATMOSPHERE保護 |
| **poker_confirmDaughterNuclides** | 子孫核種の除外・復活・手動指定 | 生成は propose/updateSource 時に自動 |
| **poker_openGui** | GUI表示 | POKER.exe起動・Windows専用。GUI が使える環境でだけ登録 |

**poker_openGui が一覧に無いとき**（判定は起動時に 1 回。起動ログに `poker_openGui: 有効／無効（理由）`）

| 条件 | 対処 |
|---|---|
| `POKER_MCP_GUI=0`（false / no / off） | リモート公開するサーバ向けの設定。手元で使うなら外す |
| Windows 以外 | POKER.exe は Windows 専用 |
| `POKER_INSTALL_PATH`（既定 `C:/Poker`）に POKER.exe が無い | パスを確認し、POKER を入れたらサーバを再起動 |

GUI が外れても、計算・検証・スキーマ・CAD 連携・非同期ジョブ（POKER_CUI.exe を使う）には影響しません。

### ⏳ Job操作系（3メソッド）- 計算の非同期実行（`POKER_MCP_ASYNC=1` のときだけ）

| メソッド | 機能 | 主要機能 |
|---------|------|----------|
| **poker_submitCalculation** | 計算を投入 | 引数は executeCalculation と同じ。すぐに `job_id` を返す |
| **poker_getJobStatus** | 状態確認 | queued / running / succeeded / failed。`job_id` 省略で最近 20 件 |
| **poker_getJobResult** | 結果取得 | executeCalculation と同じ形式。未完了なら `ready: false` |

```
poker_submitCalculation(yaml_file="poker.yaml")        # → job_id
poker_getJobStatus(job_id="20261013-053012-a1b2c3")    # 間をおいて確認
poker_getJobResult(job_id="20261013-053012-a1b2c3")    # 結果
poker_getDoseMap(job_id="...", detector_name="ceiling_area")  # 線量マップ（yaml_file は無視）
```

- 数十秒で終わる計算は従来どおり `poker_executeCalculation`。長い計算（クライアントや中継の待ち時間の上限で切られるもの）に使う
- 投入時点の YAML（と .paths）をコピーして計算。**保留中の変更は含まれない**ので先に `poker_applyChanges`
- 事前検証は投入時に実施。重大エラー（立体干渉以外）があれば受け付けない
- 出力は `POKER_MCP_HOME/jobs/<ジョブID>/` に書く（`tasks/` の `.summary` 等は上書きしない）
- 同時実行は既定 1 件、超えた分は待ち行列。終わったジョブは既定 7 日で自動削除
- 再起動すると running だったジョブは `INTERRUPTED_BY_RESTART` で failed、queued だったジョブは再実行

| 応答 | isError |
|---|---|
| getJobStatus（ジョブが failed でも） | なし |
| getJobResult 未完了（`ready: false`） | なし |
| getJobResult 失敗したジョブ | あり |
| 存在しない `job_id`（`JOB_NOT_FOUND`） | あり |

### 📜 Schema操作系（1メソッド）- ファイル書式の取得

| メソッド | 機能 | 主要機能 |
|---------|------|----------|
| **poker_getSchema** | ファイル書式を JSON Schema で取得 | `kind` = `input`（既定）/ `paths` / `summary` / `dose` |

```
poker_getSchema()                  # 入力 YAML の書式
poker_getSchema(kind="summary")    # .summary の読み方
poker_getSchema(kind="dose")       # .dose の読み方（数値表の索引は x-poker-data-layout）
```

材料名・核種名の一覧は実行環境の材料ライブラリから埋められます。
参照の解決や名前の存在確認は `poker_executeCalculation`（内部で
`poker_cui --validate`）の担当で、スキーマは書式・型・値域までを規定します。

### ⚛️ 粒子操作系（2メソッド）- 光子・中性子（v1.13.0）

| メソッド | 機能 | 主要機能 |
|---------|------|----------|
| **poker_setParticle** | 粒子の設定 | `photon`（既定）/ `neutron`。applyChanges で確定。neutron は POKER 2.3.0 以降（古い POKER では止める） |
| **poker_getParticle** | 粒子の確認 | 保留中の変更も示す |

```
poker_setParticle(particle="neutron")
poker_proposeSource(name="Cf", type="POINT", position="0 0 0",
                    inventory=[{nuclide:"Cf252", emission:2.3e9}])      # 核種と放出率 [n/s]
poker_proposeSource(name="Line", type="POINT", position="0 0 0",
                    inventory=[{energy:2.5, spectrum:1, emission:1e9}])  # エネルギ線 [MeV]
```

- 中性子の核種は Cf252・AmBe・AmBe-Large・AmBe-Sources4C・PuBe・Cm244・Cm244-Watt。材料は VOID・Air・Water・Polyethylene・Concrete・Soil・Iron・Lead（密度は目録の値と 1% 以内）
- `radioactivity` は使えない。子孫核種の自動補完はしない。`buildup_factor` は無視される
- 多層（空気・VOID を除く 2 種類以上の遮蔽材を通る経路）は計算されるが、summary に警告 `NEUTRON_MULTILAYER`
- 1 つの線源で、核種とエネルギ線・群スペクトルは混ぜられない。核種は 1 つだけ（v1.20.0。エネルギ線と群は混ぜてよい）

### ☢️ 光子の放出率・群スペクトル（v1.20.0、POKER 2.3.6 以降）

```
poker_proposeSource(name="L", type="POINT", position="0 0 0",
                    inventory=[{energy:0.662, emission:1e6}])                  # エネルギ線と放出率 [1/s]（spectrum は割合、既定 1）
poker_proposeSource(name="G", type="POINT", position="0 0 0",
                    inventory=[{group_bounds:"0.1 0.5 1 2", spectrum:"1 2 3", emission:1e6}])   # 群スペクトル（境界 n+1、値 n）
```

- 光子の項目は、核種＋radioactivity、エネルギ線（energy＋spectrum＋radioactivity か energy＋emission）、群スペクトル（group_bounds＋spectrum＋radioactivity か emission）。1 つの項目に radioactivity と emission の両方は書けない。核種に emission は書けない
- 1 つの線源に核種・エネルギ線・群を混ぜて書ける（光子）
- 群は POKER が 1 桁 50 本のエネルギ線に分けて計算する（0.01〜30 MeV の外は切り捨て、summary に警告）
- 書くときは `poker_cui --schema` で POKER が 2.3.6 以降か確かめ、古ければ止める（確かめられなければ `note` で知らせる）

### ⚛️ 中性子の有限媒質補正（2メソッド）- neutron_correction（v1.15.0）

| メソッド | 機能 | 主要機能 |
|---------|------|----------|
| **poker_setNeutronCorrection** | 補正の設定 | `use_geometry_correction`（G）・`use_finite_medium_correction`（F）。applyChanges で確定。中性子のデッキだけ。POKER 2.3.2 以降 |
| **poker_getNeutronCorrection** | 補正の確認 | 書いてある値と計算で使われる値（`effective`）。保留中の変更も示す |

```
poker_setNeutronCorrection(use_finite_medium_correction=false)   # 床・壁・天井を書いた部屋の中
poker_setNeutronCorrection(reset=true)                           # 既定（G・F とも true）に戻す
```

- 書かなければ G・F とも true（入力に書いたもの以外は何も無い野外の前提）。部屋の中の体系では F を false
- F は G と一緒のときだけ働く（G false・F true は止める）。2 次γ線は補正しない
- 2 回以上遮蔽体に入る経路・表の無い材料の経路は補正しない（summary の `NEUTRON_CORRECTION` に割合）

### 🧬 崩壊系列・放射平衡（5メソッド）- EquilibriumSheet（v1.12.0）

| メソッド | 機能 | 主要機能 |
|---------|------|----------|
| **equil_listNuclides** | 核種の一覧 | ICRP Publ.107、1,252 核種。`filter` で絞る |
| **equil_getChain** | 崩壊系列と平衡の表 | 永続・過渡・非平衡の判定。`detail="full"` でツリー |
| **equil_calculateDecay** | 経過時間後の量 | 原子数・質量・放射能（Bateman 式）、親との比、tmax |
| **equil_getSeries** | 時間変化 | 原子数または放射能。EquilibriumSheet のグラフと同じ点 |
| **equil_getEmissions** | 放出データ | 1 壊変あたりの光子の数（POKER の線源と同じ値）とベータスペクトル |

```
equil_getChain(nuclide="Cs-137")
equil_calculateDecay(nuclide="Mo-99", time="2d", initial={activity_Bq:1e10})
```

EquilibriumSheet_CUI.exe（Linux は EquilibriumSheet_CUI。POKER のインストール先）が無い環境では `EQUIL_CUI_NOT_AVAILABLE` を返します。

---

## 📐 第2章: 10種類立体タイプ

### 基本立体（使用頻度高）

#### **SPH（球体）** - 点線源遮蔽用
```yaml
name: "shield_sphere"
type: "SPH"
center: "0 0 0"      # 中心座標 [cm]
radius: 50.0         # 半径 [cm]
```

#### **RCC（直円柱）** - 配管・タンク用
```yaml
name: "storage_tank"
type: "RCC"
bottom_center: "0 0 0"       # 底面中心
height_vector: "0 0 200"     # 高さベクトル
radius: 100.0                # 半径 [cm]
```

#### **RPP（軸平行直方体）** - 室内・遮蔽壁用
```yaml
name: "room_shield"
type: "RPP"
min: "-200 -150 0"    # 最小座標
max: "200 150 250"    # 最大座標
```

### 高度立体（特殊用途）

#### **BOX（任意方向直方体）** - 傾斜構造用
```yaml
name: "tilted_shield"
type: "BOX"
vertex: "0 0 0"         # 基準点
edge_1: "100 0 0"       # エッジ1
edge_2: "0 80 0"        # エッジ2
edge_3: "0 0 50"        # エッジ3
```

#### **CMB（組み合わせ）** - 複合形状用
```yaml
name: "complex_shape"
type: "CMB"
expression: "sphere1 - cylinder1"  # 論理演算式
```

#### **TOR（トーラス）** - 環状構造用
```yaml
name: "torus_chamber"
type: "TOR"
center: "0 0 0"
normal: "0 0 1"
major_radius: 300.0
minor_radius_horizontal: 100.0
minor_radius_vertical: 100.0
```

#### **ELL（楕円体）** - 特殊形状用
```yaml
name: "ellipsoid_tank"
type: "ELL"
center: "0 0 0"
radius_vector_1: "100 0 0"  # X軸半径
radius_vector_2: "0 80 0"   # Y軸半径  
radius_vector_3: "0 0 60"   # Z軸半径
```

#### **REC（楕円柱）** - 楕円断面配管用
```yaml
name: "oval_pipe"
type: "REC"
bottom_center: "0 0 0"
height_vector: "0 0 100"
radius_vector_1: "50 0 0"
radius_vector_2: "0 30 0"
```

#### **TRC（切頭円錐）** - 漏斗型構造用
```yaml
name: "funnel_shield"
type: "TRC"
bottom_center: "0 0 0"
height_vector: "0 0 100"
bottom_radius: 50.0
top_radius: 20.0
```

#### **WED（楔形）** - 角度調整用
```yaml
name: "wedge_shield"  
type: "WED"
vertex: "0 0 0"
width_vector: "100 0 0"
depth_vector: "0 50 0"
height_vector: "0 0 80"
```

---

## 🌍 第2.5章: 環境変数設定クイックコマンド

### POKER_INSTALL_PATH環境変数

| OS | 設定コマンド | 永続化 |
|----|-----------|----- --|
| **Windows CMD** | `set POKER_INSTALL_PATH=C:/Poker` | `setx POKER_INSTALL_PATH "C:/Poker"` |
| **Windows PowerShell** | `$env:POKER_INSTALL_PATH="C:/Poker"` | システム環境変数設定 |
| **Linux/macOS** | `export POKER_INSTALL_PATH="/usr/local/share/poker"` | `echo 'export POKER_INSTALL_PATH="/usr/local/share/poker"' >> ~/.bashrc` |

### データディレクトリ構造

```
poker_mcp/
├── data/               # 核種データベース（自動作成）
│   └── ICRP-07.NDX    # ${POKER_INSTALL_PATH}/lib/からコピー
├── tasks/             # 作業ファイル（自動作成）
├── backups/           # バックアップ（自動作成）
├── jobs/              # 非同期ジョブ（POKER_MCP_ASYNC=1 のとき自動作成）
│   └── <ジョブID>/    # job.json・入力コピー・.summary/.dose・stdout.txt/stderr.txt
└── logs/              # ログファイル（自動作成）
```

### 非同期ジョブ・GUI の環境変数（v1.10.0）

| 変数 | 既定 | 内容 |
|---|---|---|
| `POKER_MCP_ASYNC` | 無効 | `1`（true / yes / on）で Job 系 3 メソッドを登録 |
| `POKER_MCP_ASYNC_CONCURRENCY` | 1 | 同時実行数 |
| `POKER_MCP_JOB_RETENTION_DAYS` | 7 | 終わったジョブを残す日数 |
| `POKER_MCP_JOB_TIMEOUT_MIN` | 1440 | 1 件の打ち切り時間（分） |
| `POKER_MCP_GUI` | （判定） | `0`（false / no / off）で `poker_openGui` を登録しない。未設定でも Windows 以外や POKER.exe 無しなら登録しない |

リモート公開するサーバの設定例:
```json
"env": {
  "POKER_MCP_HOME": "C:\\poker_mcp_workspace",
  "POKER_INSTALL_PATH": "C:/Poker",
  "POKER_MCP_ASYNC": "1",
  "POKER_MCP_GUI": "0"
}
```

### HTTP 版の起動と環境変数（v1.11.0）

別の機械から使うときの入口です。stdio 版（Claude Desktop のローカル利用）は従来どおりです。

```bash
npm run start:http                      # または node src/mcp_server_http.js
# → http://127.0.0.1:3939/mcp で待ち受け。GET /health で死活確認
npm run test:http                       # HTTP 版の試験
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"   # トークンを作る
```

| 変数 | 既定 | 内容 |
|---|---|---|
| `POKER_MCP_HTTP_HOST` | 127.0.0.1 | 待ち受けるアドレス |
| `POKER_MCP_HTTP_PORT` | 3939 | ポート（0 で空きポート） |
| `POKER_MCP_HTTP_TOKEN` | なし | `Authorization: Bearer <token>`。16 文字以上。外から届く設定では必須（無いと終了コード 2） |
| `POKER_MCP_HTTP_ALLOWED_HOSTS` | なし | 受け付ける Host 名（カンマ区切り。トンネルの公開名など） |

接続（`<token>` はサーバの `POKER_MCP_HTTP_TOKEN`）:

```bash
# Claude Code
claude mcp add --transport http poker https://poker.example.com/mcp --header "Authorization: Bearer <token>"
```

Claude Desktop からは `mcp-remote`（`--transport http-only`）を介します。設定例は
[INTEGRATION_GUIDE.md](INTEGRATION_GUIDE.md)、サーバ側の設定は [ADMIN_GUIDE.md](ADMIN_GUIDE.md) を参照してください。

### Claude Desktop設定例

```json
{
  "mcpServers": {
    "poker-mcp": {
      "command": "node",
      "args": ["C:\\Users\\yoshi\\Desktop\\poker_mcp\\src\\mcp_server_stdio_v4.js"],
      "env": {
        "POKER_INSTALL_PATH": "C:/Program Files/POKER"
      }
    }
  }
}
```

### 初回セットアップチェックリスト

- [ ] Node.js 18.0.0以上インストール確認
- [ ] POKER_INSTALL_PATH環境変数設定（オプション）
- [ ] ${POKER_INSTALL_PATH}/LIB/ICRP-07.NDX 存在確認
- [ ] claude_desktop_config.json編集
- [ ] Claude Desktop再起動
- [ ] `poker_getUnit`で動作確認

---

## 🧪 第3章: 標準材料設定

### 主要遮蔽材料（13種類対応）

> 材料は `lib_material.dat` が正。大文字小文字無視で指定可（`Aluminum`→`Aluminium`）、`proposeZone` の密度省略時はカタログ密度。全材料は [MATERIAL_SYSTEM.md](./MATERIAL_SYSTEM.md) 参照。

| 材料名 | 密度[g/cm³] | 用途 |
|--------|------------|------|
| **Concrete** | 2.1 | 一般遮蔽 |
| **Lead** | 11.0 | γ線遮蔽 |
| **Iron** | 7.8 | 構造兼遮蔽 |
| **Aluminium** | 2.7 | 軽量遮蔽 |
| **Polyethylene** | 0.92 | 中性子遮蔽 |
| **Water** | 1.0 | 減速・遮蔽 |
| **Air** | 0.001205 | 空間領域 |
| **VOID** | - | 真空領域 |

標準13種＋ユーザ材料（`Source_Dry`, `SUS_A`, `Cast_Iron` 等）に対応。

### 材料設定例
```yaml
# コンクリート遮蔽壁
concrete_wall:
  body_name: "wall"
  material: "CONCRETE"
  density: 2.3

# 鉛遮蔽（精密）
lead_shield:
  body_name: "pb_sheet"
  material: "LEAD"
  density: 11.34

# 中性子遮蔽
neutron_shield:
  body_name: "pe_block"
  material: "POLYETHYLENE" 
  density: 0.92
```

---

## ☢️ 第4章: 線源設定

### 主要核種データ

| 核種 | 半減期 | 主γ線[MeV] | 用途 |
|------|--------|-----------|------|
| **Co-60** | 5.3年 | 1.17, 1.33 | 工業・治療 |
| **Cs-137** | 30年 | 0.662 | 医療・校正 |
| **Ir-192** | 74日 | 0.317, 0.468 | NDT |
| **I-131** | 8日 | 0.364 | 甲状腺治療 |
| **F-18** | 110分 | 0.511 | PET |

### 線源タイプ別設定

#### **POINT線源（最も基本）**
```yaml
name: "co60_source"
type: "POINT"
position: "0 0 0"
inventory:
  - nuclide: "Co60"
    radioactivity: 3.7e10  # 37 GBq
cutoff_rate: 0.0001
```

#### **体積線源（実際的）**
```yaml
name: "waste_drum"
type: "RCC"
geometry:
  bottom_center: "0 0 0"
  height_vector: "0 0 85" 
  radius: 30.0
division:
  r: {type: "UNIFORM", number: 3}
  phi: {type: "UNIFORM", number: 8}
  z: {type: "UNIFORM", number: 8}
inventory:
  - nuclide: "Cs137"
    radioactivity: 3.7e11
cutoff_rate: 0.01
```

---

## 📡 第5章: 検出器配置

### 検出器タイプ

#### **点検出器（最も基本）**
```yaml
name: "control_point"
origin: "100 50 150"
show_path_trace: false
```

#### **線検出器（1次元分布）**
```yaml
name: "wall_line"
origin: "200 0 150"
grid:
  - edge: "0 500 0"    # Y方向5m
    number: 20         # 20分割
```

#### **面検出器（2次元分布）**  
```yaml
name: "ceiling_area"
origin: "0 0 300"
grid:
  - edge: "500 0 0"    # X方向5m
    number: 10
  - edge: "0 400 0"    # Y方向4m  
    number: 8
```

#### **体積検出器（3次元分布）**
```yaml
name: "room_volume" 
origin: "0 0 0"
grid:
  - edge: "500 0 0"
    number: 10
  - edge: "0 400 0" 
    number: 8
  - edge: "0 0 300"
    number: 6
```

---

## ⚙️ 第6章: 単位系管理（必須 3 キー）

### 推奨単位系パターン

#### **実用系（推奨）**
```yaml
units:
  length: "cm"          # 遮蔽計算に便利
  angle: "degree"       # 直感的
  density: "g/cm³"      # 標準
  radioactivity: "Bq"   # SI単位
```

#### **SI基本系**
```yaml
units:
  length: "m"           # SI基本
  angle: "radian"       # 数学的
  density: "g/cm³"      # 慣用
  radioactivity: "Bq"   # SI基本
```

### Unit操作の流れ
```
1. poker_proposeUnit    → 初期設定（length・angle・density 必須。放射能を書くなら radioactivity も）
2. poker_getUnit        → 現状確認
3. poker_validateUnitIntegrity → 整合性確認
4. poker_updateUnit     → 必要時変更
5. poker_analyzeUnitConversion → 変換分析
```

---

## 🔄 第7章: 標準ワークフロー

### 基本計算手順
```
1. poker_resetYaml          → 初期化
2. poker_proposeUnit        → 単位系設定
3. poker_proposeBody        → 立体作成
4. poker_proposeZone        → 材料設定
5. poker_proposeSource      → 線源配置
6. poker_proposeDetector    → 検出器配置
7. poker_applyChanges       → 保存
8. poker_executeCalculation → 計算実行
```

長い計算は 8 の代わりに `poker_submitCalculation` → `poker_getJobStatus` → `poker_getJobResult`
（`POKER_MCP_ASYNC=1` のとき）。

### 医療施設CT室例
```
Claude Desktop指示:
「CT室の遮蔽設計をお願いします。

設計仕様:
- 室寸法: 6×5×3m
- 遮蔽壁: コンクリート30cm厚、密度2.3g/cm³
- X線源: 中央配置、Co-60等価
- 評価点: 制御室、廊下、上階

標準ワークフローで実行してください。」
```

---

## ⚠️ 第8章: エラーコード対応表

### MCP固有エラー（13種類）

| エラーコード | 意味 | 対処法 |
|------------|------|--------|
| **-32064** | 立体が既に存在 | poker_updateBodyを使用 |
| **-32065** | 立体が存在しない | poker_proposeBodyを使用 |
| **-32060** | ゾーンが既に存在 | poker_updateZoneを使用 |
| **-32061** | ゾーンが存在しない | poker_proposeZoneを使用 |
| **-32070** | ビルドアップ係数重複 | poker_updateBuildupFactorを使用 |
| **-32071** | ビルドアップ係数不在 | poker_proposeBuildupFactorを使用 |
| **-32074** | 変換が既に存在 | poker_updateTransformを使用 |
| **-32075** | 変換が存在しない | poker_proposeTransformを使用 |
| **-32078** | 線源が既に存在 | poker_updateSourceを使用 |
| **-32079** | 線源が存在しない | poker_proposeSourceを使用 |
| **-32031** | CMB参照立体未定義 | 参照立体を先に作成 |
| **-32600** | 不正リクエスト | パラメータ形式確認 |
| **-32601** | メソッド不在 | ツール名確認（Job 系は `POKER_MCP_ASYNC=1`、openGui は GUI が使える環境でだけ存在） |

### ツールの失敗と isError（v1.9.9）
- ツールが `success: false` を返した失敗は MCP の `isError: true` で伝わる。本文（JSON の `success: false`, `error` 等）は従来どおり
- 引数の形式などで処理前に例外になった場合は、従来どおり JSON-RPC エラー（-32xxx）
- ハンドラが `{ success: false }` を返した場合（立体・ゾーン・線源などの検証エラー）も `isError: true`
- v1.9.8 までは CAD 系・ThinnedIndices 系・resetYaml の失敗が成功扱いになっていた

### エラー対処の原則
- propose ↔ update の使い分け
- delete前の依存関係確認  
- CMBは参照立体を先に定義
- Unit系は length・angle・density が必須。放射能（radioactivity）を書く線源があれば unit.radioactivity も

---

## 📊 第9章: poker_cui計算実行

### 基本コマンド
```bash
# 標準実行（総線量+線源別データ出力）
poker_cui -t -s poker.yaml

# 出力ファイル指定
poker_cui -t -s poker.yaml -o summary.yaml -d dose.yaml

# パラメータ確認付き
poker_cui -p -t -s poker.yaml
```

### サマリーファイル構造
```yaml
# poker.yaml.summary
入力パラメータ:        # YAML設定の記録
  bodies: [...]
  zones: [...]
  sources: [...]
  
intermediate:         # 中間計算データ
  source_1:
    detector_1: {...}
    
result:              # 線源別結果  
  source_1:
    detector_1:
      dose: 1.23e-5
      
result_total:        # 総和線量
  detector_1:
    total_dose: 2.46e-5
```

---

## 🎯 第10章: Tips & 最適化

### 計算効率化
```yaml
# カットオフ率設定指針
cutoff_rates:
  概略設計: 0.1      # 高速
  標準設計: 0.05     # バランス
  詳細設計: 0.02     # 高精度
  研究用: 0.01       # 最高精度
```

### メモリ最適化
```yaml
# 分割数指針（総分割数）
divisions:
  高速計算: <500      # 数分
  標準計算: 500-2000  # 10-30分
  高精度計算: >2000   # 1時間以上
```

### 物理的妥当性チェック
- 負の線量値 → 形状定義エラー
- 距離増加で線量増加 → 配置エラー
- 極端な値 → 単位系エラー
- 1/r²則からの逸脱 → 計算設定エラー

---

## 💡 まとめ: クイックリファレンス活用法

### ✨ **日常使用パターン**
1. **ツール早見表**で適切なメソッド選択
2. **立体タイプ表**で形状パラメータ確認
3. **エラーコード表**で迅速トラブル解決
4. **標準ワークフロー**で効率的作業実行

### 🎯 **品質保証のポイント**
- Unit操作5メソッド・ThinnedIndices操作3メソッドで単位系完全性確保
- poker_validateUnitIntegrityで整合性確認
- エラーコード即座対応でダウンタイム最小化
- 標準材料・核種データで設定ミス防止

### 🚀 **効率化の要点**
- カットオフ率の段階的設定
- 検出器タイプの適切選択
- 分割数の最適化
- 物理的妥当性の系統的確認

**このクイックリファレンスで、45 ツール・10立体・単位系を完全活用した高効率な放射線遮蔽計算を実現してください。**

---

**📚 関連マニュアル**
- [ESSENTIAL_GUIDE.md](ESSENTIAL_GUIDE.md): 基本操作・15分スタート
- [PHYSICS_REFERENCE.md](PHYSICS_REFERENCE.md): 物理的背景・理論
- [RESEARCH_WORKFLOWS.md](RESEARCH_WORKFLOWS.md): 分野別実用例
- [TROUBLESHOOTING.md](TROUBLESHOOTING.md): 問題解決・復旧
