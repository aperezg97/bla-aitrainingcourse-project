import { Component, Input, input, signal } from '@angular/core';

@Component({
  selector: 'app-list-items-page',
  styleUrl: './list-items-page.scss',
  templateUrl: './list-items-page.html',
})
export class ListItemsPage {
  @Input() public item: { id: number; name: string } | undefined = undefined;

  clickMeLabel = signal('Click Me');

  public onClick(): void {
    console.log(`Clicked on item: ${this.item?.name}`);
    this.clickMeLabel.set(`Clicked on ${this.item?.name}`);
  }
}
