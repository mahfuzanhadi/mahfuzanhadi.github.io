// footer year
document.getElementById('year').textContent = new Date().getFullYear();

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// cutaway: close the current system, then open the chosen one
const systems = [...document.querySelectorAll('[data-system]')];
const cutaways = [...document.querySelectorAll('[data-cutaway]')];
const openChosen = document.getElementById('open-chosen');
let chosen = 'goldstore';

async function choose(button) {
    if (button.dataset.system === chosen) return;
    chosen = button.dataset.system;
    systems.forEach(b => b.setAttribute('aria-pressed', b === button));
    openChosen.dataset.opens = `${chosen}-screens`;
    openChosen.textContent = `See ${button.dataset.screens} screens`;

    const current = cutaways.find(c => !c.hidden);
    current.classList.add('closing');
    await Promise.allSettled(current.getAnimations({ subtree: true }).map(a => a.finished));
    // a quicker second choice may have finished first; always show the latest one
    cutaways.forEach(c => {
        c.classList.remove('closing');
        c.hidden = c.dataset.cutaway !== chosen;
    });
}

systems.forEach(b => b.addEventListener('click', () => choose(b)));

// project screens
document.querySelectorAll('[data-opens]').forEach(button => {
    button.addEventListener('click', () => document.getElementById(button.dataset.opens).showModal());
});

document.querySelectorAll('.screens').forEach(dialog => {
    const strip = dialog.querySelector('.strip');
    const steps = [...dialog.querySelectorAll('[data-step]')];

    // one big screen at a time sits in the middle; smaller ones share the row, and wider ones start at their left edge
    const place = () => {
        const [first, last] = [strip.firstElementChild, strip.lastElementChild].map(img => img.offsetWidth);
        const centred = first > strip.clientWidth / 2 && first < strip.clientWidth;
        strip.classList.toggle('centred', centred);
        strip.style.paddingInline = centred ? `${(strip.clientWidth - first) / 2}px ${(strip.clientWidth - last) / 2}px` : '';
        updateSteps();
    };

    // aria-disabled, not disabled: a disabled button would drop keyboard focus at the last screen
    const updateSteps = () => {
        const end = strip.scrollWidth - strip.clientWidth;
        steps[0].setAttribute('aria-disabled', strip.scrollLeft <= 2);
        steps[1].setAttribute('aria-disabled', strip.scrollLeft >= end - 2);

        // position: the screens mostly in view, such as "1" or "2–4"
        const view = strip.getBoundingClientRect();
        const inView = [...strip.children].flatMap((img, i) => {
            const box = img.getBoundingClientRect();
            const shown = Math.min(box.right, view.right) - Math.max(box.left, view.left);
            return shown > Math.min(box.width, view.width) * .6 ? [i + 1] : [];
        });
        if (inView.length) {
            const [first, last] = [inView[0], inView.at(-1)];
            dialog.querySelector('.position span').textContent = first === last ? first : `${first}–${last}`;
        }
    };

    // where the strip is heading, so quick repeated presses add up instead of being swallowed
    let goal = null;
    const step = direction => {
        // half: 0 lines up left edges, .5 lines up middles
        const half = strip.classList.contains('centred') ? .5 : 0;
        const spot = img => img.offsetLeft + img.offsetWidth * half;
        const lefts = [...strip.children].map(img => spot(img) - spot(strip.firstElementChild));
        const end = strip.scrollWidth - strip.clientWidth;
        const now = goal ?? strip.scrollLeft;
        const target = direction > 0 ? lefts.find(x => x > now + 5) ?? end : lefts.findLast(x => x < now - 5);
        if (target === undefined || Math.min(target, end) === strip.scrollLeft) return;
        goal = Math.min(target, end);
        strip.scrollTo({ left: goal, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    };

    steps.forEach(b => b.addEventListener('click', () => step(Number(b.dataset.step))));
    dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('keydown', e => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        step(e.key === 'ArrowRight' ? 1 : -1);
    });
    strip.addEventListener('scroll', updateSteps, { passive: true });
    strip.addEventListener('scrollend', () => { goal = null; });
    new ResizeObserver(place).observe(dialog);
});
