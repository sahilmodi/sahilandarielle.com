// Manual navigation only. The first photo and all four destinations work without JavaScript.
const album = document.querySelector('.album');
const controls = album.querySelector('.controls');
const photos = [...album.querySelectorAll('figure')];
const [previous, next] = controls.querySelectorAll('button');
let current = 0;

function step(direction) {
  photos[current].setAttribute('aria-hidden', 'true');
  current = (current + direction + photos.length) % photos.length;
  photos[current].setAttribute('aria-hidden', 'false');
}

previous.addEventListener('click', () => step(-1));
next.addEventListener('click', () => step(1));
controls.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') step(-1);
  if (event.key === 'ArrowRight') step(1);
});
controls.hidden = false;

let start;
album.addEventListener('pointerdown', event => {
  if (event.pointerType === 'touch' && event.isPrimary && !event.target.closest('button')) {
    start = event;
  }
});
album.addEventListener('pointercancel', () => { start = null; });
album.addEventListener('pointerup', event => {
  if (event.pointerId !== start?.pointerId) return;
  const dx = event.clientX - start.clientX;
  const dy = event.clientY - start.clientY;
  start = null;
  if (Math.abs(dx) > Math.max(44, Math.abs(dy) * 1.5)) step(dx < 0 ? 1 : -1);
});
