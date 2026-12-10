import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ListDocumentsPage } from './list-documents-page/list-documents-page';

@Component({
  imports: [RouterOutlet, ListDocumentsPage],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('shared-library');
}
