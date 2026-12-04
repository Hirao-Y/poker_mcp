# Poker MCP Server - 放射線遮蔽計算支援ツール v1.20.0

**Claude対応** 放射線遮蔽計算用YAML入力ファイル管理ツール（45 ツール。非同期ジョブ有効時は 48）

## 🔬 概要

Poker MCP Serverは、放射線遮蔽計算の入力ファイル作成を効率化するClaude用のMCPサーバーです。複雑な3D遮蔽モデルの設計から材料配置、線源設定まで、自然言語での対話を通じて直感的に操作できます。

### 🎯 対象ユーザー
- 放射線遮蔽研究者
- 医療施設の遮蔽設計者
- 原子力施設の安全評価者
- 放射線防護の実務者

### ⚛️ 物理的背景
放射線遮蔽計算では、複雑な3D形状モデルの作成、材料物性の設定、線源配置など、多くのパラメータを正確に設定する必要があります。本ツールは、これらの設定プロセスを自動化し、計算品質の向上と作業効率化を実現します。

### 🆕 v1.15.0 新機能（中性子の有限媒質補正）
- **`poker_setNeutronCorrection` / `poker_getNeutronCorrection`**: POKER 2.3.2 の中性子の有限媒質補正（入力の最上位の `neutron_correction`）を設定・確認する。`use_geometry_correction`（G、線源が遮蔽体の外にあるときの体系補正）と `use_finite_medium_correction`（F、遮蔽体の外の検出点の補正。体系の外に何もない野外の前提）。書かなければ両方 true。床・壁・天井を書いた部屋の中の体系では F を false にする。中性子のデッキだけで使え、2 次γ線は補正しない。POKER 2.3.0 では設定の時点で止める
- `poker_setParticle(particle="photon")` で `neutron_correction` も消す

### v1.13.0 新機能（中性子線源）
- **`poker_setParticle` / `poker_getParticle`**: `particle: neutron` にすると、POKER 2.3.0 の中性子計算（部品 poker_neutron、点減衰核法で中性子と 2 次γ線）を使える。線源の inventory は `{ nuclide, emission [n/s] }`（Cf252・AmBe・AmBe-Large・AmBe-Sources4C・PuBe・Cm244・Cm244-Watt）または `{ energy [MeV], spectrum, emission }`。POKER 2.2.x では設定の時点で止める
- **修正: `poker_getDoseMap` の線量の種類**: 出力される線量の種類と並びは POKER の `lib/lib_setting.dat` で決まる。以前は E(AP)・DskinM(AP)・H*(10) の並びを決め打ちし、設定によっては別の線量の列を返していた。今は .summary の `result_total.columns` で対応づけ、無い種類には使える種類を返す
- npm で公開（`npm install -g poker-mcp`）

### 🆕 v1.12.0 新機能（崩壊系列・放射平衡）
- **`equil_*` の 5 ツール**: POKER の付属ツール EquilibriumSheet のコマンドライン版を呼び、核種の一覧・崩壊系列と放射平衡の表・Bateman 式による経過時間後の量と時間変化・放出データを返す
- 暗号化された ICRP-07.NDX からも子孫核種の自動補完の核種データベースを読む

### 🆕 v1.11.0 新機能（HTTP の入口）
- **HTTP 版 `poker-mcp-http`**: MCP の Streamable HTTP で受ける入口 `src/mcp_server_http.js`
  （`npm run start:http`）。別の機械の Claude Code や、`mcp-remote` を介した Claude Desktop から使える。
  道具の処理は stdio 版と共有し、ツール一覧と計算結果は stdio 版と同一。外から届く設定ではトークン
  （`POKER_MCP_HTTP_TOKEN`）が必須。stdio 版（Claude Desktop のローカル利用）は従来どおり。
  設定は [ADMIN_GUIDE.md](manuals/ADMIN_GUIDE.md)、接続は
  [INTEGRATION_GUIDE.md](manuals/INTEGRATION_GUIDE.md)

### 🆕 v1.10.0 新機能（リモート公開に向けて）
- **計算の非同期実行（既定では無効）**: `POKER_MCP_ASYNC=1` のときだけ
  `poker_submitCalculation` / `poker_getJobStatus` / `poker_getJobResult` が加わり、
  `poker_getDoseMap` に `job_id` が付く。長い計算を投入して後から結果を取るので、
  MCP クライアントや中継の待ち時間の上限に切られない。投入時点の入力をジョブ専用
  フォルダにコピーして計算し、結果は同期の executeCalculation と全行一致する
- **poker_openGui の登録条件**: Windows で POKER.exe が見つかり、`POKER_MCP_GUI=0` で
  ないときだけ登録。リモート公開したサーバでは `POKER_MCP_GUI=0` で外す
  （GUI がサーバの画面に開き、利用者から見えないため）

### 🆕 v1.9.9 修正
- **npm 版の generateInput**: `gen_input.py`・`scatter.py` の同梱漏れで
  `No module named 'gen_input'` になっていた問題を修正
- **失敗の通知**: ツールが `success: false` を返した失敗が、MCP の `isError: true` で伝わるように修正
  （以前は一部の応答が二重に包まれ、失敗が成功扱いだった）
- **計算エラー処理**: `_isRecoverableError` の内部エラーで本来のエラーが隠れていた問題を修正

### 🆕 v1.9.8 新機能
- **poker_getSchema**: POKER が扱う4種類のファイル（入力YAML・`.paths`・
  `.summary`・`.dose`）の書式を JSON Schema で取得。`poker_cui --schema` を
  その場で呼ぶため、実行環境の POKER の版と材料ライブラリに必ず一致する。
  材料名・核種名の一覧は `$defs` の `x-poker-names` に入る
- **getDoseMap の修正**: `.dose` の列構成を `information` から読むようになり、
  線量種別がライブラリ設定で増えた環境でも正しい列を読む

### 🆕 v1.8.0〜v1.8.3 新機能
- **CAD連携が MCP だけで完結（v1.8.0〜）**: `poker_generatePaths` で FreeCAD の
  モデルから経路を抽出し、`poker_executeCalculation` の `path_input` で計算。
  従来は FreeCAD を手で起動し `spec.json` を書く必要があった
- **FREECAD_PATH（v1.8.0）**: 環境変数 → PATH → 既定のインストール先の順で解決
- **相対パス解決の修正（v1.8.1）**: `tasks/` 配下の指定がプロセスのカレント
  ディレクトリ基準になっていた問題を修正
- **サマリー衝突の修正（v1.8.3）**: `generatePaths` と `executeCalculation` が
  同じ `.summary` を奪い合っていた問題を修正

### 🆕 v1.7.0〜v1.7.2 新機能
- **ThinnedIndices 操作系 3メソッド（v1.7.0）**: サマリー出力量の制御。
  `fit_for_paths` で入力の実数に自動設定
- **保留中の変更の可視化（v1.7.2）**: `get` 系が `pending` を併記。`propose` の
  直後に `get` を呼んでも変更が見える
- **`.paths` の座標照合（v1.7.1）**: 検出器を動かして再生成し忘れた場合を検出

### 🆕 v1.6.0 新機能
- **CAD連携レイトレース（実験的導入）**: FreeCAD のソリッドを遮蔽体系として扱う
  ツール群。`.paths` フォーマットの策定
- **材料システムのライブラリ準拠**: `lib_material.dat` を正とする

### 🆕 v1.5.0 新機能
- **poker_openGui の改善**: POKER を閉じずに表示を切り替え（POKER 2.1.1 以降）
- **偽の成功報告を修正**: 起動後の生存確認を追加

### 🆕 v1.4.0 新機能・修正
- **子孫核種の自動管理（v1.4.0）**: 親を指定すると娘が自動生成され、親の更新・削除に追随。除外は線源ごとに記録
- **ICRP-07パーサ修正（v1.4.0）**: 列位置の誤りで全1252核種の子孫核種が取得できていなかった問題を修正（→808核種が娘を持つ）
- **核種DB参照先の統一（v1.4.0）**: `POKER_INSTALL_PATH/LIB` を直接参照。コピー方式を廃止
- **poker_getDoseMap（v1.3.0）**: グリッド検出器の全評価点の線量マップを取得
- **構造化 result_total（v1.3.0）**: 計算結果を検出器ごとの構造化データで返却

### 🆕 v1.2.8 新機能・修正
- **poker_openGui 追加（v1.2.8）**: POKER.exe GUI で入力内容をビジュアル確認
- **yaml_file パス解決修正（v1.2.7）**: ファイル名のみ指定で自動解決
- **SERVER DISCONNECTED 修正（v1.2.6）**: npx 起動時の EPERM エラーを解消
- **POKER_MCP_HOME 環境変数（v1.2.6）**: 作業ディレクトリを柔軟に指定可能

### 🆕 v1.2.5 実装済み機能
- **メソッド完全実装**: Unit操作5メソッド・ThinnedIndices操作3メソッド・GUI起動を含む全機能
- **子孫核種自動追加**: ICRP-07準拠の放射平衡考慮
- **サマリーファイル完全解析**: 5セクション対応
- **エラーコード13種対応**: 即座の問題解決
- **自動修復機能**: YAMLファイル破損時の復旧

---

## 🚀 Claude Desktopでの設定方法

### 📋 前提条件
- Node.js 18.0.0以上
- Claude Desktop アプリケーション

### 🌍 環境変数設定

Poker MCP Server は主に2つの環境変数を参照します。`POKER_INSTALL_PATH` は v1.4.0 以降、核種データベースと材料カタログの参照元となるため実質必須です。v1.10.0 で、非同期ジョブと GUI の登録を制御する変数が、v1.11.0 で HTTP 版の変数が加わりました（後述）。

#### `POKER_MCP_HOME`（推奨）
作業ファイル（YAML・バックアップ・ログ）の格納先ディレクトリです。

- **デフォルト値**: `~/.poker-mcp/`（Windows: `C:\Users\<username>\.poker-mcp\`）
- **未設定時の動作**: ホームディレクトリ配下の `.poker-mcp/` フォルダを自動作成して使用
- **格納先の構造**:
  ```
  POKER_MCP_HOME/
    tasks/      # poker.yaml, pending_changes.json
    backups/    # 自動バックアップ（最大10世代）
    logs/       # error.log, combined.log
    jobs/       # 非同期ジョブ（POKER_MCP_ASYNC=1 のときだけ。既定 7 日で自動削除）
    config.json # ユーザー設定（任意）
  ```

#### `POKER_INSTALL_PATH`（実質必須）
POKERのインストールディレクトリです。以下の用途で参照されます。

- **核種データベース**: `{POKER_INSTALL_PATH}/LIB/ICRP-07.NDX` を直接参照（v1.4.0以降。コピーは行わない）
- **材料カタログ**: `{POKER_INSTALL_PATH}/LIB/lib_material.dat` を直接参照
- **POKER_CUI.exe の場所**: 線量計算の実行
- **POKER.exe の場所**: `{POKER_INSTALL_PATH}/POKER.exe`（`poker_openGui` 使用時。見つからなければ `poker_openGui` は登録されない）

- **デフォルト値**: `C:/Poker`（未設定時は `C:/Poker` を使用）

#### 非同期ジョブと GUI の制御（オプション、v1.10.0）

| 変数 | 既定 | 内容 |
|---|---|---|
| `POKER_MCP_ASYNC` | 無効 | `1` で非同期ジョブ（submitCalculation など 3 ツール）を有効にする |
| `POKER_MCP_ASYNC_CONCURRENCY` | 1 | 同時に実行する計算の数 |
| `POKER_MCP_JOB_RETENTION_DAYS` | 7 | 終わったジョブを残す日数 |
| `POKER_MCP_JOB_TIMEOUT_MIN` | 1440 | 1 件の計算の打ち切り時間 [分] |
| `POKER_MCP_GUI` | （判定） | `0` で `poker_openGui` を登録しない（リモート公開するサーバ用）。未設定でも Windows 以外や POKER.exe が無ければ登録しない |

いずれも設定しなければ、ツール一覧と動作は従来どおりです。

#### HTTP 版の設定（HTTP 版だけ、v1.11.0）

| 変数 | 既定 | 内容 |
|---|---|---|
| `POKER_MCP_HTTP_HOST` | 127.0.0.1 | 待ち受けるアドレス |
| `POKER_MCP_HTTP_PORT` | 3939 | ポート（0 で空きポート） |
| `POKER_MCP_HTTP_TOKEN` | なし | `Authorization: Bearer <token>` で照合。16 文字以上。外から届く設定では必須 |
| `POKER_MCP_HTTP_ALLOWED_HOSTS` | なし | 受け付ける Host 名（カンマ区切り。トンネルの公開名など） |

**設定例**:
```bash
# Windows (コマンドプロンプト)
set POKER_MCP_HOME=C:\Users\<username>\poker_mcp_workspace
set POKER_INSTALL_PATH=C:/Poker

# Windows (PowerShell)
$env:POKER_MCP_HOME="C:\Users\<username>\poker_mcp_workspace"
$env:POKER_INSTALL_PATH="C:/Poker"

# Linux/macOS
export POKER_MCP_HOME="$HOME/.poker-mcp"
export POKER_INSTALL_PATH="/usr/local/share/poker"
```

### ⚙️ 設定手順

#### 1. Claude Desktop設定ファイルを開く
- **Windows**: `%APPDATA%\Claude\claude_desktop_config.json`
- **macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Linux**: `~/.config/claude/claude_desktop_config.json`

#### 2. MCP設定を追加（v1.2.6以降の推奨設定）
```json
{
  "mcpServers": {
    "poker-mcp": {
      "command": "npx",
      "args": ["poker-mcp"],
      "env": {
        "POKER_MCP_HOME": "C:\\Users\\<username>\\poker_mcp_workspace",
        "POKER_INSTALL_PATH": "C:/Poker"
      }
    }
  }
}
```

- `<username>` はご自身のWindowsユーザー名に置き換えてください
- `POKER_MCP_HOME` を省略すると `C:\Users\<username>\.poker-mcp\` が自動的に使用されます
- `POKER_INSTALL_PATH` を省略すると `C:/Poker` が使用されます

> **⚠️ `cwd` の指定は不要・非推奨**  
> v1.2.5 以前は `"cwd"` でカレントディレクトリを指定する方法を案内していましたが、
> これが **SERVER DISCONNECTED の原因** でした。v1.2.6 以降は `POKER_MCP_HOME` で
> データ格納先を管理するため、`cwd` の指定は不要です。

#### 3. Claude Desktopを再起動
設定後、Claude Desktopを完全に終了して再起動してください。

#### 4. 動作確認
Claudeに「poker_getUnitで単位系を確認して」と入力し、MCPツールが利用可能か確認してください。

---

## ⚡ 15分クイックスタート

### 🧪 基本的な遮蔽計算例

#### **例1: 医療用Co-60線源の遮蔽壁設計（子孫核種考慮）**
```
「Co-60線源（放射能37GBq）の遮蔽用に、厚さ30cmのコンクリート壁を作成してください。
サイズは100cm×200cm×30cmで、密度2.3g/cm³で設定してください。
子孫核種も自動的に考慮してください。」
```

#### **例2: PET-CT施設の複合遮蔽（Unit操作活用）**
```
「PET-CT×500×300cm、壁厚: コンクリート30cm、F-18線源: 最大750MBq
Cs137を指定すれば娘核種Ba137mは自動生成されます。」
```

### ⚛️ 原子炉遮蔽評価（サマリーファイル解析）
```
「原子炉の生体遮蔽を評価し、計算後はサマリー5セクションを解析してください。
圧力容器: 内径4m、壁厚20cmの円柱、ステンレス鋼
生体遮蔽: 厚さ2m、普通コンクリート（密度2.3g/cm³）
線源: Co-60とCs-137、子孫核種も自動考慮してください。」
```

### 🔬 実験室遮蔽計画（エラーコード対処）
```
「中性子実験室の遮蔽設計で、既存の立体を更新してください。
エラーコード-32064が出た場合は自動的にpoker_updateBodyを使用してください。
単位系の整合性はpoker_validateUnitIntegrityで確認してください。」
```

---

## 📊 システム仕様

### 💻 動作要件
- **Node.js**: 18.0.0以上（推奨: 20.0.0以上）
- **メモリ**: 最小512MB（推奨: 1GB以上）
- **ディスク**: 最小100MB（推奨: 1GB以上）
- **OS**: Windows, macOS, Linux（poker_openGui は Windows 専用）

### ⚡ パフォーマンス
- **メソッド応答**: <50ms（計算実行を除く。全ツール）
- **データ保存**: <200ms
- **メモリ使用**: 40-200MB（データサイズ依存）
- **自動修復**: <1秒（YAMLファイル破損時）

### 🔒 データ安全性
- 自動バックアップ（全操作で実行）
- 変更前データの保護
- データ整合性チェック（Unit操作5メソッド・ThinnedIndices操作3メソッド）
- エラー時の自動復旧・ロールバック
- 13種エラーコードの即座対処

---

## 🔗 外部連携

### 📊 POKER計算コード連携
- YAML入力ファイル生成（全ツール対応）
- poker_cui 実行サポート（poker_executeCalculation）
- POKER.exe GUI 起動（poker_openGui、Windows専用。POKER.exe が無い環境と `POKER_MCP_GUI=0` では登録されない）
- サマリーファイル（5セクション）取得と解析
- 子孫核種の自動考慮
- ファイル書式の取得（poker_getSchema、`poker_cui --schema` を利用）

### 🐍 Python自動化対応
```python
# サマリー5セクション解析例
import yaml
with open('poker.yaml.summary', 'r') as f:
    summary = yaml.safe_load(f)
    
# 5セクションの解析
input_params = summary['入力パラメータ']
intermediate = summary['intermediate']
results = summary['result']
total_doses = summary['result_total']
```

### 📈 結果処理（v1.4.0拡張）
- サマリー5セクションの自動解析
- 線量率分布の可視化
- 規制値との自動比較
- 安全評価レポートの生成

---

## ⚠️ 注意事項

### 🔧 システム制限
- YAMLファイルサイズ: 推奨10MB以下
- 立体数: 推奨1000個以下
- 同時実行: 単一MCPセッションのみ（非同期ジョブの計算は既定で同時 1 件、`POKER_MCP_ASYNC_CONCURRENCY` で変更可）
- エラーコード: 13種類に自動対応

### 📋 データ形式
- 座標: cm単位（Unit操作で変更可能）
- 密度: g/cm³単位
- 放射能: Bq単位
- 角度: 度またはラジアン（Unit操作で設定）

### 💾 バックアップと復旧
- 自動バックアップは各操作で実行
- YAMLファイル破損時の自動修復機能
- エラーコード対応による問題解決
- 重要なデータは外部保存を推奨

---

## 📞 サポート

### 🆘 問題発生時
1. **エラーコード確認**: 主要13種類のエラーコードから対処法特定
2. **[TROUBLESHOOTING.md](manuals/TROUBLESHOOTING.md)** を確認
3. **自動修復機能**の活用（YAMLファイル破損時）
4. **Unit操作**で単位系の整合性確認

### 📧 技術サポート
- **基本操作**: [ESSENTIAL_GUIDE.md](manuals/ESSENTIAL_GUIDE.md)参照
- **ツール詳細**: [API_COMPLETE.md](manuals/API_COMPLETE.md)参照
- **子孫核種の自動管理**: [DAUGHTER_NUCLIDE_MANAGEMENT.md](DAUGHTER_NUCLIDE_MANAGEMENT.md)参照（v1.4.0）
- **物理的背景**: [PHYSICS_REFERENCE.md](manuals/PHYSICS_REFERENCE.md)参照（v1.4.0更新）
- **材料システム**: [MATERIAL_SYSTEM.md](manuals/MATERIAL_SYSTEM.md)参照（v1.8.1更新）
- **CAD連携クイックスタート**: [CAD_QUICKSTART.md](manuals/CAD_QUICKSTART.md)（最短手順）
- **CAD連携レイトレース**: [CAD_RAYTRACE.md](manuals/CAD_RAYTRACE.md) / [PATHS_FORMAT.md](manuals/PATHS_FORMAT.md)（v1.8.1）
- **POKER の内部構造**: [POKER_INTERNALS.md](manuals/POKER_INTERNALS.md)（透視線の扱い、zones と ranges の関係）
- **開発の引き継ぎ**: [HANDOVER_CAD_RAYTRACE.md](HANDOVER_CAD_RAYTRACE.md)
- **HTTP 版のサーバ設定**: [ADMIN_GUIDE.md](manuals/ADMIN_GUIDE.md)（v1.11.0）、クライアントの接続: [INTEGRATION_GUIDE.md](manuals/INTEGRATION_GUIDE.md)（v1.11.0）
- **トラブル**: [TROUBLESHOOTING.md](manuals/TROUBLESHOOTING.md)参照（HTTP 版は第2.10章、v1.11.0）

---

## 🌟 プロジェクトの価値

### ✨ 研究者への価値
- **効率化**: MCP ツールによる入力ファイル作成時間80%短縮
- **品質向上**: Unit操作5メソッド・ThinnedIndices操作3メソッドによる設定ミスゼロ化
- **精度向上**: 子孫核種自動考慮による物理的完全性
- **検証強化**: サマリー5セクション解析

### 🏢 組織への価値
- **標準化**: MCP ツールによる手法統一
- **エラー削減**: 13種エラーコード自動対処
- **知識共有**: サマリーファイル解析の形式知化
- **品質保証**: Unit操作による国際標準準拠

### 🌍 社会的価値
- **安全性向上**: 子孫核種考慮による精密計算
- **医療安全**: Unit操作による単位ミス防止
- **研究促進**: サマリーファイル解析効率化
- **教育支援**: MCP ツールによる体系的学習

---

## 📜 ライセンス

**MIT License** - 著作権 (c) 2025-2026 Yoshihiro Hirao。全文は
[LICENSE](../LICENSE) を参照してください。

このライセンスが及ぶのは本リポジトリの内容（poker-mcp）だけです。POKER itself is
obtained separately and licensed separately. FreeCAD も別途入手が必要で、
それぞれのライセンスに従います。

---

## 🔄 更新履歴

詳細は [CHANGELOG.md](../CHANGELOG.md) を参照してください。

### v1.20.0
- 単位（poker_proposeUnit・poker_updateUnit・poker_getUnit）：必須は length・angle・density の 3 つ。radioactivity に kBq・MBq・GBq・TBq、energy（MeV・keV）、emission（1/s）を書ける（POKER 2.3.6）
- 線源（poker_proposeSource・poker_updateSource）：光子の放出率（energy・emission）と群スペクトル（group_bounds・spectrum）、中性子の群スペクトル。新しい書き方を書くときは POKER が 2.3.6 以降か確かめる

### v1.19.0
- 検出器（poker_proposeDetector・poker_updateDetector・poker_getDoseMap）：曲線の検出器 curve（arc・polyline・spline・points）、曲線を押し出した面 extrude、計算する材料 only_in を書ける（POKER 2.3.5 以降。書くときは POKER の版を確かめる）
- poker_getDoseMap：曲線・押し出した面の .dose、only_in で除いた点（値は null）、英語の表示の .dose を読める

### v1.18.0
- 中性子の補正（poker_setNeutronCorrection・poker_getNeutronCorrection）：壁の中の点の補正 E（use_enclosure_correction、POKER 2.3.5）を指定できる。E は指定したときか、すでに書いてあるときだけ書き、書くときは POKER が 2.3.5 以降か確かめる

### v1.17.0
- transform の操作を POKER 2.3.4 に合わせた（回転の中心 center、rotate_by_axis_angle、rotate_by_euler、rotate_by_rpy {roll, pitch, yaw}、rotate_by_matrix は行列式 +1 だけ。旧 rpy（3 値）・eulerzxz・eulerxyz は廃止）
- 中性子の補正（poker_setNeutronCorrection）：形状補正 G と有限媒質補正 F を独立に指定できる（POKER 2.3.4）

### v1.16.0
- MCP のツールは 1.15.0 と同じ。npm には 1.15.0 を出していないので、1.14.0 から上げると 1.15.0 の変更もこの版で入る
- Web GUI（poker-gui）は POKER の Linux 版（2.3.3 以降）に同梱する形にし、このパッケージからは外した

### v1.15.0
- 中性子の有限媒質補正（poker_setNeutronCorrection / poker_getNeutronCorrection）。POKER 2.3.2 以降

### v1.14.0
- Windows 依存をなくし Linux でも動くようにした（POKER 2.3.0 の poker_cui の Linux 版と組み合わせる）

### v1.13.0
- 中性子線源（poker_setParticle / poker_getParticle、inventory の emission・エネルギ線）。POKER 2.3.0 以降
- getDoseMap の dose_type を lib_setting.dat の設定どおりに対応づける修正

### v1.12.0
- 崩壊系列・放射平衡の equil_* 5 ツール（EquilibriumSheet_CUI）

### v1.11.0
- HTTP（MCP の Streamable HTTP）で受ける入口 `poker-mcp-http`。トークン認証、Host・Origin の検査

### v1.10.0
- 計算の非同期実行（submitCalculation / getJobStatus / getJobResult、getDoseMap の job_id）。POKER_MCP_ASYNC=1 のときだけ有効

### v1.9.9
- npm パッケージに gen_input.py と scatter.py を同梱（generateInput が npm 版で動かなかった）
- ツールの失敗が isError として伝わるよう修正
- executeCalculation の計算エラー処理が落ちていた問題を修正

### v1.9.8
- poker_getSchema（ファイル書式を JSON Schema で取得）
- getDoseMap が `.dose` の列構成を `information` から読むよう修正

### v1.9.0〜v1.9.7
- poker_generateInput（CAD から入力 YAML を生成）
- generatePaths が thinnedindices を自動調整

### v1.8.0〜v1.8.3
- CAD連携が MCP だけで完結（generatePaths と path_input）
- FREECAD_PATH 環境変数、相対パス解決とサマリー衝突の修正

### v1.7.0〜v1.7.2
- ThinnedIndices 操作系3メソッド、保留中の変更の可視化

### v1.6.0
- CAD連携レイトレースのツール群、材料システムの lib_material.dat 準拠

### v1.5.0
- poker_openGui で POKER を閉じずに表示を切り替え

### v1.4.0
- 子孫核種の自動管理（親の更新・削除に追随、除外は線源ごと）
- ICRP-07パーサの列位置誤りを修正、核種DBを POKER_INSTALL_PATH/LIB から直接参照

### v1.3.0
- poker_getDoseMap、構造化 result_total、材料カタログ統合

### v1.2.5〜v1.2.8
- poker_openGui 追加、Unit操作5メソッド、子孫核種自動追加
- SERVER DISCONNECTED 修正、POKER_MCP_HOME 環境変数、yaml_file パス自動解決

---

**🚀 今すぐ始める**: Claude Desktopで「poker_getUnitで単位系を確認して」と入力
**📚 詳細学習**: [manuals/](manuals/)フォルダの各マニュアル参照
**⚡ 素早く参照**: [QUICK_REFERENCE.md](manuals/QUICK_REFERENCE.md)で全ツール確認
**💡 NPX使用**: [NPX_USAGE.md](NPX_USAGE.md)でNPXインストール方法を確認