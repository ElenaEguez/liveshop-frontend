import { Component } from '@angular/core';

import { TemaService } from './core/tema/tema.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent {
  title = 'liveshop-frontend';

  constructor(temas: TemaService) {
    temas.iniciar();
  }
}
