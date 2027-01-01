import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';

@Component({
  selector: 'app-payment-success-animation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<canvas #canvas aria-hidden="true" width="72" height="72" [hidden]="true"></canvas>',
})
export class PaymentSuccessAnimation {
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly destroy = inject(DestroyRef);

  constructor() {
    afterNextRender(() => void this.play());
  }

  private async play() {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches || !('transferControlToOffscreen' in HTMLCanvasElement.prototype)) return;
    try {
      const { DotLottieWorker } = await import('@lottiefiles/dotlottie-web');
      if (this.destroy.destroyed || motion.matches) return;

      const canvas = this.canvas().nativeElement;
      DotLottieWorker.setWorkerUrl(new URL('/animation/dotlottie.worker.js', location.origin).href);
      DotLottieWorker.setWasmUrl(new URL('/animation/dotlottie-player.wasm', location.origin).href);
      const player = new DotLottieWorker({
        canvas,
        autoplay: true,
        src: '/animation/payment-success.json',
      });
      player.addEventListener('load', () => {
        canvas.hidden = motion.matches;
      });
      const respectMotion = () => {
        if (motion.matches) {
          canvas.hidden = true;
          void player.pause();
        }
      };
      motion.addEventListener('change', respectMotion);
      this.destroy.onDestroy(() => {
        motion.removeEventListener('change', respectMotion);
        void player.destroy();
      });
    } catch {
      // The payment confirmation remains visible when animation isn't supported.
    }
  }
}
