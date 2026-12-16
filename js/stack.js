import { $, $$, onFrame, watch, stickyProgress, range, el } from './util.js';

const STACK = [
  ['frontend', [['html', 'structure', '#e8603c'], ['css', 'style', '#7a5cff'], ['javascript', 'behaviour', '#f0d43a'], ['typescript', 'types', '#3d8bd9'], ['react', 'interfaces', '#5fd4f4']]],
  ['backend', [['node.js', 'runtime', '#6cc24a'], ['express.js', 'servers', '#cfcfcf'], ['php', 'server-side', '#8892c8']]],
  ['systems', [['rust', 'systems, fearlessly', '#e3793f']]],
  ['general', [['python', 'everything else', '#4b8bbe']]],
  ['additional', [['lua', 'scripting', '#6f7cff']]],
  ['currently learning', [['c', 'low-level', '#a8b9cc', 1], ['c++', 'systems', '#659ad2', 1], ['c#', '.net', '#a95fd1', 1]]],
];

export class Stack {
  constructor(sec) {
    this.sec = sec;
    this.items = [];
    const plates = $('.stack-plates', sec), list = $('.stack-list', sec);
    for (const [cat, techs] of STACK) {
      list.appendChild(el('li', 'cat', cat));
      for (const [name, role, color, learning] of techs) {
        const i = this.items.length;
        const plate = el('div', 'plate' + (learning ? ' learning' : ''));
        plate.style.setProperty('--pc', color);
        plate.appendChild(el('span', 'pl-l', name));
        plates.appendChild(plate);
        const li = el('li', 't' + (learning ? ' learning' : ''));
        li.style.setProperty('--pc', color);
        li.append(el('i'), document.createTextNode(name));
        li.addEventListener('click', () => this.jump(i));
        list.appendChild(li);
        this.items.push({ name, role, cat, learning, plate, li });
      }
    }
    this.nameEl = $('.stack-name', sec);
    this.roleEl = $('.stack-role', sec);
    this.idx = -1;
    watch(sec, (v) => (this.visible = v));
    onFrame(() => this.visible && this.frame());
  }

  jump(i) {
    const r = this.sec.getBoundingClientRect();
    const span = this.sec.offsetHeight - innerHeight;
    const y = scrollY + r.top + span * (0.08 + ((i + 0.5) / this.items.length) * 0.86);
    window.__lenis ? window.__lenis.scrollTo(y) : scrollTo({ top: y, behavior: 'smooth' });
  }

  frame() {
    const p = stickyProgress(this.sec);
    const n = this.items.length;
    const idx = Math.min(n - 1, Math.max(0, Math.floor(range(p, 0.08, 0.94) * n)));
    const spread = 14 + range(p, 0, 0.12) * 10;
    this.items.forEach((it, i) => {
      const z = (i - (n - 1) / 2) * spread;
      const act = i === idx;
      const lift = i > idx ? 26 : 0;
      it.plate.style.transform = act ? `translate3d(86px, -86px, ${z + 8}px)` : `translate3d(0, 0, ${z + lift}px)`;
      it.plate.style.opacity = act ? 1 : 0.92;
    });
    if (idx !== this.idx) {
      if (this.idx >= 0) { this.items[this.idx].plate.classList.remove('on'); this.items[this.idx].li.classList.remove('on'); }
      this.idx = idx;
      const it = this.items[idx];
      it.plate.classList.add('on');
      it.li.classList.add('on');
      this.nameEl.textContent = it.name;
      this.nameEl.classList.remove('swap');
      void this.nameEl.offsetWidth;
      this.nameEl.classList.add('swap');
      this.roleEl.innerHTML = '';
      this.roleEl.append(document.createTextNode(`${it.cat} · ${it.role}`));
      if (it.learning) this.roleEl.appendChild(el('span', 'learn', 'in progress'));
      $$('.stack-list .t', this.sec).forEach((li, i) => li.classList.toggle('past', i < idx));
    }
  }
}
