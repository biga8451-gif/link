/* KALETA PWA - Vanilla JS */

const LS_THEME_KEY = 'kaleta_theme';
const LS_CART_KEY = 'kaleta_cart_v1';

let cart = { items: [] };
let toastTimer = null;

function moneyF(n){
  try{
    return new Intl.NumberFormat('fr-FR').format(Number(n)) + ' F';
  }catch{
    return `${n} F`;
  }
}

function safeParse(json, fallback){
  try{ return JSON.parse(json) ?? fallback; }catch{ return fallback; }
}

function setTheme(theme){
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  localStorage.setItem(LS_THEME_KEY, theme);
  updateThemeToggleIcon(theme);
}

function updateThemeToggleIcon(theme){
  const btn = document.getElementById('themeToggle');
  if(!btn) return;
  const i = btn.querySelector('i');
  if(!i) return;
  if(theme === 'light'){
    i.className = 'fa-solid fa-moon';
  }else{
    i.className = 'fa-solid fa-sun';
  }
}

function detectAndApplyTheme(){
  const saved = localStorage.getItem(LS_THEME_KEY);
  if(saved === 'light' || saved === 'dark'){
    setTheme(saved);
    return;
  }
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  setTheme(prefersDark && prefersDark.matches ? 'dark' : 'light');
}

/* Loader */
function hideLoader(){
  const l = document.getElementById('loader');
  if(!l) return;
  l.style.transition = 'opacity .3s ease';
  l.style.opacity = '0';
  setTimeout(()=>{ l.remove(); }, 320);
}

/* Scroll reveal */
function initReveal(){
  const els = document.querySelectorAll('.reveal');
  if(!('IntersectionObserver' in window)){
    els.forEach(e=>e.classList.add('show'));
    return;
  }
  const io = new IntersectionObserver((entries)=>{
    entries.forEach(ent=>{
      if(ent.isIntersecting){
        ent.target.classList.add('show');
        io.unobserve(ent.target);
      }
    })
  }, { threshold: 0.12 });
  els.forEach(e=>io.observe(e));
}

/* Navbar scroll blur */
function initNavbar(){
  const nav = document.querySelector('.navbar');
  if(!nav) return;
  const onScroll = ()=>{
    nav.dataset.scrolled = (window.scrollY > 10) ? 'true' : 'false';
  }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive:true });
}

/* Back to top & WA float */
function initUtilities(){
  const btn = document.getElementById('backToTop');
  const wa = document.getElementById('waFloat');
  const show = ()=>{
    const y = window.scrollY || 0;
    const s = y > 500;
    if(btn) btn.classList.toggle('show', s);
    if(wa) wa.classList.toggle('show', y > 200);
  }
  show();
  window.addEventListener('scroll', show, { passive:true });
  if(btn){
    btn.addEventListener('click', ()=>window.scrollTo({ top:0, behavior:'smooth' }));
  }
}

/* Toast */
function showToast(html){
  const wrap = document.getElementById('toastWrap');
  if(!wrap) return;
  const toast = wrap.querySelector('.toast');
  toast.innerHTML = html;
  toast.classList.add('show');
  if(toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>{
    toast.classList.remove('show');
  }, 1800);
}

/* Cart storage */
function loadCart(){
  const raw = localStorage.getItem(LS_CART_KEY);
  cart = safeParse(raw, { items: [] });
  if(!cart || !Array.isArray(cart.items)) cart = { items: [] };
}

function saveCart(){
  localStorage.setItem(LS_CART_KEY, JSON.stringify(cart));
}

function getItemById(id){
  return cart.items.find(x => x.id === id);
}

function cartCount(){
  return cart.items.reduce((a,b)=>a + (Number(b.qty)||0), 0);
}

function cartTotal(){
  return cart.items.reduce((a,b)=>a + (Number(b.price)||0)*(Number(b.qty)||0), 0);
}

function updateCartBadge(){
  const badge = document.querySelector('[data-cart-count]');
  const count = cartCount();
  if(!badge) return;
  badge.textContent = String(count);
  badge.style.display = count > 0 ? 'inline-flex' : 'none';
}

function openCart(){
  const overlay = document.querySelector('.drawer-overlay');
  const drawer = document.querySelector('.drawer');
  if(!overlay || !drawer) return;
  overlay.classList.add('show');
  drawer.classList.add('show');
  renderCart();
}

function closeCart(){
  const overlay = document.querySelector('.drawer-overlay');
  const drawer = document.querySelector('.drawer');
  if(!overlay || !drawer) return;
  overlay.classList.remove('show');
  drawer.classList.remove('show');
}

function initCartUI(){
  const overlay = document.querySelector('.drawer-overlay');
  const closeBtn = document.querySelector('[data-drawer-close]');
  if(overlay) overlay.addEventListener('click', closeCart);
  if(closeBtn) closeBtn.addEventListener('click', closeCart);
  const continueBtns = document.querySelectorAll('[data-cart-continue]');
  continueBtns.forEach(b=>b.addEventListener('click', ()=>closeCart()));
  const clearBtn = document.querySelector('[data-cart-clear]');
  if(clearBtn) clearBtn.addEventListener('click', ()=>{ cart.items = []; saveCart(); updateCartBadge(); renderCart(); showToast('Panier vidé'); });

  const waBtn = document.querySelector('[data-cart-whatsapp]');
  if(waBtn) waBtn.addEventListener('click', commanderWhatsApp);

  updateCartBadge();
  renderCart();
}

function haptic(){
  try{ if(navigator.vibrate) navigator.vibrate(12); }catch{}
}

function addToCart(product){
  // product: {id, name, price, image}
  const existing = getItemById(product.id);
  if(existing){
    existing.qty += 1;
  }else{
    cart.items.push({ ...product, qty: 1 });
  }
  saveCart();
  updateCartBadge();
  renderCart();
  showToast(`Produit ajouté : <strong>${escapeHtml(product.name)}</strong>`);
  haptic();
}

function removeFromCart(id){
  const idx = cart.items.findIndex(x=>x.id===id);
  if(idx >= 0){ cart.items.splice(idx,1); saveCart(); updateCartBadge(); renderCart(); }
}

function setQty(id, qty){
  const item = getItemById(id);
  if(!item) return;
  item.qty = Math.max(0, Number(qty)||0);
  if(item.qty === 0) removeFromCart(id);
  else { saveCart(); updateCartBadge(); renderCart(); }
}

function escHtml(s){ return String(s).replace(/[&<>"']/g, c=>({ '&':'&amp;','<':'<','>':'>','"':'"',"'":'&#39;'}[c])); }
function escapeHtml(s){ return escHtml(s); }

function renderCart(){
  const list = document.getElementById('cartItems');
  const totalEl = document.getElementById('cartTotal');
  if(!list || !totalEl) return;

  list.innerHTML = '';
  const items = cart.items;
  if(!items.length){
    list.innerHTML = `<div class="cart-empty">Votre panier est vide. Ajoutez un plat pour commencer ✨</div>`;
    totalEl.textContent = moneyF(0);
    return;
  }

  items.forEach(item=>{
    const row = document.createElement('div');
    row.className = 'cart-item';
    row.innerHTML = `
      <img src="${item.image}" alt="${escapeHtml(item.name)}">
      <div>
        <h4>${escapeHtml(item.name)}</h4>
        <div class="sub">Prix : <strong>${moneyF(item.price)}</strong></div>
        <div class="cart-controls">
          <div class="qty">
            <button type="button" aria-label="-" data-qty-minus="${item.id}"><i class="fa-solid fa-minus"></i></button>
            <span id="qty-${item.id}">${item.qty}</span>
            <button type="button" aria-label="+" data-qty-plus="${item.id}"><i class="fa-solid fa-plus"></i></button>
          </div>
          <div class="subtotal" id="sub-${item.id}">${moneyF(Number(item.price)*Number(item.qty))}</div>
        </div>
      </div>
    `;
    list.appendChild(row);
  });

  totalEl.textContent = moneyF(cartTotal());

  // bind qty controls
  cart.items.forEach(item=>{
    const minus = document.querySelector(`[data-qty-minus="${CSS.escape(item.id)}"]`);
    const plus = document.querySelector(`[data-qty-plus="${CSS.escape(item.id)}"]`);
    if(minus) minus.addEventListener('click', ()=>setQty(item.id, item.qty - 1));
    if(plus) plus.addEventListener('click', ()=>setQty(item.id, item.qty + 1));
  });
}

function buildWhatsAppMessage(){
  const lines = [];
  lines.push('Bonjour KALETA,');
  lines.push('Je souhaite commander :');
  cart.items.forEach(it=>{
    lines.push(`• ${it.name} x${it.qty}`);
  });
  lines.push('');
  lines.push(`Total : ${moneyF(cartTotal()).replace(' F','')} F`);
  return lines.join('\n');
}

function commanderWhatsApp(){
  if(!cart.items.length){
    showToast('Votre panier est vide');
    return;
  }
  const phone = '91008484';
  const msg = encodeURIComponent(buildWhatsAppMessage());
  const url = `https://wa.me/${phone}?text=${msg}`;
  window.open(url, '_blank');
}

/* Product page bindings */
function initProductButtons(){
  document.querySelectorAll('[data-add-to-cart]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const id = btn.getAttribute('data-id');
      const name = btn.getAttribute('data-name');
      const price = Number(btn.getAttribute('data-price')||0);
      const image = btn.getAttribute('data-image') || '';
      addToCart({ id, name, price, image });
    });
  });
}

/* Drawer cart open buttons */
function initCartOpeners(){
  document.querySelectorAll('[data-open-cart]').forEach(b=>{
    b.addEventListener('click', (e)=>{ e.preventDefault(); openCart(); });
  });
}

/* Lightbox for gallery */
function initLightbox(){
  const overlay = document.getElementById('lightboxOverlay');
  const img = overlay ? overlay.querySelector('img') : null;
  const close = overlay ? overlay.querySelector('[data-lightbox-close]') : null;
  if(!overlay || !img) return;

  function open(src){
    img.src = src;
    overlay.classList.add('show');
  }
  function closeLb(){
    overlay.classList.remove('show');
    img.src = '';
  }

  document.querySelectorAll('[data-lightbox-open]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const src = btn.getAttribute('data-src');
      if(src) open(src);
    });
  });
  overlay.addEventListener('click', (e)=>{ if(e.target === overlay) closeLb(); });
  if(close) close.addEventListener('click', closeLb);
  document.addEventListener('keydown', (e)=>{ if(e.key==='Escape') closeLb(); });
}

/* Theme toggle */
function initThemeToggle(){
  const btn = document.getElementById('themeToggle');
  if(!btn) return;
  btn.addEventListener('click', ()=>{
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    setTheme(next);
    showToast(next === 'light' ? 'Mode clair activé' : 'Mode sombre activé');
  });
}

/* Simple page fade */
function initPage(){
  document.body.classList.add('fade-in');
}

/* Init router buttons active state */
function initActiveNav(){
  const links = [...document.querySelectorAll('[data-nav]')];
  const current = location.pathname.split('/').pop() || 'index.html';
  links.forEach(a=>{
    const href = a.getAttribute('href') || '';
    const target = href.split('/').pop();
    const active = target === current || (current==='index.html' && target==='index.html');
    a.classList.toggle('active', active);
  });
}

/* Reservation form validation */
function initReservation(){
  const form = document.getElementById('reservationForm');
  if(!form) return;
  form.addEventListener('submit', (e)=>{
    e.preventDefault();

    const name = form.querySelector('[name="nom"]')?.value.trim();
    const phone = form.querySelector('[name="telephone"]')?.value.trim();
    const persons = form.querySelector('[name="personnes"]')?.value.trim();
    const date = form.querySelector('[name="date"]')?.value;
    const time = form.querySelector('[name="heure"]')?.value;
    const msg = form.querySelector('[name="message"]')?.value.trim();

    const errors = [];
    if(!name) errors.push('Nom requis');
    if(!phone || phone.replace(/\D/g,'').length < 8) errors.push('Téléphone invalide');
    if(!persons || Number(persons) < 1) errors.push('Nombre de personnes invalide');
    if(!date) errors.push('Date requise');
    if(!time) errors.push('Heure requise');

    if(errors.length){
      showToast(errors[0]);
      return;
    }

    showToast('Réservation envoyée ✅');
    form.reset();

    // Option: open WhatsApp with reservation summary
    const waPhone = '91008484';
    const summary = encodeURIComponent(
      `Bonjour KALETA,\nJe souhaite réserver :\n`+
      `- Nom : ${name}\n- Téléphone : ${phone}\n- Personnes : ${persons}\n- Date : ${date}\n- Heure : ${time}\n`+
      (msg ? `- Message : ${msg}\n` : '')
    );
    window.open(`https://wa.me/${waPhone}?text=${summary}`, '_blank');
  });
}

/* Mobile nav dropdown */
function initMobileNav(){
  const toggle = document.querySelector('[data-nav-toggle]');
  const links = document.querySelector('.nav-links');
  if(!toggle || !links) return;

  const setOpen = (open)=>{
    links.classList.toggle('nav-open', !!open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  };

  setOpen(false);
  toggle.setAttribute('aria-expanded','false');

  toggle.addEventListener('click', (e)=>{
    e.preventDefault();
    const isOpen = links.classList.contains('nav-open');
    setOpen(!isOpen);
  });

  document.addEventListener('click', (e)=>{
    if(!links.classList.contains('nav-open')) return;
    if(links.contains(e.target) || toggle.contains(e.target)) return;
    setOpen(false);
  });

  window.addEventListener('keydown', (e)=>{
    if(e.key !== 'Escape') return;
    setOpen(false);
  });

  document.querySelectorAll('[data-nav]').forEach(a=>{
    a.addEventListener('click', ()=>{
      if(links.classList.contains('nav-open')) setOpen(false);
    });
  });
}

/* Main init */
document.addEventListener('DOMContentLoaded', ()=>{
  // PWA: register service worker
  if('serviceWorker' in navigator){
    navigator.serviceWorker.register('/sw.js').catch(()=>{});
  }

  initPage();
  detectAndApplyTheme();
  initNavbar();
  initReveal();
  initUtilities();
  initActiveNav();
  initThemeToggle();
  initMobileNav();
  initCartOpeners();
  initCartUI();
  initProductButtons();
  initLightbox();
  initReservation();
  hideLoader();
});


