import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ListItemsPage } from './list-items-page';

describe('ListItemsPage', () => {
  let component: ListItemsPage;
  let fixture: ComponentFixture<ListItemsPage>;

  const getSpans = (): string[] =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('span')).map((s) =>
      (s.textContent ?? '').trim(),
    );
  const getButton = (): HTMLButtonElement =>
    (fixture.nativeElement as HTMLElement).querySelector('button') as HTMLButtonElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ListItemsPage],
    }).compileComponents();

    fixture = TestBed.createComponent(ListItemsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('without an item', () => {
    it('renders empty id and name labels', () => {
      expect(getSpans()).toEqual(['Item ID:', 'Item Name:']);
    });

    it('renders the default button label', () => {
      expect(getButton().textContent?.trim()).toBe('Click Me');
    });
  });

  describe('with an item', () => {
    beforeEach(async () => {
      fixture.componentRef.setInput('item', { id: 7, name: 'Widget' });
      await fixture.whenStable();
    });

    it('renders the item id and name', () => {
      expect(getSpans()).toEqual(['Item ID: 7', 'Item Name: Widget']);
    });

    it('re-renders when the item input changes', async () => {
      fixture.componentRef.setInput('item', { id: 8, name: 'Gadget' });
      await fixture.whenStable();

      expect(getSpans()).toEqual(['Item ID: 8', 'Item Name: Gadget']);
    });

    it('updates the button label to the item name when clicked', async () => {
      vi.spyOn(console, 'log').mockImplementation(() => undefined);

      getButton().click();
      await fixture.whenStable();

      expect(getButton().textContent?.trim()).toBe('Clicked on Widget');
      expect(component.clickMeLabel()).toBe('Clicked on Widget');
    });

    it('logs the clicked item name', () => {
      const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);

      getButton().click();

      expect(log).toHaveBeenCalledTimes(1);
      expect(log).toHaveBeenCalledWith('Clicked on item: Widget');
    });
  });

  describe('onClick', () => {
    it('uses "undefined" in the label when no item is set (current behavior)', () => {
      vi.spyOn(console, 'log').mockImplementation(() => undefined);

      component.onClick();

      expect(component.clickMeLabel()).toBe('Clicked on undefined');
    });

    it('keeps the same label on repeated clicks', () => {
      vi.spyOn(console, 'log').mockImplementation(() => undefined);
      component.item = { id: 1, name: 'Alpha' };

      component.onClick();
      component.onClick();

      expect(component.clickMeLabel()).toBe('Clicked on Alpha');
    });
  });
});
