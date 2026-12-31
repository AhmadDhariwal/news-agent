import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { IconComponent } from './icon.component';

describe('IconComponent', () => {
  it('renders an aria-hidden SVG with the requested path and size', () => {
    const fixture = TestBed.createComponent(IconComponent);
    fixture.componentRef.setInput('name', 'search');
    fixture.componentRef.setInput('size', 28);
    fixture.detectChanges();

    const svg = fixture.nativeElement.querySelector('svg') as SVGElement;
    const path = fixture.nativeElement.querySelector('path') as SVGPathElement;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('width')).toBe('28');
    expect(svg.getAttribute('height')).toBe('28');
    expect(path.getAttribute('d')).toContain('M11 4a7 7');
  });

  it('defaults to 22px and switches path when name changes', () => {
    const fixture = TestBed.createComponent(IconComponent);
    fixture.componentRef.setInput('name', 'saved');
    fixture.detectChanges();

    const svg = fixture.nativeElement.querySelector('svg') as SVGElement;
    const path = fixture.nativeElement.querySelector('path') as SVGPathElement;
    expect(svg.getAttribute('width')).toBe('22');
    const savedPath = path.getAttribute('d');

    fixture.componentRef.setInput('name', 'settings');
    fixture.detectChanges();
    expect(path.getAttribute('d')).not.toBe(savedPath);
  });
});
