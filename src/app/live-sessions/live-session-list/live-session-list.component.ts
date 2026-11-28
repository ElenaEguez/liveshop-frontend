import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { LiveSession, LiveSessionService, LiveSessionFilters } from '../services/live-session.service';
import { LiveSessionFormComponent } from '../live-session-form/live-session-form.component';

@Component({
  selector: 'app-live-session-list',
  templateUrl: './live-session-list.component.html',
  styleUrls: ['./live-session-list.component.css']
})
export class LiveSessionListComponent implements OnInit {
  sessions: LiveSession[] = [];
  displayedColumns = ['slot', 'title', 'platform', 'scheduled_at', 'status', 'actions'];

  // Filtros
  filterFechaInicio = '';
  filterFechaFin = '';
  filterSlot: number | '' = '';
  filterEstado = '';

  constructor(
    private liveSessionService: LiveSessionService,
    private router: Router,
    private dialog: MatDialog
  ) {}

  ngOnInit(): void {
    this.loadSessions();
  }

  loadSessions(filters?: LiveSessionFilters): void {
    this.liveSessionService.getSessions(filters).subscribe(
      sessions => this.sessions = sessions,
      error => console.error('Error loading sessions:', error)
    );
  }

  applyFilters(): void {
    const filters: LiveSessionFilters = {};
    if (this.filterFechaInicio) filters.fecha_inicio = this.filterFechaInicio;
    if (this.filterFechaFin)    filters.fecha_fin    = this.filterFechaFin;
    if (this.filterSlot !== '') filters.slot         = this.filterSlot;
    if (this.filterEstado)      filters.estado       = this.filterEstado;
    this.loadSessions(filters);
  }

  clearFilters(): void {
    this.filterFechaInicio = '';
    this.filterFechaFin    = '';
    this.filterSlot        = '';
    this.filterEstado      = '';
    this.loadSessions();
  }

  openNewSessionForm(): void {
    const dialogRef = this.dialog.open(LiveSessionFormComponent, {
      width: '520px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      autoFocus: false,
      panelClass: 'dialog-md',
      disableClose: true
    });
    dialogRef.afterClosed().subscribe(result => {
      if (result) this.loadSessions();
    });
  }

  editSession(session: LiveSession): void {
    const dialogRef = this.dialog.open(LiveSessionFormComponent, {
      width: '520px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      autoFocus: false,
      panelClass: 'dialog-md',
      data: { session },
      disableClose: true,
    });
    dialogRef.afterClosed().subscribe(result => {
      if (result) this.loadSessions();
    });
  }

  goToDetail(session: LiveSession): void {
    this.router.navigate(['/live-sessions', session.id]);
  }

  getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      scheduled: 'Programada',
      live: 'En vivo',
      ended: 'Finalizada'
    };
    return labels[status] ?? status;
  }

  getStatusBg(status: string): string {
    const map: Record<string, string> = {
      scheduled: 'var(--aviso-fondo)',
      live: 'var(--exito-fondo)',
      ended: 'var(--superficie-3)'
    };
    return map[status] ?? 'var(--superficie-3)';
  }

  getStatusColor(status: string): string {
    const map: Record<string, string> = {
      scheduled: 'var(--aviso)',
      live: 'var(--exito)',
      ended: 'var(--texto-ayuda)'
    };
    return map[status] ?? 'var(--texto-ayuda)';
  }

  getPlatformLabel(platform: string): string {
    const map: Record<string, string> = {
      tiktok: 'TikTok',
      facebook: 'Facebook',
      instagram: 'Instagram'
    };
    return map[platform] ?? platform;
  }

  getActionLabel(status: string): string {
    return status === 'scheduled' ? 'Iniciar' : 'Ver';
  }

  getActionIcon(status: string): string {
    return status === 'scheduled' ? 'play_circle' : 'visibility';
  }
}
