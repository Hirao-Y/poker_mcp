# ⚠️ トラブルシューティング - Poker MCP

**対象**: 全ユーザー（問題解決時）  
**バージョン**: 1.13.0 MCP Edition  
**最終更新**: 2026年10月  
**使用方法**: Claude Desktop + MCP通信 (既定 45 ツール。非同期ジョブ有効時 48、poker_openGui が外れる環境ではそれぞれ 1 減)

---

## 🎯 このガイドの使い方

### 🆘 **緊急時対応設計**
- **症状別索引**: 起こった現象からすぐに解決法を見つける
- **エラーコード一覧**: MCP固有のエラーコードと対処法
- **段階的診断**: 簡単なチェックから高度な診断まで
- **即座実行**: Claude Desktopで直接実行可能な指示

### ⚡ **使用手順**
1. **症状またはエラーコードから該当セクションを特定**
2. **記載された指示をClaude Desktopで実行**
3. **解決しない場合は次の段階へ進む**
4. **解決後は予防策を実施**

---

## 🚨 第1章: MCP固有エラーコード一覧

### エラーコード対応表

| エラーコード | 意味 | 対処法 |
|------------|------|--------|
| -32064 | 立体が既に存在 | poker_updateBodyを使用 |
| -32065 | 立体が存在しない | poker_proposeBodyを使用 |
| -32060 | ゾーンが既に存在 | poker_updateZoneを使用 |
| -32061 | ゾーンが存在しない | poker_proposeZoneを使用 |
| -32070 | ビルドアップ係数が既に存在 | poker_updateBuildupFactorを使用 |
| -32071 | ビルドアップ係数が存在しない | poker_proposeBuildupFactorを使用 |
| -32074 | 変換が既に存在 | poker_updateTransformを使用 |
| -32075 | 変換が存在しない | poker_proposeTransformを使用 |
| -32078 | 線源が既に存在 | poker_updateSourceを使用 |
| -32079 | 線源が存在しない | poker_proposeSourceを使用 |
| -32031 | CMB参照立体が未定義 | 参照する立体を先に定義 |
| -32600 | 不正なリクエスト | パラメータ形式確認 |
| -32601 | メソッドが見つからない | メソッド名確認（ツール一覧（API_COMPLETE）参照。ジョブ系 3 メソッドは POKER_MCP_ASYNC=1 のときだけ、poker_openGui は GUI が使える環境でだけ登録 → 第2.8章・第2.9章） |

### ⚛️ 中性子線源・線量の種類（v1.13.0）

| エラーメッセージ | 原因 | 対処法 |
|------------------|------|--------|
| この POKER（版 2.2.x）は中性子線源（particle: neutron）に対応していません。POKER 2.3.0 以降が必要です | PATH 上の poker_cui が古い | POKER 2.3.0 以降を入れ、PATH と POKER_INSTALL_PATH をその版に向けてサーバを再起動。光子の計算なら `poker_setParticle(particle="photon")` |
| 光子の核種は radioactivity で書きます（emission は使えません）… | 光子の入力で核種に `emission` を書いた（v1.20.0。エネルギ線・群の `emission` は光子の放出率 [1/s] として使える） | 中性子なら先に setParticle。光子の核種なら `radioactivity` で書く |
| particle: neutron のデッキでは inventory を emission [n/s] で書きます（radioactivity は使えません） | 中性子の入力で `radioactivity` を使った | `emission` [n/s] で書く |
| この POKER（版 2.3.0）は中性子の有限媒質補正の設定（neutron_correction）に対応していません。POKER 2.3.2 以降が必要です | PATH 上の poker_cui が 2.3.2 より古い（v1.15.0） | POKER 2.3.2 以降を入れ、PATH と POKER_INSTALL_PATH をその版に向けてサーバを再起動。2.3.0 には補正が無いので、設定しないまま計算すると補正なしの値になる |
| neutron_correction は中性子のデッキ（particle: neutron）だけに書けます | 光子の入力で補正を設定しようとした | 中性子の計算なら先に `poker_setParticle(particle="neutron")` |
| use_finite_medium_correction（F）は use_geometry_correction（G）と一緒のときだけ使えます | G false・F true を指定した | F を使うなら G も true。補正をすべて切るなら G・F とも false |
| 1 つの項目に radioactivity と emission の両方は書けません | 1 つの項目に両方を書いた（v1.20.0） | どちらか一方にする。光子では項目ごとに放射能と放出率を選べる（線源の中で混ぜるのはよい） |
| 中性子の線源では、核種と、エネルギ線・群スペクトルを 1 つの線源に混ぜられません | 中性子の 1 つの線源に核種とエネルギ線・群を書いた（v1.20.0） | 線源を分ける |
| 中性子の線源には核種を 1 つだけ書けます | 中性子の 1 つの線源に核種を 2 つ以上書いた（v1.20.0） | 核種ごとに線源を分ける |
| 中性子の材料・核種・密度のエラー（計算時に POKER が出す） | 中性子の目録に無い材料・核種、または密度が目録と 1% 以上違う | `poker_getSchema` の `properties.particle` の `x-poker-neutron-materials` / `x-poker-neutron-nuclides` を確認 |
| getDoseMap: dose_type '…' はこの計算の .dose にありません | 出力される線量は POKER の `lib/lib_setting.dat` の設定で決まり、その種類が出力されていない | 応答の `available_dose_types` から選ぶ。別の線量が必要なら lib_setting.dat を編集して計算し直す |

### ☢️ 単位・放出率・群スペクトル（v1.20.0、POKER 2.3.6）

| エラーメッセージ | 原因 | 対処法 |
|------------------|------|--------|
| この POKER（版 2.3.5）は 光子の放出率（emission）／群スペクトル（group_bounds）／unit の energy・emission に対応していません。POKER 2.3.6 以降が必要です | PATH 上の poker_cui が 2.3.6 より古い | POKER 2.3.6 以降を入れ、PATH と POKER_INSTALL_PATH をその版に向けてサーバを再起動。古い POKER のままなら放射能（radioactivity）とエネルギ線で書く |
| unit.radioactivity is required because an inventory item gives radioactivity | 放射能（`radioactivity`）を書いた線源があるのに、単位に `radioactivity` が無い（`poker_getUnit` の `integrity` が `radioactivity-missing`） | `poker_updateUnit(radioactivity="Bq")` などで書く |
| Missing required unit keys: … | 単位の必須キーが無い | v1.20.0 から必須は length・angle・density の 3 つ（radioactivity は使うときだけ） |

summary の警告 `SOURCE_ENERGY_OUT_OF_RANGE` は、エネルギ線・群スペクトルの一部が 0.01〜30 MeV の外にあり、その分を計算に入れていないことを示します。

summary の警告 `NEUTRON_MULTILAYER` は、2 種類以上の遮蔽材（空気・VOID を除く）を通る経路があり、中性子の計算の適用範囲外であることを示します。計算結果は出ますが、多層の経路から来る線量の割合（評価点ごと）を確かめ、大きい場合は別の手段（モンテカルロ計算など）で確認してください。

### 🗂️ データファイル関連エラー

| エラーメッセージ | 原因 | 対処法 |
|------------------|------|--------|
| MISSING_SOURCE_FILE | POKER_INSTALL_PATHが不正またはファイル不存在 | 環境変数設定・ファイル存在確認 |
| ENOENT: no such file | ${POKER_INSTALL_PATH}/LIB/ICRP-07.NDX が見つからない | POKER_INSTALL_PATH を確認 |
| EACCES: permission denied | ファイル書き込み権限不足 | dataディレクトリ権限確認 |
| Database loading failed | 核種データベース読み込み失敗 | ファイル完全性・形式確認 |

### エラー対処の基本パターン

```
Claude Desktop 指示:
「エラーコード -32064 が発生しました。適切な対処を実行してください。

エラー診断:
1. エラーの意味: 立体が既に存在
2. 発生原因: poker_proposeBodyで既存名を使用
3. 対処法: 
   - 新規作成の場合: 別の名前を使用
   - 更新の場合: poker_updateBodyを使用
   
実行:
poker_updateBody で既存立体のパラメータを更新してください。」
```

---

## 🚨 第1.5章: SERVER DISCONNECTED（起動失敗）

> **v1.2.6で修正済みの既知バグです。** このセクションは v1.2.5 以前からアップデートしていない
> ユーザー向け、または新規インストール時の参考として残しています。

### 症状
- Claude Desktop に **"SERVER DISCONNECTED"** と表示される
- MCP ツール（`poker_*`）が一切使用できない
- コマンドプロンプトで `npx poker-mcp` を実行すると以下のエラーが出る:
  ```
  Error: EPERM: operation not permitted, mkdir 'C:\Windows\System32\logs'
  ```
  または:
  ```
  Error: EPERM: operation not permitted, mkdir 'C:\Windows\System32\backups'
  ```

### 原因
`npx` でサーバーを起動する際、カレントディレクトリが `C:\Windows\System32` に
設定されます。v1.2.5 以前のコードは相対パス（`logs/`・`backups/` など）でフォルダを
作成しようとするため、システムフォルダへの書き込み権限エラーが発生し、
サーバーが無音のまま終了していました。

### 解決手順

**Step 1: バージョンを確認する**
```bash
npm view poker-mcp version
# 公開中の最新版が表示される（2026年11月時点では 1.19.0）
```
1.2.5 以前の場合は Step 2 へ。

**Step 2: npmキャッシュをクリアして最新版を取得する**
```bash
npm cache clean --force
npx poker-mcp
```

**Step 3: `claude_desktop_config.json` を確認・修正する**

設定ファイルを開く:
```
Windows: %APPDATA%\Claude\claude_desktop_config.json
```

`cwd` の記述があれば削除し、`env.POKER_MCP_HOME` に切り替える:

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

**Step 4: `POKER_MCP_HOME` に指定したフォルダを作成する**
```bash
mkdir C:\Users\<username>\poker_mcp_workspace
```

**Step 5: Claude Desktop を再起動する**

### 確認方法
ログファイルの末尾に以下が記録されていれば正常起動:
```
{"message":"Poker MCP Server started on stdio",...}
```

ログの場所:
```bash
# Windows（デフォルト）
type %USERPROFILE%\.poker-mcp\logs\combined.log

# POKER_MCP_HOME を設定した場合
type C:\Users\<username>\poker_mcp_workspace\logs\combined.log
```

---

## 🔴 第2章: 緊急度別問題分類

### 🔴 **緊急度: 高（即座対応必要）**

#### **問題A1: MCPサーバーが認識されない**
```
症状:
- Claude Desktopでpoker_から始まるメソッドが使用できない
- 「ツールが見つかりません」エラー
- MCP接続タイムアウト

即座対応:
「MCPサーバー接続の緊急診断を実行してください：

1. 設定ファイル確認:
   パス: %APPDATA%\Claude\claude_desktop_config.json
   
2. 設定内容確認（v1.2.6推奨設定）:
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
   ※ cwd の指定は不要です（あれば削除してください）

3. ログファイルでエラーを確認:
   type %USERPROFILE%\.poker-mcp\logs\error.log
   
4. サーバー直接起動テスト:
   コマンドプロンプトで:
   npx poker-mcp
   （エラーがあれば画面に表示されます）
   
5. Claude Desktop再起動:
   - アプリケーション完全終了
   - 再起動後にpoker_getUnitでテスト

各ステップの結果を報告してください。」
```

#### **問題A2: poker_cui実行エラー**
```
症状:
- poker_executeCalculation でエラー
- 「poker_cui not found」メッセージ
- 計算が開始されない

即座対応:
「poker_cui実行問題の診断と修復:

1. poker_cuiの存在確認:
   - 実行ファイルパス確認
   - 実行権限確認

2. コマンドライン直接テスト:
   poker_cui -t -s tasks/poker.yaml
   
3. エラーメッセージ分析:
   - 'not found': パス設定問題
   - 'permission denied': 権限問題
   - 'invalid format': YAMLフォーマット問題

4. 環境変数設定:
   PATH環境変数にpoker_cuiパス追加

修復を実行してください。」
```

#### **問題A3: YAMLファイル破損**
```
症状:
- 「YAML parse error」メッセージ
- poker_applyChanges失敗
- ファイルが読み込めない

緊急復旧:
「YAMLファイル緊急復旧を実行:

1. バックアップ確認:
   tasks/backups/ フォルダの最新バックアップ特定

2. pending_changes.json確認:
   保留中の変更内容確認

3. 手動復旧:
   - バックアップからコピー
   - pending_changes適用
   
4. インデント修正:
   - スペース2個で統一
   - タブ文字を除去

5. 予約語チェック:
   - ATMOSPHERE使用箇所確認
   - 循環参照（CMB）確認

復旧を完了してください。」
```

---

### 🟡 **緊急度: 中（早期対応推奨）**

#### **問題B1: メモリ不足エラー**
```
症状:
- 大規模計算で「Out of memory」
- 計算途中で停止
- システムが重くなる

対処法:
「メモリ問題の段階的解決:

1. 即座の対策:
   - cutoff_rate を 0.0001 → 0.001 に増加
   - 検出器数を削減（格子を粗く）
   
2. 分割計算実装:
   # 線源を分割
   poker_resetYaml(level="minimal")
   for source_group in source_groups:
       poker_proposeSource(source_group)
       poker_executeCalculation()
       結果保存
   
3. 最適化設定:
   - show_path_trace: false に設定
   - 不要な中間データ削除

実装してください。」
```

#### **問題B2: 計算結果の異常値**
```
症状:
- 負の線量値
- 極端に大きい/小さい値
- 距離増加で線量増加

診断と修正:
「物理的異常値の系統的診断:

1. 負の線量値:
   - 形状定義の重なりチェック
   - CMB演算式の確認
   - poker_updateBody で修正

2. 極端な値（>1e10 or <1e-20）:
   - 単位系確認: poker_getUnit
   - 放射能単位確認（Bq単位）
   - poker_validateUnitIntegrity実行

3. 距離依存異常:
   - 線源位置確認
   - 検出器配置確認
   - 座標系の一貫性確認

4. 物理的妥当性チェック:
   - 1/r²則の確認
   - 遮蔽効果の確認
   - ビルドアップ係数の妥当性

修正を実施してください。」
```

#### **問題B3: ツールの使い分け迷い**
```
症状:
- proposeとupdateの使い分けが不明
- どのメソッドを使うべきか分からない
- エラーコードが頻発

判断基準:
「ツールの適切な使い分けガイド:

【propose vs update vs delete】
新規作成 → propose
既存修正 → update  
削除 → delete

【使用順序の原則】
1. Body定義 → Zone設定 → Source配置 → Detector設置
2. Unit設定は最初に実行
3. BuildupFactorは材料使用前に設定
4. applyChangesで変更確定

【Unit操作5メソッド・ThinnedIndices操作3メソッドの順序】
1. proposeUnit: 初期設定
2. getUnit: 現状確認
3. validateUnitIntegrity: 整合性確認
4. analyzeUnitConversion: 変換分析
5. updateUnit: 必要時のみ変更

【エラー時の切り替え】
-32064 → proposeからupdateへ
-32065 → updateからproposeへ

この原則に従って操作してください。」
```

---

### 🟢 **緊急度: 低（計画的対応）**

#### **問題C1: 計算速度の改善**
```
症状:
- 計算に時間がかかる
- 応答が遅い
- タイムアウトが発生

最適化:
「計算パフォーマンス最適化:

1. カットオフレート調整:
   概略計算: 0.01
   標準計算: 0.001
   詳細計算: 0.0001

2. 検出器最適化:
   - 点検出器優先使用
   - 格子数の適切化（10×10程度）
   - show_path_trace無効化

3. 段階的詳細化:
   粗い計算 → ホットスポット特定 → 詳細計算

実装してください。」
```

> **v1.10.0**: 計算そのものは速くならなくても、1 回の呼び出しで長く待つことによる
> タイムアウトは避けられます。サーバが `POKER_MCP_ASYNC=1` で起動していれば、
> `poker_submitCalculation` → `poker_getJobStatus` → `poker_getJobResult` に分けて
> 実行できます（各呼び出しは数秒で終わる）。詳しくは第2.8章。

---

## 🗂️ 第2.5章: 環境変数・データファイル関連問題

### 🔴 **問題E1: POKER_INSTALL_PATH環境変数未設定**
```
症状:
- 「MISSING_SOURCE_FILE」エラー
- 「${POKER_INSTALL_PATH}/LIB/ICRP-07.NDX not found」メッセージ
- 核種データベース読み込み失敗

診断・対処:
「環境変数設定の緊急確認を実行してください：

1. 環境変数確認:
   Windows: echo %POKER_INSTALL_PATH%
   Linux/macOS: echo $POKER_INSTALL_PATH
   
2. 環境変数未設定の場合:
   Windows CMD: set POKER_INSTALL_PATH=C:/Poker
   Windows PS: $env:POKER_INSTALL_PATH="C:/Poker"
   Linux/macOS: export POKER_INSTALL_PATH="/usr/local/share/poker"
   
3. ソースファイル存在確認:
   パス確認: %POKER_INSTALL_PATH%\LIB\ICRP-07.NDX
   ファイル確認: dir "%POKER_INSTALL_PATH%\LIB\ICRP-07.NDX"
   
4. Claude Desktop設定更新:
   claude_desktop_config.jsonのenvセクションに追加:
   "env": {
     "POKER_INSTALL_PATH": "C:/Program Files/POKER"
   }
   
5. Claude Desktop再起動・確認」
```

### 🔴 **問題E2: データファイル権限問題**
```
症状:
- 「EACCES: permission denied」エラー
- dataディレクトリ作成失敗
- ファイルコピー失敗

即座対処:
「データファイル権限修復を実行してください：

1. ディレクトリ権限確認:
   Windows: dir "%POKER_MCP_HOME%\tasks" /Q
   Linux: ls -la "$POKER_MCP_HOME/tasks/"
   
2. 権限修復:
   Windows: 
   icacls "%POKER_MCP_HOME%\tasks" /grant %USERNAME%:F
   
   Linux/macOS:
   chmod 755 "$POKER_MCP_HOME/tasks/"
   chown $USER:$USER "$POKER_MCP_HOME/tasks/"
   
3. 親ディレクトリ権限確認:
   mkdir権限の確保
   
4. MCPサーバー再起動」
```

### 🟠 **問題E3: 核種データベースファイル破損**
```
症状:
- 「Database loading failed」エラー
- ICRP-07.NDX読み込み失敗
- 子孫核種機能無効

診断・修復:
「データベースファイル完全性チェックを実行してください：

1. ファイル存在・サイズ確認:
   Windows: dir "%POKER_INSTALL_PATH%\LIB\ICRP-07.NDX"
   予想サイズ: 約285KB (285,684 bytes)
   
2. ファイル完全性確認:
   Windows: certutil -hashfile "%POKER_INSTALL_PATH%\LIB\ICRP-07.NDX" MD5
   Linux: md5sum "$POKER_INSTALL_PATH/LIB/ICRP-07.NDX"
   
3. 破損ファイルの再配置:
   POKER本体を再インストールしてLIBを復元
   （MCP側にコピーは無いため再起動では復旧しません）
   
4. 手動ファイル配置:
   起動ログで「source: POKER_INSTALL_PATH/LIB」を確認
   
5. 動作確認:
   poker_confirmDaughterNuclidesで子孫核種機能テスト」
```

### 🟠 **問題E4: 環境変数設定の永続化**
```
症状:
- 再起動後に環境変数が失われる
- セッション終了で設定リセット
- Claude Desktop起動時に環境変数未設定

永続化設定:
「環境変数永続化設定を実行してください：

1. Windows永続化:
   システム環境変数設定:
   setx POKER_INSTALL_PATH "C:/Poker"
   
   またはGUI設定:
   システムプロパティ → 環境変数 → システム環境変数

2. Linux/macOS永続化:
   ~/.bashrc または ~/.profile に追加:
   echo 'export POKER_INSTALL_PATH="/usr/local/share/poker"' >> ~/.bashrc
   source ~/.bashrc
   
3. Claude Desktop設定永続化:
   claude_desktop_config.jsonでの確実な設定
   
4. 設定確認:
   新規ターミナル・セッションで環境変数確認」
```

---

## 🧭 第2.6章: CAD連携レイトレース（`.paths`）関連

FreeCAD から抽出した経路で計算する `--path-input` で遭遇しやすい問題です。
いずれも**計算前に検出されて停止**します。静かに誤った結果が出ることはありません。

### 🔴 **問題P1: source point count mismatch**

```
source point count mismatch for 'SpentFuel': paths=3840 input=1920
(regenerate the .paths file for the current input)
```

**原因**: 入力 YAML の線源分割定義を変えた後、`.paths` を再生成していません。

**対処**: `.paths` を作り直します。

```bash
poker_cui model.yaml -p -t                       # 分割点を出力し直す
freecadcmd -c "... gen_paths.main('spec.json')"  # .paths を再生成
```

**よくある誤解**: `input=9` と出た場合、分割点ではなく**仮想点線源**の数です。
`poker_cui` に `-p` を付け忘れると `point_source:` が出力されず、`gen_paths.py`
が読めません。

### 🔴 **問題P2: detector / source point position mismatch**

```
detector position mismatch at index 3 ('D_side_r200'):
  paths=200 0 230 input=250 0 230
```

**原因**: 検出器を動かした、または線源の分割の刻み方を変えた後、`.paths` を
再生成していません。**件数が同じでも座標が違えば検出されます**（r2×φ4×z3 と
r3×φ4×z2 はどちらも 24 点）。

**対処**: 問題P1 と同じく `.paths` を再生成します。

**なぜ座標まで見るか**: 件数だけでは通り抜け、経路の層厚は動かす前の幾何のまま
なので、静かに誤った線量が出るためです。

### 🟠 **問題P3: 評価点が間引かれている**

```
評価点が間引かれています: model.yaml.summary
入力の thinnedindices.detectorgrid を評価点数以上にして poker_cui を -p 付きで
再実行してください
```

**原因**: `.summary` の出力件数が既定値（`sourcepoint` 10、`detectorgrid` 10、
`detectorevaluation` 5）で間引かれており、全点が得られません。

**対処**: `poker_generatePaths` を使っていれば自動で合わせるので、この問題は
起きません。`poker_cui` を直接叩いて `.paths` を作る場合は、先に MCP から
入力の実数に合わせます。

```javascript
poker_updateThinnedIndices({ fit_for_paths: true })
poker_applyChanges()
```

その後 `poker_cui model.yaml -p -t` を実行し直してから `.paths` を生成します。

### 🟠 **問題P4: ビルドアップ材料が見つからない**

```
入力で定義されたビルドアップ材料：Iron がビルドアップ係数データの中に在りません
```

**原因**: 入力 YAML の `buildup_factor` で指定した層数と、経路の実際の材質構成が
合っていません。`numlayers: 2` を指定したのに 2 層データ（`Lead-Iron` のような
組み合わせ名）が登録されていない場合などです。

**対処**: `lib_setting.dat` の `buildup_material` に該当の組み合わせがあるか
確認します。単層で足りる場合は `numlayers` の指定を外してください。

### 🟠 **問題P5: material 'X' is not defined in the input YAML**

```
material 'Concrete' in the paths file is not defined in the input YAML
(no density available)
```

**原因**: CAD モデルに `.paths` 生成時点で存在した材質が、入力 YAML のゾーン定義に
ありません。密度が決まらないので中止します。

**対処**: YAML にその材質のゾーンを足すか、`.paths` の `materials` に `density` を
書きます。CAD 側で材質を変更した場合は `.paths` の再生成も必要です。

### 🟢 **問題P6: 線量が CSG 経由と食い違う**

`.paths` 経由と CSG 経由で線量に差が出る場合、まず**テッセレーション偏差**を
疑ってください。曲面を三角形で近似する際の誤差です。

| 体系 | 偏差 0.5 mm での差 |
|---|---|
| 平板 | 0.005% |
| 円筒 | 0.23% |
| 球 | 0.63% |

**球面や複曲面が支配的な体系では偏差を下げます**（`spec.json` の `deviation`）。
球殻の実測で 0.1 mm なら 0.045%、0.02 mm なら 0.036% まで縮みます。

これを超える差（数%以上）が出る場合は、材質の対応付けや密度の指定を確認して
ください。`poker_cui ... --path-input ... -p` の入力エコーで、`zone:` に反映された
材質と密度が見えます。

---

## 🩹 第2.7章: v1.9.9 で修正された不具合

v1.9.8 以前を使っていて次の症状が出る場合は、v1.9.9 以降に更新してください
（`npm cache clean --force` の後に Claude Desktop を再起動）。

### 🔴 **問題F1: generateInput が `No module named 'gen_input'` で失敗する**

```
ModuleNotFoundError: No module named 'gen_input'
```

**対象**: npm から入れた poker-mcp v1.9.8 以前（`npx poker-mcp` で起動している場合）。
リポジトリを clone して動かしている場合は起きません。

**原因**: `poker_generateInput` が使う `tools/gen_input.py`（と `tools/scatter.py`）が
npm パッケージに含まれていませんでした。

**対処**: v1.9.9 以降に更新します。v1.9.9 から両ファイルを同梱しています。

### 🔴 **問題F2: ツールが成功と報告したのに実際は失敗していた／失敗後も AI が先へ進む**

**症状**: CAD 系（`poker_generateInput` / `poker_generatePaths`）、ThinnedIndices 系、
`poker_resetYaml` などで、応答の本文には失敗が書かれているのに、AI が成功として扱い、
次の手順へ進んでしまう。

**原因**: v1.9.8 以前は、これらのツールの応答が二重に包まれていたため、MCP の
`isError` が本文の中に埋もれ、失敗が成功として伝わっていました。また、ハンドラが
`{ success: false, ... }` を返した場合（立体・ゾーン・線源などの検証エラー）にも
`isError` が付いていませんでした。

**対処**: v1.9.9 以降に更新します。ツールが返した失敗（`success: false`）は MCP の `isError: true` として
伝わります（本文の JSON は従来どおり。引数の誤りなどで処理前に例外になった場合は JSON-RPC エラー）。古い版を使い続ける場合は、各応答の `success` を確認し、
`false` なら先へ進まないよう AI に指示してください。

### 🟠 **問題F3: `Cannot read properties of undefined (reading '_isRecoverableError')`**

**症状**: `poker_executeCalculation` が上記の内部エラーで終わり、計算が失敗した理由が分からない。

**原因**: v1.9.8 以前では、計算エラーを処理する途中で内部の補助関数を呼び出せずに落ち、
本来のエラー（YAML 不正、出力先へのアクセス拒否など）が隠れていました。

**対処**: v1.9.9 以降に更新すると、本来のエラー内容（`error`、`error_type`、
`details.suggestions`）が返ります。そのエラーに沿って対処してください。

---

## ⏳ 第2.8章: 非同期ジョブ（v1.10.0、`POKER_MCP_ASYNC=1`）関連

非同期ジョブは既定では無効です。サーバの `env` に `POKER_MCP_ASYNC=1` を設定したときだけ
`poker_submitCalculation` / `poker_getJobStatus` / `poker_getJobResult` が登録され、
`poker_getDoseMap` に `job_id` 引数が付きます。これらのツールが見当たらない場合は、
まず設定と Claude Desktop の再起動を確認してください。

ジョブは `POKER_MCP_HOME/jobs/<ジョブID>/` に置かれます（`job.json`、入力 YAML と
`.paths` のコピー、`.summary` / `.dose`、`stdout.txt` / `stderr.txt`）。

### 🟡 **問題J1: ジョブが queued のまま進まない**

**原因**: 同時実行数は既定で 1 件です（POKER_CUI は OpenMP で全スレッドを使うため）。
ほかのジョブが実行中なら、後から投入したジョブは待ち行列に並びます。

**確認**: `poker_getJobStatus`（`job_id` を省略）で、`running` / `queued` / `concurrency`
と最近 20 件の一覧を確認します。ジョブごとの `queue_position` で待ち順が分かります。

**対処**: 前のジョブが終わるのを待ちます。同時に回したい場合は
`POKER_MCP_ASYNC_CONCURRENCY` を増やせます（結果は変わりませんが、同じ CPU のスレッドを分け合います）。
1 件が長すぎる場合の打ち切り時間は `POKER_MCP_JOB_TIMEOUT_MIN`（既定 1440 分）です。

### 🟡 **問題J2: ジョブが failed で `INTERRUPTED_BY_RESTART`**

**原因**: 計算の実行中に MCP サーバが再起動しました（Claude Desktop の再起動を含む）。
実行中だったジョブは完了していないため failed になります。待ち行列にいた（queued の）
ジョブは、再起動後に再び並んで実行されます。

**対処**: `poker_submitCalculation` で投入し直してください。

### 🟢 **問題J3: `job_id` を付けた getDoseMap が「完了していません」と返す**

```
ジョブ 20261013-053012-a1b2c3 は完了していません（status: running）
```

**原因**: `poker_getDoseMap` の `job_id` は、succeeded になったジョブの `.dose` だけを読みます。

**対処**: `poker_getJobStatus` で `status: succeeded` になってから呼び直します。
failed の場合は `poker_getJobResult` でエラー内容を確認します。なお `job_id` を付けた
ときは `yaml_file` は無視されます。

### 🟠 **問題J4: submitCalculation が受け付けられない（`PRE_VALIDATION_FAILED`）**

**原因**: 投入時に、同期の `poker_executeCalculation` と同じ事前検証を行います。
立体干渉以外の重大エラーがあると、ジョブは作られずに失敗（`isError`）として返ります。

**対処**: 応答の `critical_errors` を見て入力を直し、投入し直します。

### 🟢 **問題J5: 投入後に入力を直したのに、結果に反映されない**

**仕様です。** 投入した時点の YAML と `.paths` をジョブフォルダにコピーし、その
コピーで計算します（`poker_getJobResult` の `calculation.snapshot_file` / `yaml_sha256`
で、どの入力で計算したかを確認できます）。投入後の編集は反映されません。

**対処**: 編集を反映させたい場合は、もう一度 `poker_submitCalculation` で投入します。

### 🟢 **問題J6: 保留中の変更（pending）が計算に含まれない**

**原因**: 投入時にコピーされるのはディスク上の YAML です。`propose*` / `update*` で
保留中の変更は含まれません。

**対処**: 先に `poker_applyChanges` で確定してから投入します。

> 作業フォルダの `poker.yaml.summary` などは非同期ジョブでは上書きされません。
> 結果は `poker_getJobResult`（またはジョブフォルダ）から取得してください。
> 終わったジョブは既定 7 日（`POKER_MCP_JOB_RETENTION_DAYS`）で自動削除されます。

---

## 🖥️ 第2.9章: poker_openGui がツール一覧にない（v1.10.0）

v1.10.0 から、`poker_openGui` は GUI が使える環境でだけ登録されます。次のどれかに
当たる場合はツール一覧から外れ、名前で直接呼んでも実行されません。

| 条件 | 説明 |
|---|---|
| `POKER_MCP_GUI` が `0` / `false` / `no` / `off` | リモート公開するサーバ向けの設定。GUI はサーバの画面に開き、利用者から見えないため |
| Windows 以外で動いている | POKER.exe は Windows 専用 |
| `POKER_INSTALL_PATH`（既定 `C:/Poker`）に `POKER.exe` が無い | パスの誤り、または POKER 未インストール |

**確認**: 判定は起動時に 1 回だけ行われ、起動ログ（`combined.log`、第3章）に
理由付きで出ます。

```
poker_openGui: 無効（POKER.exe が見つからないため無効: C:\Poker\POKER.exe）
poker_openGui: 有効（POKER.exe: C:\Poker\POKER.exe）
```

**対処**:
- 手元の Windows で使う場合は、`POKER_MCP_GUI` を設定していないこと、
  `POKER_INSTALL_PATH` が POKER.exe のあるフォルダを指していることを確認します。
- サーバ起動後に POKER を入れた場合は、Claude Desktop（MCP サーバ）を再起動します。

GUI が外れても、計算・検証・スキーマ・CAD 連携・非同期ジョブ（POKER_CUI.exe と
FreeCAD を使う）には影響しません。形状や経路を確かめたいときは、`poker_getDoseMap`
の数値や、検出器の `show_path_trace` を有効にして出力される `poker_cui` の経路トレースで
代わりに確認できます。

---

## 🌐 第2.10章: HTTP 版（v1.11.0、`poker-mcp-http`）関連

別の機械から使う HTTP 版（`src/mcp_server_http.js`）の問題です。stdio 版（Claude Desktop の
ローカル利用）には関係しません。サーバの設定は [ADMIN_GUIDE.md](ADMIN_GUIDE.md)、
クライアントの設定は [INTEGRATION_GUIDE.md](INTEGRATION_GUIDE.md) を参照してください。

まずサーバの機械で死活を確認します。

```powershell
curl.exe http://127.0.0.1:3939/health
# {"status":"ok","name":"poker-mcp","version":"1.11.0"}
```

### 🔴 **問題H1: 起動しない（終了コード 2）**

stderr に `[poker-mcp-http] 設定の誤り: …` が出て、終了コード 2 で終わります。

| メッセージ | 原因と対処 |
|---|---|
| `外から接続できる設定（POKER_MCP_HTTP_HOST が 127.0.0.1 以外、または POKER_MCP_HTTP_ALLOWED_HOSTS に外の名前）では POKER_MCP_HTTP_TOKEN が必須です` | 外から届く設定でトークンが無い。`POKER_MCP_HTTP_TOKEN` を設定する。トンネルの公開名を `POKER_MCP_HTTP_ALLOWED_HOSTS` に入れた場合も同じ |
| `POKER_MCP_HTTP_TOKEN が短すぎます（16 文字以上。32 文字以上の乱数を推奨）` | トークンを作り直す: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
| `POKER_MCP_HTTP_PORT が不正です: <値>` | 0〜65535 の整数にする |

### 🔴 **問題H2: 401 Unauthorized**

**原因**: `Authorization: Bearer <token>` が無い、またはサーバの `POKER_MCP_HTTP_TOKEN` と一致しない。

**対処**:
- Claude Code: `--header "Authorization: Bearer <token>"`（`.mcp.json` なら `headers`）を確認します
- Claude Desktop + `mcp-remote`: `--header` は `Authorization:${AUTH_HEADER}` とし、`env` の
  `AUTH_HEADER` に `Bearer <token>` を入れます。Windows の Claude Desktop は `args` 内の空白を
  正しく渡さないため、`args` に `Bearer <token>` を直接書くと失敗することがあります
- トークンの前後に余分な文字（引用符など）が入っていないか確認します

### 🟠 **問題H3: 403（Host / Origin）**

応答の `error.message` で原因が分かります。

| メッセージ | 原因と対処 |
|---|---|
| `Host not allowed: <Host>` | Host ヘッダの名前が許可されていない。トンネル経由なら公開名を `POKER_MCP_HTTP_ALLOWED_HOSTS` に加える（ポートは無視して名前で比べる）。`/health` も対象 |
| `Requests from browsers are not accepted` | Origin ヘッダ付きの要求（ブラウザから）。MCP クライアントから接続する |

### 🟠 **問題H4: 405 Method not allowed（GET で繋ごうとしている）**

**原因**: 本サーバはセッションを持たない方式で、`POST /mcp` だけを受けます。`GET /mcp`
（サーバからの通知の受け口、SSE 方式）と `DELETE /mcp` は 405 です。

**対処**: クライアントを Streamable HTTP（POST）で接続する設定にします。`mcp-remote` では
`--transport http-only` を付けます。Claude Code では `--transport http` を使います。

### 🟡 **問題H5: 長い計算が途中で切られる**

**原因**: サーバ側では Node の `requestTimeout` を無効にしてありますが、中継
（Cloudflare Tunnel は約 100 秒）やクライアントの待ち時間（MCP SDK の既定 60 秒）で切られます。

**対処**: サーバで `POKER_MCP_ASYNC=1` を設定し、`poker_submitCalculation` →
`poker_getJobStatus` → `poker_getJobResult` で計算します（第2.8章）。

### 🟡 **問題H6: ポートが使用中（EADDRINUSE）**

```
[poker-mcp-http] Fatal: listen EADDRINUSE: address already in use 127.0.0.1:3939
```

**原因**: 同じポートで別のプロセス（前に起動した HTTP 版など）が待ち受けています。

**対処**: 前のプロセスを止めるか、`POKER_MCP_HTTP_PORT` で別のポートにします。
使っているプロセスは `netstat -ano | findstr :3939` で確認できます。

### 🟢 **問題H7: Windows ファイアウォールの確認が出る**

`POKER_MCP_HTTP_HOST=127.0.0.1`（既定）なら確認は出ません。`0.0.0.0` など外向きの
アドレスで待ち受けると、Windows ファイアウォールの許可を求められます。Cloudflare Tunnel を
使う推奨構成では 127.0.0.1 のままでよく、ポートを外に開ける必要はありません。


## 🔧 第3章: ログファイル活用

### ログファイルの場所と確認方法

```
Claude Desktop 指示:
「ログファイル診断を実行してください:

1. poker-mcp ログ（主要）:
   Windows（デフォルト）:
     type %USERPROFILE%\.poker-mcp\logs\combined.log
     type %USERPROFILE%\.poker-mcp\logs\error.log
   
   POKER_MCP_HOME を設定している場合:
     type <POKER_MCP_HOME>\logs\combined.log
   
   Linux/macOS:
     cat ~/.poker-mcp/logs/combined.log
   
2. ログ内容の確認ポイント:
   - 'error'を含む行
   - 'EPERM'・'ENOENT'・'EACCES' などのシステムエラー
   - タイムスタンプで最新のエラーを確認
   
3. エラーメッセージ解釈:
   - 'EPERM':   権限エラー（パス設定を見直す）
   - 'ENOENT':  ファイル未検出（パス・ファイルの存在確認）
   - 'EACCES':  アクセス権限エラー（ディレクトリ権限確認）
   - 'ETIMEDOUT': タイムアウト

最新50行を確認して問題を特定してください。」
```

### ログからの問題特定例

```python
# ログ解析スクリプト
import re
from pathlib import Path
from datetime import datetime

def analyze_logs():
    log_path = Path(r"C:\Users\yoshi\AppData\Roaming\Claude\logs")
    
    # 最新ログファイル取得
    latest_log = max(log_path.glob("*.log"), 
                    key=lambda p: p.stat().st_mtime)
    
    with open(latest_log, 'r', encoding='utf-8') as f:
        lines = f.readlines()
    
    # エラー抽出
    errors = []
    for i, line in enumerate(lines):
        if 'error' in line.lower() or 'poker' in line.lower():
            errors.append({
                'line_no': i + 1,
                'content': line.strip(),
                'timestamp': extract_timestamp(line)
            })
    
    # エラーパターン分析
    patterns = {
        'MCP接続': r'mcp.*connection',
        'メソッド実行': r'poker_\w+.*failed',
        'YAML関連': r'yaml.*error',
        'メモリ': r'memory|heap'
    }
    
    categorized = {cat: [] for cat in patterns}
    for error in errors:
        for category, pattern in patterns.items():
            if re.search(pattern, error['content'], re.I):
                categorized[category].append(error)
    
    return categorized

def extract_timestamp(line):
    # タイムスタンプ抽出（例: 2025-01-15 10:30:45）
    match = re.search(r'\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}', line)
    return match.group() if match else None
```

---

## 🔨 第4章: YAMLファイルトラブル

### 4.0 まず --validate を通す

YAML の誤りは、計算する前に検査できる。エラーを全件まとめて、行番号付きで
報告するので、1つずつ直して再実行する必要がない。

```bash
POKER_CUI.exe tasks/poker.yaml --validate --format=text
```

```
poker.yaml: 4 件のエラー

  ERROR   11:5
          body[name="B"]ノードの不具合 : minノードの値は数値にしてください

  ERROR   15:5
          body[name="C"]ノードの不具合 : bodyノードのtype: 'UNKNOWN_TYPE'は許されません
```

約 20 ms で終わるので、入力を書いている途中に何度でも回せる。以下の節は、
検査で捕まらない問題や、メッセージの意味が分かりにくい場合に読むこと。

詳細は [INTEGRATION_GUIDE.md](INTEGRATION_GUIDE.md) の「入力の検査」を参照。

### 4.1 インデントエラー

```
症状と対処:
「YAMLインデントエラー修正:

【症状】
- 'expected <block end>, but found <scalar>'
- 'bad indentation'

【原因と修正】
1. タブ文字混入:
   検索置換: タブ → スペース2個
   
2. インデント不整合:
   正しい例:
   bodies:
     - name: wall    # スペース2個
       type: RPP     # スペース4個
       min: "0 0 0"  # スペース4個
   
3. リスト記法混在:
   統一: ハイフン後にスペース1個
   
4. 文字列引用符:
   座標は引用符で('[]')
                    repairs.append({
                        'issue': issue['type'],
                        'action': 'pending_reset',
                        'success': True
                    })
        
        return repairs
    
    def restore_latest_backup(self):
        """最新バックアップ復元"""
        backups = sorted(
            self.backup_dir.glob("poker_*.yaml"),
            key=lambda p: p.stat().st_mtime,
            reverse=True
        )
        if backups:
            shutil.copy2(backups[0], self.yaml_file)
            return True
        return False
    
    def fix_yaml_format(self):
        """YAMLフォーマット修正"""
        try:
            # タブをスペースに変換
            content = self.yaml_file.read_text()
            content = content.replace('\t', '  ')
            
            # 保存前にバックアップ
            backup = self.yaml_file.with_suffix('.yaml.broken')
            shutil.copy2(self.yaml_file, backup)
            
            # 修正版保存
            self.yaml_file.write_text(content)
            
            # 検証
            with open(self.yaml_file, 'r') as f:
                yaml.safe_load(f)
            
            return True
        except:
            return False

# 使用例
if __name__ == "__main__":
    repairer = AutoRepairer()
    issues = repairer.run_diagnostics()
    
    if issues:
        print(f"発見された問題: {len(issues)}件")
        for issue in issues:
            print(f"- {issue['type']}: {issue['severity']}")
        
        repairs = repairer.auto_repair(issues)
        print(f"\n修復結果:")
        for repair in repairs:
            status = "成功" if repair['success'] else "失敗"
            print(f"- {repair['issue']}: {status}")
    else:
        print("問題は検出されませんでした")
```

---

## 🎯 まとめ: トラブルシューティングフローチャート

```
問題発生
    ↓
[エラーコード表示？]
    Yes → 第1章エラーコード表参照
    No  ↓
[MCPメソッド使用不可？]  
    Yes → 問題A1（MCPサーバー接続）
    No  ↓
[特定のツールだけ無い？（ジョブ系・poker_openGui）]
    Yes → 第2.8章・第2.9章
    No  ↓
[計算実行エラー？]
    Yes → 問題A2（poker_cui）
    No  ↓
[YAML関連エラー？]
    Yes → 第4章YAML対処
    No  ↓
[計算結果異常？]
    Yes → 問題B2（物理的異常値）
    No  ↓
[パフォーマンス問題？]
    Yes → 第6章最適化
    No  ↓
[その他の問題]
    → ログファイル確認（第3章）
    → FAQ参照（第9章）
    → 自動修復試行（第10章）
```

---

**📚 関連マニュアル**
- [ESSENTIAL_GUIDE.md](ESSENTIAL_GUIDE.md): 基本操作（問題なく動作する場合）
- [QUICK_REFERENCE.md](QUICK_REFERENCE.md): コマンド早見表
- [PHYSICS_REFERENCE.md](PHYSICS_REFERENCE.md): 物理的妥当性確認
- [INTEGRATION_GUIDE.md](INTEGRATION_GUIDE.md): システム統合問題
- [RESEARCH_WORKFLOWS.md](RESEARCH_WORKFLOWS.md): 計算手法最適化

**⚠️ 緊急時の心得**
1. **パニックにならない** - ほとんどの問題は解決可能
2. **バックアップ確認** - 自動バックアップが味方
3. **段階的対処** - 簡単な解決策から試す
4. **記録を残す** - 同じ問題の再発防止

---

**最終更新**: 2026年10月  
**バージョン**: 1.13.0 MCP Edition  
**サポート**: GitHub Issues