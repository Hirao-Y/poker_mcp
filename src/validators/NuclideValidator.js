// validators/NuclideValidator.js
import { PokerMcpError } from '../utils/mcpErrors.js';

/**
 * 核種名の連結形式バリデーター
 * マニフェスト仕様: ^[A-Z][a-z]{0,2}[0-9]{1,3}[a-z]?$
 * 例: Cs137, Co60, U235, Tc99m
 */
export class NuclideValidator {
  
  // 核種名の正規表現パターン（マニフェスト仕様準拠）
  static NUCLIDE_PATTERN = /^[A-Z][a-z]{0,2}[0-9]{1,3}[a-z]?$/;
  
  // 禁止されたハイフン形式の検出パターン
  static HYPHEN_PATTERN = /^[A-Z][a-z]{0,2}-[0-9]{1,3}[a-z]?$/;
  
  /**
   * 核種名の形式検証
   * @param {string} nuclide - 検証する核種名
   * @param {string} fieldName - フィールド名（エラー表示用）
   */
  static validateNuclideFormat(nuclide, fieldName = 'nuclide') {
    if (!nuclide || typeof nuclide !== 'string') {
      throw PokerMcpError.validationError(
        `${fieldName} must be a non-empty string`,
        fieldName,
        nuclide
      );
    }
    
    // ハイフンが含まれている場合の特別処理
    if (nuclide.includes('-')) {
      // 典型的な禁止形式（Cs-137など）かチェック
      if (this.HYPHEN_PATTERN.test(nuclide)) {
        throw PokerMcpError.nuclideForbiddenHyphen(nuclide);
      } else {
        // その他のハイフンを含む形式
        throw PokerMcpError.invalidNuclideFormat(nuclide);
      }
    }
    
    // 正しい連結形式かチェック
    if (!this.NUCLIDE_PATTERN.test(nuclide)) {
      throw PokerMcpError.invalidNuclideFormat(nuclide);
    }
    
    return true;
  }

  /**
   * 核種インベントリ配列の検証
   * @param {Array} inventory - 核種インベントリ配列
   */
  // [変更 2026-12-01 POKER 2.3.6] 光子の書き方を 4 通りに：核種 + radioactivity、エネルギ線 + spectrum + radioactivity、
  //   エネルギ線 (+ spectrum) + emission [1/s]、群スペクトル（group_bounds + spectrum + radioactivity か emission）。
  //   中性子は emission だけ（particle との食い違いは TaskManager.checkInventoryParticle が見る）。
  //   radioactivity の範囲（0.001〜1e18 Bq）は unit.radioactivity（kBq〜TBq）で Bq に換算して見る。
  static numberList(v) {
    if (Array.isArray(v)) return v;
    if (typeof v === 'number') return [v];
    if (typeof v === 'string') return v.trim().split(/[\s,]+/).filter(Boolean).map(Number);
    return null;
  }

  static validateInventory(inventory, unit = null) {
    const RADIO = { Bq: 1, kBq: 1e3, MBq: 1e6, GBq: 1e9, TBq: 1e12 };
    const radioUnit = (unit && unit.radioactivity) || 'Bq';
    const toBq = (v) => v * (RADIO[radioUnit] || 1);
    if (!Array.isArray(inventory) || inventory.length === 0) {
      throw PokerMcpError.validationError(
        'inventory must be a non-empty array',
        'inventory',
        inventory
      );
    }

    for (let i = 0; i < inventory.length; i++) {
      const item = inventory[i];
      
      if (!item || typeof item !== 'object') {
        throw PokerMcpError.validationError(
          `inventory[${i}] must be an object`,
          `inventory[${i}]`,
          item
        );
      }
      
      if (item.emission !== undefined && item.radioactivity !== undefined) {
        throw PokerMcpError.validationError(
          `inventory[${i}] has both emission and radioactivity (give one of them)`,
          `inventory[${i}]`, item);
      }

      // [追加 2026-12-01 POKER 2.3.6] 群スペクトル：group_bounds（n+1 個、0 以上で増える）+ spectrum（n 個、0 以上）+ 強さ
      if (item.group_bounds !== undefined) {
        const b = this.numberList(item.group_bounds), s = this.numberList(item.spectrum);
        if (item.nuclide !== undefined || item.energy !== undefined) {
          throw PokerMcpError.validationError(
            `inventory[${i}]: a group spectrum is { group_bounds, spectrum, radioactivity or emission } (no nuclide / energy)`, `inventory[${i}]`, item);
        }
        const okB = Array.isArray(b) && b.length >= 2 && b.every((x, k) => typeof x === 'number' && isFinite(x) && x >= 0 && (k === 0 || x > b[k - 1]));
        const okS = Array.isArray(s) && okB && s.length === b.length - 1 && s.every(x => typeof x === 'number' && isFinite(x) && x >= 0);
        if (!okB || !okS) {
          throw PokerMcpError.validationError(
            `inventory[${i}]: group_bounds must be increasing numbers >= 0, one more than spectrum (numbers >= 0)`, `inventory[${i}]`, item);
        }
        const strength = item.emission !== undefined ? item.emission : item.radioactivity;
        if (typeof strength !== 'number' || !(strength > 0)) {
          throw PokerMcpError.validationError(
            `inventory[${i}]: a group spectrum needs a positive radioactivity or emission`, `inventory[${i}]`, item);
        }
        continue;
      }

      // 放出率の行：中性子（POKER 2.3.0、particle: neutron）の核種・エネルギ線、光子（2.3.6）のエネルギ線。
      // 中性子の核種名の書式（光子の核種表）は当てはまらない（AmBe-Sources4C など）。目録との照合は POKER（--validate）が行う。
      if (item.emission !== undefined) {
        if (typeof item.emission !== 'number' || !(item.emission > 0)) {
          throw PokerMcpError.validationError(
            `inventory[${i}].emission must be a positive number (n/s)`, `inventory[${i}].emission`, item.emission);
        }
        if (item.nuclide !== undefined) {
          if (typeof item.nuclide !== 'string' || !item.nuclide.trim() || item.energy !== undefined || item.spectrum !== undefined) {
            throw PokerMcpError.validationError(
              `inventory[${i}]: a neutron nuclide line is { nuclide, emission } (no energy / spectrum)`, `inventory[${i}]`, item);
          }
        } else {
          if (typeof item.energy !== 'number' || !(item.energy > 0)) {
            throw PokerMcpError.validationError(
              `inventory[${i}]: a neutron line needs nuclide, or energy > 0 (MeV)`, `inventory[${i}].energy`, item.energy);
          }
          if (item.spectrum !== undefined && (typeof item.spectrum !== 'number' || item.spectrum < 0)) {
            throw PokerMcpError.validationError(
              `inventory[${i}].spectrum must be a number >= 0`, `inventory[${i}].spectrum`, item.spectrum);
          }
        }
        continue;
      }

      // [追加 2026-12-01 POKER 2.3.6] 光子のエネルギ線 + spectrum（1 崩壊あたりの放出数）+ radioactivity
      if (item.nuclide === undefined && item.energy !== undefined) {
        if (typeof item.energy !== 'number' || !(item.energy > 0)) {
          throw PokerMcpError.validationError(
            `inventory[${i}].energy must be a positive number (unit.energy, MeV by default)`, `inventory[${i}].energy`, item.energy);
        }
        if (typeof item.spectrum !== 'number' || item.spectrum < 0) {
          throw PokerMcpError.validationError(
            `inventory[${i}].spectrum must be a number >= 0 (photons per decay) when radioactivity is given`, `inventory[${i}].spectrum`, item.spectrum);
        }
        if (typeof item.radioactivity !== 'number' || !(item.radioactivity > 0) || toBq(item.radioactivity) > 1e18) {
          throw PokerMcpError.validationError(
            `inventory[${i}].radioactivity must be a positive number up to 1e18 Bq (in unit.radioactivity)`, `inventory[${i}].radioactivity`, item.radioactivity);
        }
        continue;
      }

      // 必須フィールドの存在チェック
      if (!item.nuclide) {
        throw PokerMcpError.validationError(
          `inventory[${i}] must have nuclide property (or energy, or group_bounds)`,
          `inventory[${i}].nuclide`,
          item.nuclide
        );
      }
      
      if (typeof item.radioactivity !== 'number') {
        throw PokerMcpError.validationError(
          `inventory[${i}] must have radioactivity property as number`,
          `inventory[${i}].radioactivity`,
          item.radioactivity
        );
      }
      
      // 核種名の検証
      this.validateNuclideFormat(item.nuclide, `inventory[${i}].nuclide`);
      
      // 放射能値の検証
      if (item.radioactivity <= 0) {
        throw PokerMcpError.validationError(
          `inventory[${i}].radioactivity must be positive`,
          `inventory[${i}].radioactivity`,
          item.radioactivity
        );
      }
      
      if (toBq(item.radioactivity) < 0.001 || toBq(item.radioactivity) > 1e18) { // [2.3.6] unit.radioactivity で Bq に換算して
        throw PokerMcpError.validationError(
          `inventory[${i}].radioactivity must be between 0.001 and 1e18 Bq (given in ${radioUnit})`,
          `inventory[${i}].radioactivity`,
          item.radioactivity
        );
      }
    }
    
    return true;
  }

  /**
   * 核種名の自動変換（ハイフン形式から連結形式へ）
   * マイグレーション用の便利メソッド
   * @param {string} nuclide - 変換する核種名
   * @returns {string} 変換後の核種名
   */
  static convertHyphenToConcat(nuclide) {
    if (typeof nuclide !== 'string') {
      return nuclide;
    }
    
    // ハイフン形式の場合は連結形式に変換
    if (this.HYPHEN_PATTERN.test(nuclide)) {
      return nuclide.replace('-', '');
    }
    
    return nuclide;
  }

  /**
   * 核種名の例を提供
   * @returns {Array} 有効な核種名の例
   */
  static getValidExamples() {
    return ['Cs137', 'Co60', 'U235', 'Ra226', 'Am241', 'Tc99m'];
  }

  /**
   * 禁止形式の例を提供
   * @returns {Array} 禁止された核種名の例
   */
  static getForbiddenExamples() {
    return ['Cs-137', 'Co-60', 'U-235', 'Ra-226', 'Am-241', 'Tc-99m'];
  }

  /**
   * 核種名の詳細情報を解析
   * @param {string} nuclide - 解析する核種名
   * @returns {Object} 解析結果 {element, massNumber, metastable}
   */
  static parseNuclide(nuclide) {
    if (!this.NUCLIDE_PATTERN.test(nuclide)) {
      return null;
    }
    
    const match = nuclide.match(/^([A-Z][a-z]{0,2})([0-9]{1,3})([a-z]?)$/);
    if (!match) {
      return null;
    }
    
    return {
      element: match[1],
      massNumber: parseInt(match[2]),
      metastable: match[3] || null
    };
  }
}
