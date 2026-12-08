// mcp/handlers/detectorHandlers.js
import { ValidationError } from '../../utils/errors.js';
import { PokerMcpError } from '../../utils/mcpErrors.js';
import { logger } from '../../utils/logger.js';
import { runSchema } from './schemaHandlers.js';

// v1.19.0: 曲線の検出器（detector の curve、POKER 2.3.5 以降）に、計算に使う poker_cui が対応しているか。
//   poker_cui --schema の入力スキーマの $defs.detector.properties.curve で確かめる。古い POKER では
//   計算の段階で「知らない項目 curve」として止まり、原因が分かりにくいため、提案の時点で止める。
//   poker_cui を呼べず確かめられないときは止めない（YAML の編集だけなら POKER は要らない）。
//   v1.19.0: 計算する材料（only_in、POKER 2.3.5 以降）も同じく $defs.detector.properties.only_in で確かめる。
const supportedKeys = new Set();   // 対応を確かめられた項目だけを覚える
export async function checkCurveSupport(run = runSchema) { return checkDetectorKeySupport('curve', run); }
export async function checkDetectorKeySupport(key, run = runSchema) {
  if (supportedKeys.has(key)) return { supported: true };
  let schema;
  try {
    schema = JSON.parse(await run('input'));
  } catch (e) {
    logger.warn(`poker_cui --schema で検出器の ${key} への対応を確かめられませんでした`, { error: e.message });
    return { supported: null, reason: e.message };
  }
  const id = String(schema.$id || '');
  const m = id.match(/poker-input-?([\d.]+)\.schema/);
  const version = m ? m[1] : ((schema['x-poker'] && schema['x-poker'].generator) || '不明');
  const det = (schema.$defs && schema.$defs.detector) || (schema.properties && schema.properties.detector && schema.properties.detector.items);
  const supported = !!(det && det.properties && det.properties[key]);
  if (supported) supportedKeys.add(key);
  return { supported, version };
}

// curve（JSON の文字列で渡されたときも）を取り出す
function curveArg(v) {
  if (typeof v === 'string') {
    try { return JSON.parse(v); } catch (e) { throw new ValidationError('curve は JSON のオブジェクトで指定してください', 'curve', v); }
  }
  return v;
}

async function requireCurveSupport(run) {
  const c = await checkCurveSupport(run);
  if (c.supported === false) {
    throw PokerMcpError.validationError(
      `この POKER（版 ${c.version}）は曲線の検出器（curve）に対応していません。POKER 2.3.5 以降が必要です。` +
      'POKER を更新するか、grid（直線）で指定してください。',
      'curve', null);
  }
  return c.supported === null
    ? 'poker_cui を呼べなかったため、POKER が曲線の検出器（curve）に対応しているか確かめていません（POKER 2.3.5 以降が必要です）。'
    : null;
}

// v1.19.0: only_in（計算する材料）を名前の並びに。JSON の並びの文字列・空白かコンマで区切った文字列も受ける。null は「外す」
function onlyInArg(v) {
  if (v === undefined || v === null) return v;
  let list = v;
  if (typeof v === 'string') {
    const s = v.trim();
    if (s.startsWith('[')) {
      try { list = JSON.parse(s); } catch (e) { throw new ValidationError('only_in は材料の名前か、名前の並び（JSON の配列）で指定してください', 'only_in', v); }
    } else list = s.split(/[\s,]+/);
  }
  if (!Array.isArray(list)) list = [list];
  list = list.map(x => (x === null || x === undefined ? '' : String(x).trim())).filter(x => x !== '');
  if (list.length === 0) throw new ValidationError('only_in には材料の名前を 1 つ以上書いてください（外すときは null）', 'only_in', v);
  return list;
}

// v1.19.0: extrude（曲線を押し出した面）。JSON の文字列で渡されたときも
function extrudeArg(v) {
  if (typeof v === 'string') {
    try { return JSON.parse(v); } catch (e) { throw new ValidationError('extrude は JSON のオブジェクト（edge・number）で指定してください', 'extrude', v); }
  }
  return v;
}

async function requireExtrudeSupport(run) {
  const c = await checkDetectorKeySupport('extrude', run);
  if (c.supported === false) {
    throw PokerMcpError.validationError(
      `この POKER（版 ${c.version}）は曲線を押し出した面（extrude）に対応していません。POKER 2.3.5 以降が必要です。` +
      'POKER を更新するか、extrude を外してください。',
      'extrude', null);
  }
  return c.supported === null
    ? 'poker_cui を呼べなかったため、POKER が曲線を押し出した面（extrude）に対応しているか確かめていません（POKER 2.3.5 以降が必要です）。'
    : null;
}

async function requireOnlyInSupport(run) {
  const c = await checkDetectorKeySupport('only_in', run);
  if (c.supported === false) {
    throw PokerMcpError.validationError(
      `この POKER（版 ${c.version}）は計算する材料（only_in）に対応していません。POKER 2.3.5 以降が必要です。` +
      'POKER を更新するか、only_in を外してください。',
      'only_in', null);
  }
  return c.supported === null
    ? 'poker_cui を呼べなかったため、POKER が計算する材料（only_in）に対応しているか確かめていません（POKER 2.3.5 以降が必要です）。'
    : null;
}

// v1.20.0: poker_proposeDetector の入力スキーマを平らな properties にしたので、スキーマの additionalProperties: false と同じ確かめをここで行う
const PROPOSE_DETECTOR_KEYS = ['name', 'origin', 'grid', 'curve', 'extrude', 'transform', 'only_in', 'show_path_trace'];

export function createDetectorHandlers(taskManager, { schemaRunner } = {}) {
  return {
    // 検出器提案
    async proposeDetector(args) {
      try {
        for (const k of Object.keys(args || {})) {
          if (!PROPOSE_DETECTOR_KEYS.includes(k)) {
            throw new ValidationError(`検出器の提案に ${k} は書けません（書けるのは ${PROPOSE_DETECTOR_KEYS.join('・')}）`, k, args[k]);
          }
        }
        const { name, origin, show_path_trace, transform = null } = args;
        let grid = args.grid; // デフォルト値なしで取得
        const curve = curveArg(args.curve);   // v1.19.0
        const only_in = onlyInArg(args.only_in);   // v1.19.0: 計算する材料
        const extrude = extrudeArg(args.extrude);   // v1.19.0: 曲線を押し出した面
        
        // gridパラメータの文字列→配列変換
        if (typeof grid === 'string') {
          try {
            grid = JSON.parse(grid);
          } catch (e) {
            grid = undefined;
          }
        }
        // v1.19.0: 曲線のときは POKER の対応を確かめる
        const curveNote = (curve !== undefined && curve !== null) ? await requireCurveSupport(schemaRunner) : null;
        const onlyInNote = only_in ? await requireOnlyInSupport(schemaRunner) : null;   // v1.19.0
        const extrudeNote = (extrude !== undefined && extrude !== null) ? await requireExtrudeSupport(schemaRunner) : null;   // v1.19.0
        const notes = [curveNote, extrudeNote, onlyInNote].filter(Boolean).join(' ');
        
        // show_path_traceの型変換（文字列から真偽値へ）
        const pathTrace = typeof show_path_trace === 'string' 
          ? show_path_trace === 'true' 
          : show_path_trace;
        
        // show_path_trace が必須になったことを確認
        if (pathTrace === undefined) {
          throw new ValidationError('show_path_trace は必須パラメータです');
        }
        
        logger.info('検出器提案開始', { 
          name, 
          origin, 
          gridCount: grid ? grid.length : 0,
          hasTransform: !!transform,
          pathTrace: pathTrace
        });
        
        // DetectorValidator統合のため、TaskManagerの包括的検証を利用
        const result = await taskManager.proposeDetector(name, origin, pathTrace, { grid, curve, extrude, transform, only_in });
        
        // 検出器の分析情報を追加取得
        const detectorData = {
          name,
          origin,
          show_path_trace: pathTrace,
          ...(grid !== undefined && { grid }),
          ...(curve !== undefined && curve !== null && { curve }),
          ...(extrude !== undefined && extrude !== null && { extrude }),
          ...(transform && { transform }),
          ...(only_in && { only_in })
        };
        const analysisResult = taskManager.analyzeDetectorStructure(detectorData);
        
        logger.info('検出器提案完了', { 
          name, 
          dimension: analysisResult.dimension,
          complexity: analysisResult.complexity 
        });
        
        return { 
          success: true, 
          message: result,
          detector: {
            name,
            type: analysisResult.type,
            dimension: analysisResult.dimension,
            complexity: analysisResult.complexity,
            origin,
            gridDimensions: grid ? grid.length : 0,
            ...(analysisResult.curve ? { curve: analysisResult.curve } : {}),   // v1.19.0: 種類・点の数・横軸（angle か length）
            hasTransform: !!transform,
            ...(only_in ? { only_in } : {}),   // v1.19.0
            pathTrace: show_path_trace
          },
          ...(notes ? { note: notes } : {}),
          analysis: {
            isOptimal: analysisResult.isOptimal,
            suggestions: analysisResult.suggestions,
            performance: analysisResult.performance
          }
        };
        
      } catch (error) {
        logger.error('検出器提案エラー', { args, error: error.message });
        
        // マニフェスト仕様のpropose専用エラーコード処理
        if (error.code === -32082) {
          return {
            success: false,
            error: error.message,
            details: {
              errorCode: error.code,
              suggestion: 'updateDetectorメソッドを使用してください',
              existingObject: args.name,
              objectType: '検出器'
            }
          };
        }
        
        throw error;
      }
    },

    // 検出器更新
    async updateDetector(args) {
      try {
        const { name, ...updates } = args;
        let curveNote = null;
        if (updates.curve !== undefined) {   // v1.19.0
          updates.curve = curveArg(updates.curve);
          if (updates.curve !== null) curveNote = await requireCurveSupport(schemaRunner);
        }
        if (updates.extrude !== undefined) {   // v1.19.0: 曲線を押し出した面（null で外す）
          updates.extrude = extrudeArg(updates.extrude);
          if (updates.extrude !== null) {
            const n = await requireExtrudeSupport(schemaRunner);
            if (n) curveNote = curveNote ? curveNote + ' ' + n : n;
          }
        }
        if (updates.only_in !== undefined) {   // v1.19.0: 計算する材料（null で外す）
          updates.only_in = onlyInArg(updates.only_in);
          if (updates.only_in !== null) {
            const n = await requireOnlyInSupport(schemaRunner);
            if (n) curveNote = curveNote ? curveNote + ' ' + n : n;
          }
        }
        
        logger.info('検出器更新開始', { name, updates });
        
        // TaskManagerの包括的更新処理を利用
        const result = await taskManager.updateDetector(name, updates);
        
        // 更新後の分析情報
        const existingDetector = taskManager.findDetectorByName(name);
        const updatedDetectorData = { ...existingDetector, ...updates };
        // v1.19.0: grid と curve はどちらか一方（TaskManager.updateDetector と同じ）
        if (updates.curve !== undefined && updates.curve !== null) delete updatedDetectorData.grid;
        if ((Array.isArray(updates.grid) && updates.grid.length > 0) || updates.curve === null) { delete updatedDetectorData.curve; delete updatedDetectorData.extrude; }
        if (updates.extrude === null) delete updatedDetectorData.extrude;
        const analysisResult = taskManager.analyzeDetectorStructure(updatedDetectorData);
        
        logger.info('検出器更新完了', { 
          name, 
          newComplexity: analysisResult.complexity 
        });
        
        return { 
          success: true, 
          message: result,
          updated: {
            name,
            ...updates,
            analysisAfterUpdate: {
              complexity: analysisResult.complexity,
              dimension: analysisResult.dimension,
              ...(analysisResult.curve ? { curve: analysisResult.curve } : {}),
              isOptimal: analysisResult.isOptimal
            }
          },
          ...(curveNote ? { note: curveNote } : {})
        };
        
      } catch (error) {
        logger.error('検出器更新エラー', { args, error: error.message });
        
        // マニフェスト仕様のupdate専用エラーコード処理
        if (error.code === -32083) {
          return {
            success: false,
            error: error.message,
            details: {
              errorCode: error.code,
              suggestion: 'proposeDetectorメソッドを使用してください',
              missingObject: args.name,
              objectType: '検出器'
            }
          };
        }
        
        throw error;
      }
    },
    
    // 検出器削除
    async deleteDetector(args) {
      try {
        const { name } = args;
        
        logger.info('検出器削除開始', { name });
        
        // 存在確認
        const existingDetector = taskManager.findDetectorByName(name);
        if (!existingDetector) {
          throw new ValidationError(`検出器 ${name} が見つかりません`, 'name', name);
        }
        
        // 削除前の分析情報を記録
        const preDeleteAnalysis = taskManager.analyzeDetectorStructure(existingDetector);
        
        const result = await taskManager.deleteDetector(name);
        
        logger.info('検出器削除完了', { 
          name, 
          deletedComplexity: preDeleteAnalysis.complexity 
        });
        
        return { 
          success: true, 
          message: result,
          deleted: {
            name,
            type: preDeleteAnalysis.type,
            dimension: preDeleteAnalysis.dimension,
            complexity: preDeleteAnalysis.complexity
          }
        };
        
      } catch (error) {
        logger.error('検出器削除エラー', { args, error: error.message });
        throw error;
      }
    },
    
    // 検出器互換性分析
    async analyzeDetectorCompatibility(args) {
      try {
        const { detector1Name, detector2Name } = args;
        
        logger.info('検出器互換性分析開始', { detector1Name, detector2Name });
        
        const result = await taskManager.analyzeDetectorCompatibility(detector1Name, detector2Name);
        
        logger.info('検出器互換性分析完了', { 
          detector1Name, 
          detector2Name,
          compatibility: result.compatibility.overall 
        });
        
        return {
          success: true,
          message: `検出器互換性分析完了: ${result.compatibility.overall}`,
          compatibility: result
        };
        
      } catch (error) {
        logger.error('検出器互換性分析エラー', { args, error: error.message });
        throw error;
      }
    },
    
    // システム検出器性能分析
    async analyzeSystemDetectorPerformance(args) {
      try {
        logger.info('システム検出器性能分析開始');
        
        const result = await taskManager.analyzeSystemDetectorPerformance();
        
        logger.info('システム検出器性能分析完了', {
          totalDetectors: result.totalDetectors,
          averageComplexity: result.averageComplexity,
          totalMemoryMB: result.memoryEstimate.total
        });
        
        return {
          success: true,
          message: `システム検出器性能分析完了: ${result.totalDetectors}個の検出器を分析`,
          performance: result
        };
        
      } catch (error) {
        logger.error('システム検出器性能分析エラー', { error: error.message });
        throw error;
      }
    }
  };
}
