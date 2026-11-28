import { Injectable, NgZone } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';

import { AuthService } from '../../auth/auth.service';

export type PreferenciaTema = 'dia' | 'noche' | 'auto';
export type Tema = 'dia' | 'noche';

/** La misma clave y las mismas reglas están en el script de index.html (pinta antes que Angular). */
const PREFIJO = 'liveshop:tema:';
const SIEMPRE_CLARAS = /^\/(auth|public)([\/?#]|$)/;

/**
 * Tema Día / Noche. La preferencia es de cada usuario en este navegador: no es una
 * clave de sesión, así que cerrar sesión no la borra.
 */
@Injectable({ providedIn: 'root' })
export class TemaService {
  preferencia: PreferenciaTema = 'dia';
  /** Tema que se está viendo (en «Automático» depende del equipo). */
  tema: Tema = 'dia';

  private readonly equipoOscuro = window.matchMedia('(prefers-color-scheme: dark)');
  private url = window.location.pathname;
  private iniciado = false;

  constructor(private router: Router, private auth: AuthService, private zone: NgZone) {}

  iniciar(): void {
    if (this.iniciado) {
      return;
    }
    this.iniciado = true;

    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe(e => {
        this.url = e.urlAfterRedirects;
        this.aplicar();
      });

    const alCambiarEquipo = () => this.zone.run(() => this.aplicar());
    if (this.equipoOscuro.addEventListener) {
      this.equipoOscuro.addEventListener('change', alCambiarEquipo);
    } else {
      this.equipoOscuro.addListener(alCambiarEquipo);   // Safari anterior a 14
    }

    // Otra pestaña del mismo navegador cambió el tema.
    window.addEventListener('storage', ev => {
      if (ev.key?.startsWith(PREFIJO)) {
        this.zone.run(() => this.aplicar());
      }
    });
  }

  elegir(preferencia: PreferenciaTema): void {
    const clave = this.clave();
    this.preferencia = preferencia;
    if (clave) {
      try {
        localStorage.setItem(clave, preferencia);
      } catch {
        // Sin almacenamiento disponible: el cambio vale solo para esta visita.
      }
    }
    this.pintar(preferencia);
  }

  /** Botón sol / luna: pasa al tema contrario del que se ve. */
  alternar(): void {
    this.elegir(this.tema === 'noche' ? 'dia' : 'noche');
  }

  private aplicar(): void {
    this.preferencia = this.leer();
    this.pintar(this.preferencia);
  }

  private pintar(preferencia: PreferenciaTema): void {
    const resuelto: Tema = preferencia === 'auto'
      ? (this.equipoOscuro.matches ? 'noche' : 'dia')
      : preferencia;
    this.tema = SIEMPRE_CLARAS.test(this.url) ? 'dia' : resuelto;
    document.documentElement.setAttribute('data-theme', this.tema);
  }

  private leer(): PreferenciaTema {
    const clave = this.clave();
    if (!clave) {
      return 'dia';
    }
    try {
      const guardada = localStorage.getItem(clave);
      return guardada === 'noche' || guardada === 'auto' ? guardada : 'dia';
    } catch {
      return 'dia';
    }
  }

  private clave(): string | null {
    const usuario = this.auth.getTokenPayload()?.user_id;
    return usuario ? `${PREFIJO}${usuario}` : null;
  }
}
