import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { TwoLanguagesComponent } from './two-languages.component';

describe('TwoLanguagesComponent', () => {
  it('renders English LTR and Urdu RTL columns with all paragraphs', () => {
    const fixture = TestBed.createComponent(TwoLanguagesComponent);
    fixture.componentRef.setInput('sides', [
      { lang: 'en', texts: ['First English.', 'Second English.'] },
      { lang: 'ur', texts: ['پہلا پیراگراف۔'] },
    ]);
    fixture.detectChanges();

    const divs = [...fixture.nativeElement.querySelectorAll('div')] as HTMLDivElement[];
    expect(divs.length).toBe(2);
    expect(divs[0].lang).toBe('en');
    expect(divs[0].dir).toBe('ltr');
    expect(divs[0].querySelectorAll('p').length).toBe(2);
    expect(divs[1].lang).toBe('ur');
    expect(divs[1].dir).toBe('rtl');
    expect(divs[1].querySelector('p')?.textContent).toBe('پہلا پیراگراف۔');
  });

  it('renders nothing when sides is empty', () => {
    const fixture = TestBed.createComponent(TwoLanguagesComponent);
    fixture.componentRef.setInput('sides', []);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('div').length).toBe(0);
  });
});
