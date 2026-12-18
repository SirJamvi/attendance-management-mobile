import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { CameraDirection, CameraSource } from '@capacitor/camera';
import { IonButton, IonIcon, IonSpinner } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { cameraOutline, closeOutline, phonePortraitOutline } from 'ionicons/icons';
import { captureCompressedPhoto } from 'src/app/utils/image-compressor';

@Component({
  selector: 'app-ktp-cargo-camera',
  templateUrl: './ktp-cargo-camera.component.html',
  styleUrls: ['./ktp-cargo-camera.component.scss'],
  standalone: true,
  imports: [CommonModule, IonButton, IonIcon, IonSpinner],
})
export class KtpCargoCameraComponent implements OnInit, OnDestroy {
  @Input() isTarpaulinRequired = true;
  @Output() photoCaptured = new EventEmitter<string>();
  @Output() cancelled = new EventEmitter<void>();

  @ViewChild('videoEl') videoRef?: ElementRef<HTMLVideoElement>;

  isStarting = true;
  cameraError = '';
  private stream: MediaStream | null = null;
  private isDestroyed = false;

  constructor() {
    addIcons({ cameraOutline, closeOutline, phonePortraitOutline });
  }

  ngOnInit(): void {
    void this.startLiveCamera();
  }

  ngOnDestroy(): void {
    this.isDestroyed = true;
    this.stopStream();
  }

  async startLiveCamera(): Promise<void> {
    this.isStarting = true;
    this.cameraError = '';

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.isStarting = false;
      this.cameraError = 'Kamera live browser tidak didukung. Gunakan tombol Kamera HP di bawah.';
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      if (this.isDestroyed) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      this.stream = stream;
      const video = this.videoRef?.nativeElement;
      if (video) {
        video.srcObject = stream;
        await video.play().catch(() => undefined);
      }
      this.isStarting = false;
    } catch {
      this.isStarting = false;
      this.cameraError = 'Izin kamera live belum aktif. Anda tetap bisa memakai Kamera HP.';
    }
  }

  captureFrame(): void {
    const video = this.videoRef?.nativeElement;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      void this.useNativeCameraFallback();
      return;
    }

    const maxWidth = 640;
    const scale = video.videoWidth > maxWidth ? maxWidth / video.videoWidth : 1;
    const targetW = Math.round(video.videoWidth * scale);
    const targetH = Math.round(video.videoHeight * scale);

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      void this.useNativeCameraFallback();
      return;
    }

    ctx.drawImage(video, 0, 0, targetW, targetH);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.6);
    this.stopStream();
    this.photoCaptured.emit(dataUrl);
  }

  async useNativeCameraFallback(): Promise<void> {
    this.stopStream();
    try {
      const dataUrl = await captureCompressedPhoto({
        direction: CameraDirection.Rear,
        source: CameraSource.Camera,
        maxWidth: 640,
        quality: 0.55,
      });
      if (dataUrl) {
        this.photoCaptured.emit(dataUrl);
      } else {
        this.cancelled.emit();
      }
    } catch {
      this.cancelled.emit();
    }
  }

  close(): void {
    this.stopStream();
    this.cancelled.emit();
  }

  private stopStream(): void {
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
  }
}
