import { Component } from '@angular/core';
import { ListItemsPage } from '../list-items-page/list-items-page';

@Component({
  imports: [ListItemsPage],
  selector: 'app-list-documents-page',
  styleUrl: './list-documents-page.scss',
  templateUrl: './list-documents-page.html',
})
export class ListDocumentsPage {
  public items = [
    { id: 1, name: 'Document 1' },
    { id: 2, name: 'Document 2' },
    { id: 3, name: 'Document 3' },
    { id: 4, name: 'Document 4' },
    { id: 5, name: 'Document 5' },
  ];
}
