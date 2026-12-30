/**
 * Interactive Gallery + Draggable Before/After Split Comparison Slider
 */
import { store } from '../store.js';
import { icons } from '../icons.js';

let activeFilter = 'all';
let sliderValue = 52;

export function renderGallerySection() {
  const galleryItems = store.getState().gallery || [];
  const filtered = activeFilter === 'all'
    ? galleryItems
    : galleryItems.filter((item) => item.category === activeFilter);

  return `
    <div class="container">
      <div class="section-header section-header-split">
        <div>
          <span class="eyebrow">Finish Showcase</span>
          <h2 class="heading-display">Before &amp; After <span class="text-red-on-dark">Results</span></h2>
          <p class="lead" style="margin-top:var(--space-3);">
            Drag the crimson slider across the panel to compare dusty road film against our freshly rinsed mirror-gloss finish. Every image is 100% unbranded.
          </p>
        </div>
        <div class="filter-tabs" role="tablist" aria-label="Filter gallery by vehicle type">
          <button type="button" class="filter-tab ${activeFilter === 'all' ? 'active' : ''}" data-gallery-filter="all" role="tab" aria-selected="${activeFilter === 'all'}">All</button>
          <button type="button" class="filter-tab ${activeFilter === 'car' ? 'active' : ''}" data-gallery-filter="car" role="tab" aria-selected="${activeFilter === 'car'}">Cars</button>
          <button type="button" class="filter-tab ${activeFilter === 'bike' ? 'active' : ''}" data-gallery-filter="bike" role="tab" aria-selected="${activeFilter === 'bike'}">Bikes</button>
        </div>
      </div>

      <div class="compare-wrapper">
        <div class="compare-stage" id="compare-stage" aria-label="Interactive before and after wash comparison">
          <img
            src="./assets/images/car-wash.jpg"
            alt="Car paintwork before doorstep wash — simulated muted dust preview"
            class="compare-before-img"
            style="object-position: center;"
          />
          <div class="compare-after-layer" id="compare-after-layer" style="clip-path: inset(0 0 0 ${sliderValue}%);">
            <img
              src="./assets/images/car-wash.jpg"
              alt="Car paintwork after precision doorstep water wash"
              style="object-position: center; filter: contrast(1.08) saturate(1.06);"
            />
          </div>
          <span class="compare-label compare-label-left">Before: Dusty</span>
          <span class="compare-label compare-label-right">After: F1 Wash</span>
          <div class="compare-handle" id="compare-handle" style="left: ${sliderValue}%;">
            <div class="compare-knob" aria-hidden="true">${icons.chevronsLeftRight(18)}</div>
          </div>
          <label for="compare-range" class="sr-only">Compare before and after wash finish</label>
          <input
            type="range"
            id="compare-range"
            class="compare-range"
            min="5"
            max="95"
            value="${sliderValue}"
            aria-label="Adjust before and after comparison slider"
          />
        </div>

        <div class="card-dark" style="padding: var(--space-6); border-top: 3px solid var(--color-red-primary);">
          <span class="badge badge-red" style="margin-bottom: var(--space-3);">Macro Inspection</span>
          <h3 style="font-family:var(--font-display); font-size:1.7rem; text-transform:uppercase; margin-bottom:var(--space-3);">
            Zero Swirls. Pure Reflection.
          </h3>
          <p style="font-size:var(--text-sm); color:var(--color-white-muted); margin-bottom:var(--space-4);">
            Our split-panel macro study demonstrates how gentle pressure rinsing combined with optional pH-neutral snow foam lifts dust without stripping clearcoat gloss.
          </p>
          <div style="border-radius:var(--radius-xs); overflow:hidden; border:1px solid var(--color-border-dark-strong);">
            <img
              src="./assets/images/before-after.jpg"
              alt="Macro split comparison of dusty versus mirror-gloss black automotive paintwork"
              style="width:100%; aspect-ratio:16/9; object-fit:cover;"
            />
          </div>
          <div style="display:flex; justify-content:space-between; font-size:var(--text-xs); color:var(--color-white-dim); margin-top:var(--space-2); text-transform:uppercase; font-weight:700;">
            <span>Road Dust</span>
            <span style="color:var(--color-red-bright);">Mirror Gloss</span>
          </div>
        </div>
      </div>

      <div class="gallery-grid" id="gallery-grid">
        ${filtered.map((item) => `
          <article class="gallery-card">
            <div class="gallery-thumb">
              <img
                src="${item.image}"
                alt="${item.title} — unbranded ${item.category} wash showcase"
                loading="lazy"
                style="object-position: ${item.focalPos || 'center'};"
              />
              <span class="badge ${item.category === 'bike' ? 'badge-red' : 'badge-white'}" style="position:absolute; top:12px; left:12px;">
                ${item.category === 'bike' ? icons.bike(12) : icons.car(12)} ${item.category}
              </span>
            </div>
            <div class="gallery-meta">
              <h3 class="gallery-title">${item.title}</h3>
              <p class="gallery-sub">${item.subtitle}</p>
            </div>
          </article>
        `).join('')}
      </div>
    </div>
  `;
}

export function bindGalleryEvents(rerender) {
  const range = document.getElementById('compare-range');
  const afterLayer = document.getElementById('compare-after-layer');
  const handle = document.getElementById('compare-handle');

  if (range && afterLayer && handle) {
    range.addEventListener('input', (e) => {
      sliderValue = Number(e.target.value);
      afterLayer.style.clipPath = `inset(0 0 0 ${sliderValue}%)`;
      handle.style.left = `${sliderValue}%`;
    });
  }

  document.querySelectorAll('[data-gallery-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.galleryFilter;
      rerender();
    });
  });
}
