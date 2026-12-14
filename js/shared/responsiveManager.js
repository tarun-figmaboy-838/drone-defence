// =====================================================================
// RESPONSIVE MANAGER - the window's shape, for the shell.
//
// The mission is made for a wide screen (16:9 and near it: a desktop, a laptop, a tablet or a phone held
// sideways). The parts lay themselves out for whatever they get (the lesson has a tall layout of its own, the
// game a portrait camera), so nothing breaks upright; but on a small touch screen held upright the scenes are
// too small to enjoy, so the shell asks for a turn (#rotate). On a desktop a tall window is the user's choice:
// no note.
//
//   <html data-shape="wide|tall" data-size="phone|tablet|desktop">
//   responsive.onChange(fn)      fn({ w, h, shape, size, touch })
// =====================================================================
export function createResponsive({ rotate } = {}) {
  const root = document.documentElement;
  const listeners = new Set();
  const coarse = window.matchMedia('(pointer: coarse)');
  let last = null;
  function read() {
    const w = window.innerWidth, h = window.innerHeight;
    const shape = w >= h ? 'wide' : 'tall';
    const small = Math.min(w, h);
    const size = small < 500 ? 'phone' : small < 900 ? 'tablet' : 'desktop';
    return { w, h, shape, size, touch: coarse.matches };
  }
  function update() {
    const v = read();
    root.dataset.shape = v.shape;
    root.dataset.size = v.size;
    if (rotate) rotate.hidden = !(v.shape === 'tall' && v.touch && v.size !== 'desktop');
    if (!last || last.w !== v.w || last.h !== v.h) listeners.forEach((fn) => fn(v));
    last = v;
  }
  window.addEventListener('resize', update);
  window.addEventListener('orientationchange', update);
  coarse.addEventListener?.('change', update);
  update();
  return { get now() { return last; }, onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); } };
}
