import { Injectable } from '@angular/core';
import type * as tfType from '@tensorflow/tfjs';
import { AiPredictionLabel, AiValidationStatus } from '../types/api.types';

interface TeachableMachineMetadata {
  labels?: string[];
  imageSize?: number;
}

export interface TarpAiValidationResult {
  passed: boolean;
  prediction: AiPredictionLabel | null;
  confidence: number;
  status: Extract<AiValidationStatus, 'verified' | 'flagged' | 'unverified'>;
  reason: string;
  scores: Record<string, number>;
}

@Injectable({
  providedIn: 'root',
})
export class TarpAiValidatorService {
  private readonly MODEL_URL = 'assets/models/tarp-validator/model.json';
  private readonly METADATA_URL = 'assets/models/tarp-validator/metadata.json';
  private readonly DEFAULT_LABELS: AiPredictionLabel[] = ['pakai_terpal', 'tanpa_terpal', 'foto_invalid'];

  private tfModule: typeof tfType | null = null;
  private model: tfType.LayersModel | null = null;
  private labels: string[] = this.DEFAULT_LABELS;
  private imageSize = 224;
  private loadPromise: Promise<boolean> | null = null;

  /**
   * Muat model TensorFlow.js secara lazy agar initial bundle aplikasi tetap ringan.
   */
  async preload(): Promise<boolean> {
    if (this.model && this.tfModule) {
      return true;
    }
    if (this.loadPromise) {
      return this.loadPromise;
    }

    this.loadPromise = (async () => {
      try {
        const tf = await import('@tensorflow/tfjs');
        const [loadedModel, metaRes] = await Promise.all([
          tf.loadLayersModel(this.MODEL_URL),
          fetch(this.METADATA_URL).catch(() => null),
        ]);

        if (metaRes && metaRes.ok) {
          const meta = (await metaRes.json()) as TeachableMachineMetadata;
          if (Array.isArray(meta.labels) && meta.labels.length > 0) {
            this.labels = meta.labels;
          }
          if (typeof meta.imageSize === 'number' && meta.imageSize > 0) {
            this.imageSize = meta.imageSize;
          }
        }

        this.tfModule = tf;
        this.model = loadedModel;
        return true;
      } catch (err) {
        console.warn('⚠️ [TarpAiValidator] Gagal memuat model AI offline:', err);
        this.loadPromise = null;
        return false;
      }
    })();

    return this.loadPromise;
  }

  async validatePhoto(dataUrl: string, isTarpaulinRequired: boolean): Promise<TarpAiValidationResult> {
    const ready = await this.preload();
    if (!ready || !this.tfModule || !this.model) {
      return {
        passed: true,
        prediction: null,
        confidence: 0,
        status: 'unverified',
        reason: 'Model AI offline tidak tersedia di perangkat ini; dilanjutkan untuk audit KO.',
        scores: {},
      };
    }

    try {
      const canvas = await this.prepareCenterCroppedCanvas(dataUrl, this.imageSize);
      const tf = this.tfModule;
      const model = this.model;

      const probabilities = tf.tidy(() => {
        const input = tf.browser
          .fromPixels(canvas)
          .toFloat()
          .div(127.5)
          .sub(1)
          .expandDims(0);
        const output = model.predict(input) as tfType.Tensor;
        return Array.from(output.dataSync());
      });

      const scores: Record<string, number> = {};
      let bestLabel: AiPredictionLabel = 'foto_invalid';
      let bestScore = -1;

      this.labels.forEach((lbl, idx) => {
        const pct = Math.round((probabilities[idx] ?? 0) * 1000) / 10;
        scores[lbl] = pct;
        if (pct > bestScore) {
          bestScore = pct;
          if (lbl === 'pakai_terpal' || lbl === 'tanpa_terpal' || lbl === 'foto_invalid') {
            bestLabel = lbl;
          }
        }
      });

      return this.evaluateRules(bestLabel, bestScore, isTarpaulinRequired, scores);
    } catch (err) {
      console.warn('⚠️ [TarpAiValidator] Error saat inferensi:', err);
      return {
        passed: true,
        prediction: null,
        confidence: 0,
        status: 'unverified',
        reason: 'Gagal menganalisis foto secara lokal.',
        scores: {},
      };
    }
  }

  private evaluateRules(
    prediction: AiPredictionLabel,
    confidence: number,
    isTarpaulinRequired: boolean,
    scores: Record<string, number>
  ): TarpAiValidationResult {
    if (isTarpaulinRequired) {
      if (prediction === 'pakai_terpal' && confidence >= 65) {
        return {
          passed: true,
          prediction,
          confidence,
          status: 'verified',
          reason: `Terpal terdeteksi menutupi muatan (${confidence.toFixed(0)}%).`,
          scores,
        };
      }

      if (prediction === 'tanpa_terpal') {
        return {
          passed: false,
          prediction,
          confidence,
          status: 'flagged',
          reason: `Terpal belum terlihat menutupi bagian atas es (${confidence.toFixed(0)}%). Pasang terpal lalu foto ulang.`,
          scores,
        };
      }

      if (prediction === 'foto_invalid') {
        return {
          passed: false,
          prediction,
          confidence,
          status: 'flagged',
          reason: `Foto tidak jelas / motor & muatan tidak terlihat (${confidence.toFixed(0)}%). Posisikan dari samping di dalam kotak.`,
          scores,
        };
      }

      return {
        passed: false,
        prediction,
        confidence,
        status: 'flagged',
        reason: `AI kurang yakin (${confidence.toFixed(0)}%). Pastikan cahaya cukup & motor pas di dalam kotak panduan.`,
        scores,
      };
    }

    // Aturan >= 18:00 WIB: terpal opsional, tapi foto wajib jelas (bukan foto_invalid)
    if ((prediction === 'pakai_terpal' || prediction === 'tanpa_terpal') && confidence >= 60) {
      return {
        passed: true,
        prediction,
        confidence,
        status: 'verified',
        reason: prediction === 'pakai_terpal'
          ? `Muatan & terpal terdeteksi valid (${confidence.toFixed(0)}%).`
          : `Muatan es di motor terdeteksi valid (${confidence.toFixed(0)}%).`,
        scores,
      };
    }

    return {
      passed: false,
      prediction,
      confidence,
      status: 'flagged',
      reason: `Foto muatan di motor belum terlihat jelas (${confidence.toFixed(0)}%). Posisikan motor dari samping di dalam kotak.`,
      scores,
    };
  }

  private prepareCenterCroppedCanvas(dataUrl: string, targetSize: number): Promise<HTMLCanvasElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const size = Math.min(img.width, img.height);
        const sx = Math.floor((img.width - size) / 2);
        const sy = Math.floor((img.height - size) / 2);

        const canvas = document.createElement('canvas');
        canvas.width = targetSize;
        canvas.height = targetSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, sx, sy, size, size, 0, 0, targetSize, targetSize);
        resolve(canvas);
      };
      img.onerror = () => reject(new Error('Gagal memuat gambar untuk AI'));
      img.src = dataUrl;
    });
  }
}
