// ===== Simple SPA Router =====

const views = {};
let currentTab = 'dashboard';

export function registerView(name, renderFn) {
  views[name] = renderFn;
}

export function navigate(tab) {
  currentTab = tab;
  render();
  // Update active tab
  document.querySelectorAll('.tab-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
}

export function getCurrentTab() {
  return currentTab;
}

export async function render() {
  const header = document.getElementById('page-header');
  const content = document.getElementById('page-content');
  const view = views[currentTab];
  if (!view) return;

  const result = await view();
  header.innerHTML = result.header || '';
  content.innerHTML = result.content || '';
  content.className = 'fade-in';
  content.scrollTop = 0;

  // Run post-render hooks
  if (result.onMount) result.onMount();
}

// ===== Modal =====

export function showModal(html, onMount) {
  const overlay = document.getElementById('modal-overlay');
  const container = document.getElementById('modal-container');
  overlay.classList.remove('hidden');
  container.classList.remove('hidden');
  container.innerHTML = `<div class="modal-handle"></div>${html}`;
  if (onMount) onMount();

  overlay.onclick = closeModal;
}

export function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
  document.getElementById('modal-container').classList.add('hidden');
}
