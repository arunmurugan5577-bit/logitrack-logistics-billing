import { Component, input } from '@angular/core';
import { STATUS_LABEL } from '../core/models';

@Component({
  selector: 'lt-status',
  template: `<span class="st st-{{ value() }}">{{ label() }}</span>`,
})
export class StatusBadgeComponent {
  value = input<string | undefined | null>('');
  label = () => STATUS_LABEL[this.value() ?? ''] ?? this.value();
}
