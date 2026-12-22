import { Component, Pipe, PipeTransform, computed, input, numberAttribute } from '@angular/core';
import type { BusinessStatus } from '../core/models';
import { STATUS, formatCOP, formatDate, initials, timeAgo, webLabel, webUrl } from '../core/format';

/** Avatar: logo o foto; si no hay, las iniciales del nombre. <span mxAvatar [name]="…" [src]="…" size="40"></span> */
@Component({
  selector: 'span[mxAvatar], a[mxAvatar]',
  host: {
    class: 'avatar',
    '[class.avatar-text]': '!src()',
    '[style.--s]': 'size() + "px"'
  },
  template: `@if (src(); as s) { <img [src]="s" alt=""> } @else { {{ letters() }} }`
})
export class Avatar {
  readonly name = input<string | null | undefined>('');
  readonly src = input<string | null | undefined>(null);
  readonly size = input(40, { transform: numberAttribute });
  protected readonly letters = computed(() => initials(this.name()));
}

/** Estado del negocio: <span [mxBadge]="b.status"></span> */
@Component({
  selector: 'span[mxBadge]',
  host: { '[class]': '"badge " + info().cls' },
  template: `<i></i>{{ info().label }}`
})
export class Badge {
  readonly mxBadge = input.required<BusinessStatus>();
  protected readonly info = computed(() => STATUS[this.mxBadge()]);
}

/** Enlace a la página web del negocio: abre en la misma ventana, sin enviarle de qué página viene. */
@Component({
  selector: 'mx-web-link',
  template: `@if (href()) { <a [href]="href()" rel="noopener noreferrer nofollow">{{ label() }}</a> } @else { {{ fallback() }} }`
})
export class WebLink {
  readonly url = input<string | null | undefined>('');
  readonly fallback = input('');
  protected readonly href = computed(() => webUrl(this.url()));
  protected readonly label = computed(() => webLabel(this.url()));
}

@Pipe({ name: 'cop' })
export class CopPipe implements PipeTransform {
  transform(n: unknown): string { return formatCOP(n); }
}

@Pipe({ name: 'fecha' })
export class FechaPipe implements PipeTransform {
  transform(iso: string): string { return formatDate(iso); }
}

@Pipe({ name: 'hace' })
export class HacePipe implements PipeTransform {
  transform(iso: string): string { return timeAgo(iso); }
}

@Pipe({ name: 'web' })
export class WebPipe implements PipeTransform {
  transform(url: string | null | undefined): string { return webUrl(url); }
}
