import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

/**
 * 'sin-activar': nunca se activó, o el navegador aún no permite reproducir.
 * 'activo' / 'silenciado': elección guardada del usuario.
 */
export type EstadoSonido = 'sin-activar' | 'activo' | 'silenciado';

const VOLUMEN = 0.5;
/** Preferencia por usuario en este navegador. No es un dato de sesión. */
const CLAVE = 'liveshop.sonido-pedidos.';

@Injectable({ providedIn: 'root' })
export class SonidoPedidosService {
  readonly estado$ = new BehaviorSubject<EstadoSonido>('sin-activar');
  private audio: HTMLAudioElement | null = null;
  private usuario = '';
  private desbloquear: (() => void) | null = null;

  iniciar(usuarioId: string): void {
    this.usuario = usuarioId;
    this.audio = new Audio('assets/sonidos/pedido-nuevo.wav');
    this.audio.preload = 'auto';
    const guardado = localStorage.getItem(CLAVE + this.usuario);
    if (guardado === 'silenciado') {
      this.estado$.next('silenciado');
    } else if (guardado === 'activo') {
      this.estado$.next('activo');
      this.desbloquearAlPrimerToque();
    } else {
      this.estado$.next('sin-activar');
    }
  }

  detener(): void {
    this.quitarEscucha();
    this.audio = null;
    this.estado$.next('sin-activar');
  }

  /** Debe llamarse desde un clic: los navegadores lo exigen. Hace sonar una muestra. */
  activar(): void {
    localStorage.setItem(CLAVE + this.usuario, 'activo');
    this.estado$.next('activo');
    this.quitarEscucha();
    this.reproducir();
  }

  silenciar(): void {
    localStorage.setItem(CLAVE + this.usuario, 'silenciado');
    this.estado$.next('silenciado');
    this.quitarEscucha();
  }

  sonar(): void {
    if (this.estado$.value === 'activo') {
      this.reproducir();
    }
  }

  private reproducir(): void {
    const audio = this.audio;
    if (!audio) {
      return;
    }
    audio.muted = false;
    audio.volume = VOLUMEN;
    audio.currentTime = 0;
    // Si el navegador lo bloquea, se vuelve a pedir que el usuario lo active.
    audio.play()?.catch(() => this.estado$.next('sin-activar'));
  }

  /** Tras recargar la página, el primer toque vuelve a habilitar el audio (en silencio). */
  private desbloquearAlPrimerToque(): void {
    const habilitar = () => {
      this.quitarEscucha();
      const audio = this.audio;
      if (!audio) {
        return;
      }
      audio.muted = true;
      audio.play()?.then(() => {
        audio.pause();
        audio.currentTime = 0;
        audio.muted = false;
      }).catch(() => (audio.muted = false));
    };
    this.desbloquear = habilitar;
    document.addEventListener('pointerdown', habilitar);
    document.addEventListener('keydown', habilitar);
  }

  private quitarEscucha(): void {
    if (this.desbloquear) {
      document.removeEventListener('pointerdown', this.desbloquear);
      document.removeEventListener('keydown', this.desbloquear);
      this.desbloquear = null;
    }
  }
}
