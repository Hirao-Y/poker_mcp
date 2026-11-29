// validators/DetectorValidator.js
import { PokerMcpError } from '../utils/mcpErrors.js';
import { ManifestValidator } from './ManifestValidator.js';
import { TransformValidator } from './TransformValidator.js';

/**
 * Detector系のグリッド機能完全実装バリデーター
 * マニフェスト仕様に完全準拠した高度なDetector構造検証
 */
export class DetectorValidator {
  
  /**
   * サポートされるDetector次元定義
   */
  static SUPPORTED_DIMENSIONS = {
    1: {
      description: '1次元検出器（線形グリッド）',
      requiredGrids: 1,
      gridNames: ['edge_1'],
      maxDivisions: 10000
    },
    2: {
      description: '2次元検出器（平面グリッド）', 
      requiredGrids: 2,
      gridNames: ['edge_1', 'edge_2'],
      maxDivisions: 1000000  // 1000 x 1000
    },
    3: {
      description: '3次元検出器（立体グリッド）',
      requiredGrids: 3,
      gridNames: ['edge_1', 'edge_2', 'edge_3'],
      maxDivisions: 1000000000  // 1000 x 1000 x 1000
    }
  };

  /**
   * グリッドエッジの方向性定義
   */
  static EDGE_ORIENTATIONS = {
    'orthogonal': '直交グリッド（推奨）',
    'oblique': '斜交グリッド（高度）'
  };

  /**
   * Detector基本情報の検証
   */
  static validateDetectorBasics(detectorData) {
    const { name, origin, grid, curve, show_path_trace } = detectorData;
    
    // 基本フィールドの検証
    ManifestValidator.validateObjectName(name, 'detector name');
    
    if (!origin) {
      throw PokerMcpError.validationError(
        'Detector requires origin coordinate',
        'origin',
        origin
      );
    }
    
    ManifestValidator.validateCoordinateString(origin, 'origin');
    
    // show_path_traceの検証（必須パラメータ）
    if (show_path_trace === undefined) {
      throw PokerMcpError.validationError(
        'show_path_trace parameter is required for radiation path analysis',
        'show_path_trace',
        show_path_trace,
        -32051
      );
    }
    
    if (typeof show_path_trace !== 'boolean') {
      throw PokerMcpError.validationError(
        'show_path_trace must be boolean',
        'show_path_trace',
        show_path_trace
      );
    }
    
    // 点検出器とグリッド検出器の仕様チェック
    const hasGrid = grid && Array.isArray(grid) && grid.length > 0;
    const hasGridParameter = 'grid' in detectorData;

    // v1.19.0（POKER 2.3.5）: 曲線の検出器（curve）は grid と同時に書けない
    if (curve !== undefined && curve !== null && hasGrid) {
      throw PokerMcpError.validationError(
        '検出器には grid と curve のどちらか一方だけを書いてください。',
        'curve',
        curve,
        -32052
      );
    }
    
    if (!hasGrid && hasGridParameter) {
      // 点検出器の場合：gridパラメータの存在チェック
      throw PokerMcpError.validationError(
        '点検出器にはgridパラメータを指定できません。gridパラメータを削除してください。',
        'grid',
        grid,
        -32052
      );
    }
    
    if (hasGrid && (!Array.isArray(grid) || grid.length === 0)) {
      // グリッド検出器の場合：gridの必須チェック
      throw PokerMcpError.validationError(
        'グリッド検出器にはgridパラメータが必須です。有効なgrid配列を指定してください。',
        'grid',
        grid,
        -32053
      );
    }
    
    return true;
  }

  /**
   * v1.19.0（POKER 2.3.5）: 入力の zone の材料（書かれた順、大文字小文字の違いは 1 つに）
   */
  static zoneMaterials(data) {
    const out = [];
    for (const z of ((data && Array.isArray(data.zone)) ? data.zone : [])) {
      if (!z || z.material === undefined || z.material === null) continue;
      const m = String(z.material).trim();
      if (m && !out.some(x => x.toLowerCase() === m.toLowerCase())) out.push(m);
    }
    return out;
  }

  /**
   * v1.19.0（POKER 2.3.5）: 計算する材料（only_in）。POKER（YAMLInput の only_in）と同じく、名前は zone の材料
   * （ATMOSPHERE を含む）にあること（大文字小文字は区別しない）。同じ名前の重なりは 1 つにして、名前の並びを返す。
   */
  static validateOnlyIn(onlyIn, data) {
    const list = Array.isArray(onlyIn) ? onlyIn : [onlyIn];
    if (list.length === 0) {
      throw PokerMcpError.validationError('only_in には材料の名前を 1 つ以上書いてください', 'only_in', onlyIn);
    }
    const out = [];
    for (const n of list) {
      if (typeof n !== 'string' || !/^\S+$/.test(n)) {
        throw PokerMcpError.validationError(`only_in の材料の名前が正しくありません: ${JSON.stringify(n)}`, 'only_in', onlyIn);
      }
      if (!out.some(x => x.toLowerCase() === n.toLowerCase())) out.push(n);
    }
    const mats = this.zoneMaterials(data);
    const bad = out.filter(n => !mats.some(m => m.toLowerCase() === n.toLowerCase()));
    if (bad.length > 0) {
      throw PokerMcpError.validationError(
        `only_in の ${bad.join(', ')} は、入力の zone の材料にありません（zone の材料：${mats.length ? mats.join(', ') : 'なし'}）。` +
        'zone を提案したばかりのときは、先に poker_applyChanges で適用してください。',
        'only_in', onlyIn);
    }
    return out;
  }

  /**
   * グリッド次元の検証
   */
  static validateGridDimension(grid) {
    if (!Array.isArray(grid)) {
      throw PokerMcpError.validationError(
        'grid must be an array',
        'grid',
        grid
      );
    }
    
    const dimension = grid.length;
    
    if (dimension < 1 || dimension > 3) {
      throw PokerMcpError.validationError(
        'Detector dimension must be 1, 2, or 3',
        'grid.length',
        dimension
      );
    }
    
    const dimensionInfo = this.SUPPORTED_DIMENSIONS[dimension];
    if (grid.length !== dimensionInfo.requiredGrids) {
      throw PokerMcpError.validationError(
        `${dimension}D detector requires exactly ${dimensionInfo.requiredGrids} grid edges`,
        'grid',
        grid
      );
    }
    
    return {
      dimension,
      info: dimensionInfo
    };
  }

  /**
   * グリッドエッジの検証
   */
  static validateGridEdge(edge, edgeName, index) {
    if (!edge || typeof edge !== 'object') {
      throw PokerMcpError.validationError(
        `${edgeName} must be a grid edge object`,
        edgeName,
        edge
      );
    }
    
    const { edge: edgeVector, number } = edge;
    
    // エッジベクトルの検証
    if (!edgeVector) {
      throw PokerMcpError.validationError(
        `${edgeName} requires edge vector`,
        `${edgeName}.edge`,
        edgeVector
      );
    }
    
    ManifestValidator.validateCoordinateString(edgeVector, `${edgeName}.edge`);
    
    // 分割数の検証
    ManifestValidator.validateGridDivision(number, `${edgeName}.number`);
    
    // エッジベクトルの物理的妥当性チェック
    const [x, y, z] = edgeVector.split(/\s+/).map(Number);
    const magnitude = Math.sqrt(x*x + y*y + z*z);
    
    if (magnitude < 1e-10) {
      throw PokerMcpError.validationError(
        `${edgeName} edge vector cannot be zero`,
        `${edgeName}.edge`,
        edgeVector
      );
    }
    
    // 過度に大きなエッジベクトルの警告
    if (magnitude > 10000) {
      console.warn(`DetectorValidator: ${edgeName} has very large edge vector (${magnitude.toFixed(2)})`);
    }
    
    return {
      vector: [x, y, z],
      magnitude,
      divisions: number
    };
  }

  /**
   * v1.19.0（POKER 2.3.5）: 曲線の1次元検出器（curve）
   *   POKER（DetectorGrid::make_curve）と同じ決まりで検証し、点の数・横軸の種類を返す。
   *   arc：center・axis・angle・number、polyline：through・number（整数 1 つか区間ごとの並び）、
   *   spline：through・number、points：through。coordinates：absolute（既定）か relative（origin からのベクトル）。
   */
  static CURVE_TYPES = ['arc', 'polyline', 'spline', 'points'];
  static CURVE_KEYS = {
    arc: ['type', 'coordinates', 'center', 'axis', 'angle', 'number'],
    polyline: ['type', 'coordinates', 'through', 'number'],
    spline: ['type', 'coordinates', 'through', 'number'],
    points: ['type', 'coordinates', 'through']
  };

  /** 曲線の点の数（検証しない。間引きの数の見積もり用） */
  static curvePointCount(curve) {
    if (!curve || typeof curve !== 'object') return 1;
    const through = Array.isArray(curve.through) ? curve.through.length : 0;
    if (curve.type === 'points') return through + 1;
    if (Array.isArray(curve.number)) return curve.number.reduce((a, n) => a + (Number(n) || 1) - 1, 1);
    return Number(curve.number) || 1;
  }

  /**
   * v1.19.0（POKER 2.3.5）: 曲線を押し出した面（extrude）。POKER（DetectorGrid::extrude）と同じ決まり：
   *   edge は 0 でない、number は 2〜1000、曲線が全体で edge と平行でない（through の点を結んだ折れ線で調べる。円弧は調べない）
   */
  static validateExtrude(extrude, curve, origin) {
    const err = (msg, field, value) => PokerMcpError.validationError(msg, field, value);
    if (!extrude || typeof extrude !== 'object' || Array.isArray(extrude)) throw err('extrude はオブジェクト（edge・number）で指定してください', 'extrude', extrude);
    for (const k of Object.keys(extrude)) if (k !== 'edge' && k !== 'number') throw err(`extrude に ${k} は書けません（書けるのは edge・number）`, `extrude.${k}`, extrude[k]);
    if (!curve) throw err('extrude は curve と一緒にだけ書けます', 'extrude', extrude);
    ManifestValidator.validateCoordinateString(extrude.edge, 'extrude.edge');
    const E = String(extrude.edge).trim().split(/\s+/).map(Number);
    const el = Math.hypot(E[0], E[1], E[2]);
    if (!(el > 0)) throw err('extrude.edge が 0 です', 'extrude.edge', extrude.edge);
    const n = Number(extrude.number);
    if (!Number.isInteger(n) || n < 2 || n > 1000) throw err('extrude.number は 2 以上 1000 以下の整数にしてください（両端を含む点の数）', 'extrude.number', extrude.number);
    if (curve.type !== 'arc' && Array.isArray(curve.through)) {
      const O = String(origin).trim().split(/\s+/).map(Number);
      const P = [O, ...curve.through.map(s => { const v = String(s).trim().split(/\s+/).map(Number); return curve.coordinates === 'relative' ? v.map((x, i) => x + O[i]) : v; })];
      let best = 0;
      for (let i = 1; i < P.length; i++) {
        const d = [P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]], dl = Math.hypot(d[0], d[1], d[2]);
        if (!(dl > 0)) continue;
        const c = [d[1] * E[2] - d[2] * E[1], d[2] * E[0] - d[0] * E[2], d[0] * E[1] - d[1] * E[0]];
        best = Math.max(best, Math.hypot(c[0], c[1], c[2]) / (dl * el));
      }
      if (best < 0.1) throw err('曲線が全体で extrude の向きと平行なので、面になりません', 'extrude.edge', extrude.edge);
    }
    return n;
  }

  /**
   * @param {object} curve
   * @param {string} origin  検出器の origin（x y z）
   * @param {string} [angleUnit]  入力の unit.angle（radian なら 1 回転は 2π）
   */
  static validateCurve(curve, origin, angleUnit = 'degree') {
    const err = (msg, field, value) => PokerMcpError.validationError(msg, field, value);
    if (!curve || typeof curve !== 'object' || Array.isArray(curve)) {
      throw err('curve はオブジェクト（type など）で指定してください', 'curve', curve);
    }
    const { type, coordinates } = curve;
    if (!this.CURVE_TYPES.includes(type)) {
      throw err(`曲線の種類 '${type}' は使えません。arc、polyline、spline、points のいずれかにしてください`, 'curve.type', type);
    }
    const allowed = this.CURVE_KEYS[type];
    for (const k of Object.keys(curve)) {
      if (curve[k] === undefined) continue;
      if (!allowed.includes(k)) throw err(`曲線（type: ${type}）に ${k} は書けません（書けるのは ${allowed.join('・')}）`, `curve.${k}`, curve[k]);
    }
    if (coordinates !== undefined && coordinates !== 'absolute' && coordinates !== 'relative') {
      throw err(`curve.coordinates は absolute か relative にしてください（'${coordinates}'）`, 'curve.coordinates', coordinates);
    }
    const rel = coordinates === 'relative';
    const vec = (s, field) => {
      ManifestValidator.validateCoordinateString(s, field);
      return String(s).trim().split(/\s+/).map(Number);
    };
    const O = vec(origin, 'origin');
    const resolve = (v) => (rel ? v.map((x, i) => x + O[i]) : v);
    const norm = (v) => Math.hypot(v[0], v[1], v[2]);
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const count = (n, field) => {
      if (!Number.isInteger(n) || n < 2 || n > 1000) throw err(`${field} は 2 以上 1000 以下の整数にしてください（両端を含む点の数）`, field, n);
      return n;
    };

    if (type === 'arc') {
      for (const k of ['center', 'axis', 'angle', 'number']) {
        if (curve[k] === undefined || curve[k] === null) throw err(`円弧（arc）には ${k} が必要です`, `curve.${k}`, curve[k]);
      }
      const C = resolve(vec(curve.center, 'curve.center'));
      const A = vec(curve.axis, 'curve.axis');
      const al = norm(A);
      if (!(al > 0)) throw err('円弧（arc）の axis が 0 です', 'curve.axis', curve.axis);
      const angle = Number(curve.angle);
      const turn = /^rad/i.test(String(angleUnit || '')) ? 2 * Math.PI : 360;
      if (!Number.isFinite(angle) || angle === 0 || Math.abs(angle) > turn * (1 + 1e-12)) {
        throw err('円弧（arc）の angle は 0 でなく、1 回転（360 度）以内にしてください', 'curve.angle', curve.angle);
      }
      if (Array.isArray(curve.number)) throw err('円弧（arc）の number は整数 1 つです', 'curve.number', curve.number);
      const a = A.map(x => x / al);
      const r0 = sub(O, C);
      const d = r0[0] * a[0] + r0[1] * a[1] + r0[2] * a[2];
      const R = norm(r0.map((x, i) => x - d * a[i]));
      if (R <= 1e-9 * Math.max(1, norm(r0))) {
        throw err('origin が円弧（arc）の軸の上にあります（半径が 0）。center と axis を確かめてください', 'curve.center', curve.center);
      }
      const n = count(curve.number, 'curve.number');
      return { type, points: n, axis: 'angle', radius: R, length: R * Math.abs(angle) * (turn === 360 ? Math.PI / 180 : 1) };
    }

    if (!Array.isArray(curve.through) || curve.through.length === 0) {
      throw err('curve.through に点を 1 つ以上書いてください', 'curve.through', curve.through);
    }
    const P = [O, ...curve.through.map((s, i) => resolve(vec(s, `curve.through[${i}]`)))];
    if (P.length > 1000) throw err(`曲線の点が ${P.length} 個あります。1000 個以下にしてください`, 'curve.through', P.length);
    let length = 0;
    for (let i = 1; i < P.length; i++) {
      const dd = norm(sub(P[i], P[i - 1]));
      const scale = Math.max(1, norm(P[i]), norm(P[i - 1]));
      if (dd <= 1e-9 * scale) throw err(`曲線の ${i} 番目と ${i + 1} 番目の点が同じ位置です`, 'curve.through', curve.through);
      length += dd;
    }
    if (type === 'points') return { type, points: P.length, axis: 'length', length };
    if (type === 'spline') {
      if (Array.isArray(curve.number)) throw err('スプライン（spline）の number は整数 1 つです', 'curve.number', curve.number);
      return { type, points: count(curve.number, 'curve.number'), axis: 'length', length };
    }
    // polyline
    const nseg = P.length - 1;
    if (Array.isArray(curve.number)) {
      if (curve.number.length !== nseg) {
        throw err(`折れ線（polyline）の number は、整数 1 つ（折れ線全体を等間隔に分ける）か、区間の数（${nseg}）だけの整数の並びにしてください`, 'curve.number', curve.number);
      }
      let total = 1;
      curve.number.forEach((n, i) => { total += count(n, `curve.number[${i}]`) - 1; });
      if (total > 1000) throw err(`曲線の点が ${total} 個あります。1000 個以下にしてください`, 'curve.number', curve.number);
      return { type, points: total, axis: 'length', length, segments: nseg };
    }
    return { type, points: count(curve.number, 'curve.number'), axis: 'length', length, segments: nseg };
  }

  /**
   * グリッド全体の検証
   */
  static validateCompleteGrid(grid) {
    const dimensionResult = this.validateGridDimension(grid);
    const { dimension, info } = dimensionResult;
    
    const edgeResults = [];
    let totalDivisions = 1;
    
    // 各エッジの検証
    for (let i = 0; i < dimension; i++) {
      const edgeName = info.gridNames[i];
      const edgeResult = this.validateGridEdge(grid[i], edgeName, i);
      edgeResults.push(edgeResult);
      totalDivisions *= edgeResult.divisions;
    }
    
    // 総分割数の妥当性チェック
    if (totalDivisions > info.maxDivisions) {
      throw PokerMcpError.validationError(
        `Total grid divisions (${totalDivisions}) exceeds maximum for ${dimension}D detector (${info.maxDivisions})`,
        'grid',
        totalDivisions
      );
    }
    
    // グリッドエッジの直交性チェック
    const orthogonality = this.checkGridOrthogonality(edgeResults);
    
    return {
      dimension,
      dimensionInfo: info,
      edges: edgeResults,
      totalDivisions,
      orthogonality,
      gridVolume: this.calculateGridVolume(edgeResults),
      gridDensity: totalDivisions / this.calculateGridVolume(edgeResults)
    };
  }

  /**
   * グリッドエッジの直交性チェック
   */
  static checkGridOrthogonality(edgeResults) {
    if (edgeResults.length < 2) {
      return { type: 'single_edge', orthogonal: true };
    }
    
    const angles = [];
    const tolerance = 1e-6;
    
    // すべてのエッジペアの角度を計算
    for (let i = 0; i < edgeResults.length; i++) {
      for (let j = i + 1; j < edgeResults.length; j++) {
        const v1 = edgeResults[i].vector;
        const v2 = edgeResults[j].vector;
        
        const dot = v1[0]*v2[0] + v1[1]*v2[1] + v1[2]*v2[2];
        const angle = Math.acos(Math.abs(dot) / (edgeResults[i].magnitude * edgeResults[j].magnitude));
        const angleDegrees = angle * 180 / Math.PI;
        
        angles.push({
          edges: [i, j],
          angle: angleDegrees,
          isOrthogonal: Math.abs(angleDegrees - 90) < tolerance || Math.abs(angleDegrees - 0) < tolerance
        });
      }
    }
    
    const allOrthogonal = angles.every(a => a.isOrthogonal);
    const orthogonalCount = angles.filter(a => a.isOrthogonal).length;
    
    return {
      type: allOrthogonal ? 'orthogonal' : 'oblique',
      orthogonal: allOrthogonal,
      angles,
      orthogonalRatio: orthogonalCount / angles.length
    };
  }

  /**
   * グリッド体積の計算
   */
  static calculateGridVolume(edgeResults) {
    if (edgeResults.length === 1) {
      // 1D: 線の長さ
      return edgeResults[0].magnitude;
    } else if (edgeResults.length === 2) {
      // 2D: 平行四辺形の面積
      const [v1, v2] = [edgeResults[0].vector, edgeResults[1].vector];
      const cross = [
        v1[1]*v2[2] - v1[2]*v2[1],
        v1[2]*v2[0] - v1[0]*v2[2], 
        v1[0]*v2[1] - v1[1]*v2[0]
      ];
      return Math.sqrt(cross[0]*cross[0] + cross[1]*cross[1] + cross[2]*cross[2]);
    } else if (edgeResults.length === 3) {
      // 3D: 平行六面体の体積
      const [v1, v2, v3] = [edgeResults[0].vector, edgeResults[1].vector, edgeResults[2].vector];
      const cross = [
        v2[1]*v3[2] - v2[2]*v3[1],
        v2[2]*v3[0] - v2[0]*v3[2], 
        v2[0]*v3[1] - v2[1]*v3[0]
      ];
      return Math.abs(v1[0]*cross[0] + v1[1]*cross[1] + v1[2]*cross[2]);
    }
    return 0;
  }

  /**
   * Transform参照の検証
   */
  static validateDetectorTransform(transform, yamlData, detectorName) {
    if (!transform) {
      return true; // transform参照はオプション
    }
    
    try {
      TransformValidator.validateContextTransformReference(
        transform, 
        yamlData, 
        'detector', 
        detectorName
      );
    } catch (error) {
      // エラーメッセージにコンテキスト情報を追加
      if (error instanceof PokerMcpError) {
        throw new PokerMcpError(
          error.code,
          `Detector '${detectorName}' references invalid transform: ${error.message}`,
          'transform',
          transform
        );
      }
      throw error;
    }
    
    return true;
  }

  /**
   * Detector構造全体の包括的検証
   */
  static validateCompleteDetectorStructure(detectorData, yamlData = null) {
    const { name, origin, grid, curve, extrude, transform, show_path_trace } = detectorData;
    
    // 基本情報の検証
    this.validateDetectorBasics(detectorData);
    
    // グリッドの完全検証
    let gridAnalysis = null;
    if (grid?.length > 0) {
      gridAnalysis = this.validateCompleteGrid(grid);
    }

    // v1.19.0（POKER 2.3.5）: 曲線の検出器
    let curveAnalysis = null;
    if (curve !== undefined && curve !== null) {
      curveAnalysis = this.validateCurve(curve, origin, yamlData?.unit?.angle);
    }
    // v1.19.0（POKER 2.3.5）: 曲線を押し出した面。点の数は曲線の点 × 押し出しの段
    if (extrude !== undefined && extrude !== null) {
      const nj = this.validateExtrude(extrude, curve, origin);
      curveAnalysis = { ...curveAnalysis, extrude: nj, curvePoints: curveAnalysis.points, points: curveAnalysis.points * nj };
    }
    
    // Transform参照の検証
    if (transform && yamlData) {
      this.validateDetectorTransform(transform, yamlData, name);
    }
    
    return {
      name,
      origin: origin.split(/\s+/).map(Number),
      hasGrid: !!(grid && grid.length > 0),
      gridAnalysis,
      curveAnalysis,
      hasTransform: !!transform,
      pathTrace: !!show_path_trace,
      complexity: gridAnalysis ? gridAnalysis.totalDivisions : (curveAnalysis ? curveAnalysis.points : 1),
      type: this.classifyDetectorType(gridAnalysis, transform, show_path_trace, curveAnalysis)
    };
  }

  /**
   * Detector型の分類
   */
  static classifyDetectorType(gridAnalysis, transform, pathTrace, curveAnalysis = null) {
    let type = 'point';  // デフォルト
    if (curveAnalysis) type = curveAnalysis.extrude ? `2d_extruded_${curveAnalysis.type}` : `1d_curve_${curveAnalysis.type}`;   // v1.19.0
    
    if (gridAnalysis) {
      const { dimension, orthogonality } = gridAnalysis;
      type = `${dimension}d_${orthogonality.type}`;
      
      if (gridAnalysis.totalDivisions > 10000) {
        type += '_high_resolution';
      }
    }
    
    if (transform) {
      type += '_transformed';
    }
    
    if (pathTrace) {
      type += '_path_traced';
    }
    
    return type;
  }

  /**
   * Detector最適化分析
   */
  static analyzeDetectorOptimization(detectorData, yamlData = null) {
    const analysis = this.validateCompleteDetectorStructure(detectorData, yamlData);
    const suggestions = [];
    
    // グリッド最適化の提案
    if (analysis.gridAnalysis) {
      const { totalDivisions, orthogonality, gridDensity } = analysis.gridAnalysis;
      
      // 高解像度グリッドの警告
      if (totalDivisions > 100000) {
        suggestions.push({
          type: 'performance',
          priority: 'high',
          message: `Very high grid resolution (${totalDivisions} divisions). Consider reducing for better performance.`
        });
      }
      
      // 非直交グリッドの警告
      if (!orthogonality.orthogonal) {
        suggestions.push({
          type: 'geometry',
          priority: 'medium',
          message: `Non-orthogonal grid detected (${(orthogonality.orthogonalRatio * 100).toFixed(1)}% orthogonal). May affect calculation accuracy.`
        });
      }
      
      // グリッド密度の分析
      if (gridDensity > 1000) {
        suggestions.push({
          type: 'resolution',
          priority: 'low',
          message: `High grid density (${gridDensity.toFixed(1)} divisions/unit³). Verify if this resolution is necessary.`
        });
      }
    }
    
    // パス追跡機能の使用提案
    if (!analysis.pathTrace && analysis.complexity > 1000) {
      suggestions.push({
        type: 'feature',
        priority: 'medium',
        message: 'Consider enabling path tracing for high-resolution detector analysis.'
      });
    }
    
    // Transform使用の最適化
    if (analysis.hasTransform && yamlData) {
      // Transform使用統計を取得できる場合の分析
      suggestions.push({
        type: 'geometry',
        priority: 'low',
        message: 'Transform detected. Verify geometric transformation is necessary for this detector.'
      });
    }
    
    return {
      analysis,
      suggestions,
      isOptimal: suggestions.filter(s => s.priority === 'high').length === 0,
      performance: {
        complexity: analysis.complexity,
        estimatedMemory: this.estimateMemoryUsage(analysis),
        recommendedCpuCores: this.recommendCpuCores(analysis)
      }
    };
  }

  /**
   * メモリ使用量の推定
   */
  static estimateMemoryUsage(analysis) {
    const baseMemory = 1; // MB base
    const gridMemory = analysis.complexity * 0.001; // MB per division
    const transformMemory = analysis.hasTransform ? 0.1 : 0;
    const pathTraceMemory = analysis.pathTrace ? analysis.complexity * 0.01 : 0;
    
    return {
      base: baseMemory,
      grid: gridMemory,
      transform: transformMemory,
      pathTrace: pathTraceMemory,
      total: baseMemory + gridMemory + transformMemory + pathTraceMemory
    };
  }

  /**
   * 推奨CPU コア数
   */
  static recommendCpuCores(analysis) {
    if (analysis.complexity < 100) return 1;
    if (analysis.complexity < 1000) return 2;
    if (analysis.complexity < 10000) return 4;
    if (analysis.complexity < 100000) return 8;
    return 16;
  }

  /**
   * グリッド互換性チェック
   */
  static checkDetectorCompatibility(detector1, detector2) {
    const analysis1 = this.validateCompleteDetectorStructure(detector1);
    const analysis2 = this.validateCompleteDetectorStructure(detector2);
    
    const compatibility = {
      dimensionMatch: false,
      resolutionCompatible: false,
      geometryCompatible: false,
      overall: 'incompatible'
    };
    
    // 次元マッチング
    if (analysis1.gridAnalysis && analysis2.gridAnalysis) {
      compatibility.dimensionMatch = 
        analysis1.gridAnalysis.dimension === analysis2.gridAnalysis.dimension;
    }
    
    // 解像度互換性
    const ratio = analysis1.complexity / analysis2.complexity;
    compatibility.resolutionCompatible = ratio >= 0.1 && ratio <= 10;
    
    // 幾何学的互換性
    compatibility.geometryCompatible = 
      analysis1.type.includes('orthogonal') === analysis2.type.includes('orthogonal');
    
    // 総合評価
    const compatibilityScore = [
      compatibility.dimensionMatch,
      compatibility.resolutionCompatible,
      compatibility.geometryCompatible
    ].filter(Boolean).length;
    
    if (compatibilityScore === 3) compatibility.overall = 'fully_compatible';
    else if (compatibilityScore === 2) compatibility.overall = 'mostly_compatible';
    else if (compatibilityScore === 1) compatibility.overall = 'partially_compatible';
    
    return compatibility;
  }
}
