/** Desktop "Topics" dropdown and the mobile menu drawer. */
export {};

const menu = document.querySelector<HTMLElement>('[data-nav-menu]');
const menuToggle = menu?.querySelector<HTMLButtonElement>('[data-nav-menu-toggle]');
const menuPanel = menu?.querySelector<HTMLElement>('[data-nav-menu-panel]');

function menuOpen() {
  return Boolean(menuPanel && !menuPanel.hidden);
}

function setMenu(open: boolean, focusFirst = false) {
  if (!menuPanel || !menuToggle) return;
  menuPanel.hidden = !open;
  menuToggle.setAttribute('aria-expanded', String(open));
  if (open && focusFirst) {
    menuPanel.querySelector<HTMLAnchorElement>('a')?.focus();
  }
}

menuToggle?.addEventListener('click', () => setMenu(!menuOpen()));
menuToggle?.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    setMenu(true, true);
  }
});

document.addEventListener('pointerdown', (event) => {
  if (!menuOpen() || !(event.target instanceof Node)) return;
  if (!menu?.contains(event.target)) setMenu(false);
});

document.addEventListener('focusin', (event) => {
  if (!menuOpen() || !(event.target instanceof Node)) return;
  if (!menu?.contains(event.target)) setMenu(false);
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !menuOpen()) return;
  const hadFocusInside = menuPanel?.contains(document.activeElement);
  setMenu(false);
  if (hadFocusInside || document.activeElement === menuToggle) menuToggle?.focus();
});

const drawer = document.querySelector<HTMLDialogElement>('[data-nav-drawer]');
const drawerOpen = document.querySelector<HTMLButtonElement>('[data-nav-drawer-open]');
const drawerClose = drawer?.querySelector<HTMLButtonElement>('[data-nav-drawer-close]');

drawerOpen?.addEventListener('click', () => {
  if (!drawer) return;
  setMenu(false);
  drawer.showModal();
  drawerOpen.setAttribute('aria-expanded', 'true');
});

drawerClose?.addEventListener('click', () => drawer?.close());

// Click on the backdrop (outside the panel) closes the drawer.
drawer?.addEventListener('click', (event) => {
  if (event.target === drawer) drawer.close();
});

drawer?.addEventListener('close', () => {
  drawerOpen?.setAttribute('aria-expanded', 'false');
});

// Growing past the mobile breakpoint closes the drawer.
const desktop = window.matchMedia('(min-width: 56.01rem)');
desktop.addEventListener('change', (event) => {
  if (event.matches && drawer?.open) drawer.close();
});
