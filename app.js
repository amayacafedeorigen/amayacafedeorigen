/* Amaya Café de Origen - carrito, libro de recetas y botones */
(function () {
'use strict';

var TOTAL = 16;
var WA_NUMBER = '573126227503';
var PRODS = [
  { id: 'p500', name: 'Café Amaya 500 g', price: 30000, label: '500 gramos', priceText: '$30.000' },
  { id: 'p250', name: 'Café Amaya 250 g', price: 15000, label: '250 gramos', priceText: '$15.000' }
];

var state = {
  cartOpen: false, cart: {}, form: {}, draft: {}, buy: {},
  privOk: false, privOpen: false, payNotice: false, step: 'cart', code: '', readOk: false, readHint: false, spread: 0, touched: {}, submitted: false
};

/* ---------- plantillas ---------- */
var TPL = {
  lines: function (line) { return `<div style="display: flex; flex-direction: column; gap: 12px; padding: 16px 0; border-bottom: 1px solid #3A5446">
<div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 16px">
<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px">
<div style="font-weight: 600; font-size: 18px">${line.name}</div>
<div style="font-size: 15px; color: #B9C7BE">${line.unit}</div>
</div>
<div style="flex: none; font-weight: 600; font-size: 18px; text-align: right; font-variant-numeric: tabular-nums">${line.total}</div>
</div>
<div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px">
<div style="display: flex; align-items: center; gap: 6px">
<button class="qty-btn" data-act="line-minus" data-id="${line.id}" aria-label="Quitar una unidad de ${line.name}">−</button>
<input id="q-${line.id}" class="qty-input" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" autocomplete="off" value="${line.qtyValue}" data-qty-line="${line.id}" aria-label="Cantidad de ${line.name}">
<button class="qty-btn" data-act="line-plus" data-id="${line.id}" aria-label="Agregar una unidad de ${line.name}">+</button>
</div>
<button class="cart-ghost" data-act="line-remove" data-id="${line.id}" aria-label="Quitar ${line.name} del carrito">Quitar</button>
</div>
</div>`; },
  buyCards: function (card) { return `<div class="price-card">
<div style="font-size: 15px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: #B9C7BE">${card.label}</div>
<div style="font-family: 'Bricolage Grotesque', Inter, sans-serif; font-weight: 600; font-size: 40px">${card.price} <span style="font-family: Inter, sans-serif; font-size: 16px; font-weight: 500; color: #B9C7BE">COP</span></div>
<div class="buy-lab">¿Cuántas bolsas?</div>
<div class="buy-row">
<button class="qty-btn" data-act="buy-minus" data-id="${card.id}" aria-label="Una bolsa menos de ${card.label}">−</button>
<input id="buy-${card.id}" class="qty-input" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" autocomplete="off" value="${card.qtyValue}" data-qty-buy="${card.id}" aria-label="Cantidad de bolsas de ${card.label}">
<button class="qty-btn" data-act="buy-plus" data-id="${card.id}" aria-label="Una bolsa más de ${card.label}">+</button>
<div class="buy-quick"><button class="chip" data-act="buy-q2" data-id="${card.id}">2</button><button class="chip" data-act="buy-q5" data-id="${card.id}">5</button><button class="chip" data-act="buy-q10" data-id="${card.id}">10</button></div>
</div>
<div class="buy-total">${card.preview}</div>
<button class="add-btn btn btn-primary btn-sm" data-act="buy-add" data-id="${card.id}" style="margin-top: 6px; background-color: var(--accent)">Agregar ${card.addLabel}</button>
<div style="min-height: 20px; font-size: 14px; font-weight: 600; color: #E8C25A">${card.inCart}</div>
</div>`; },
  dots: function (item) { return `<button class="bk-btn" data-act="go" data-n="${item.i}" aria-label="Ir a la página ${item.n}" style="width: 24px; height: 44px; padding: 0; border: 0; background: transparent; display: flex; align-items: center; justify-content: center; cursor: pointer"><span class="bk-dot${item.on}"></span></button>`; }
};

/* ---------- utilidades ---------- */
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function fmt(n) { return '$' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function digits(s) { return String(s || '').replace(/\D/g, ''); }
function prod(id) { return PRODS.filter(function (p) { return p.id === id; })[0]; }
function qtyOf(id) { return state.cart[id] || 0; }
function setQty(id, n) { state.cart[id] = Math.max(0, Math.min(99, n)); }
function buyRaw(id) { return state.buy[id] !== undefined ? state.buy[id] : '1'; }
function buyN(id) { var n = parseInt(buyRaw(id), 10); return n >= 1 ? Math.min(99, n) : 1; }
function val(k) { return String(state.form[k] || '').trim(); }


/* ---------- validación de datos ---------- */
function cleanName(v) { return String(v || '').trim().replace(/\s+/g, ' '); }
function fmtPhone(v) {
  var d = digits(v).slice(0, 10);
  return [d.slice(0, 3), d.slice(3, 6), d.slice(6, 10)].filter(Boolean).join(' ');
}
function cityName() { return val('city') === '__otro' ? cleanName(val('cityOther')) : val('city'); }
var CHECKS = {
  name: function () {
    var v = cleanName(val('name'));
    if (!v) return 'Escribe tu nombre y apellido.';
    if (!/^[\p{L}][\p{L}'.\- ]*$/u.test(v)) return 'Usa solo letras en el nombre.';
    var w = v.split(' ');
    if (w.length < 2 || w.some(function (x) { return x.replace(/[^\p{L}]/gu, '').length < 2; })) return 'Escribe tu nombre y tu apellido.';
    if (/(\p{L})\1{3,}/u.test(v)) return 'Revisa tu nombre, parece tener letras repetidas.';
    return '';
  },
  phone: function () {
    var d = digits(val('phone'));
    if (!d) return 'Escribe tu número de celular.';
    if (d.length !== 10) return 'El celular debe tener 10 dígitos (ahora tiene ' + d.length + ').';
    if (!/^3[0-5]\d{8}$/.test(d)) return 'Debe ser un celular colombiano que empiece por 3, por ejemplo 300 123 4567.';
    if (/(\d)\1{6,}/.test(d)) return 'Revisa el número, parece incorrecto.';
    return '';
  },
  phone2: function () {
    var d = digits(val('phone2'));
    if (!d) return 'Escribe otra vez tu celular para confirmarlo.';
    if (d !== digits(val('phone'))) return 'Los dos números no coinciden.';
    return '';
  },
  dept: function () { return val('dept') ? '' : 'Selecciona tu departamento.'; },
  city: function () {
    if (!val('dept')) return '';
    if (!val('city')) return 'Selecciona tu ciudad o municipio.';
    if (val('city') === '__otro') {
      var c = cleanName(val('cityOther'));
      if (c.length < 3 || !/^[\p{L}][\p{L}'.\- ]*$/u.test(c)) return 'Escribe el nombre de tu municipio (solo letras).';
    }
    return '';
  },
  address: function () {
    var v = cleanName(val('address'));
    if (!v) return 'Escribe la dirección de entrega.';
    if (v.length < 8 || !/\p{L}{3,}/u.test(v)) return 'Escribe la dirección completa: calle o carrera, número y barrio.';
    if (!/\d/.test(v)) return 'Incluye el número de la dirección (ej: Calle 10 # 5-20).';
    return '';
  },
  email: function () {
    var v = val('email');
    if (!v) return 'Escribe tu correo: allí te enviamos el recibo del pago.';
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'Escribe un correo válido, por ejemplo nombre@correo.com.';
  },
  coupon: function () {
    var v = val('coupon');
    if (!v) return '';
    return /^[A-Za-z0-9-]{3,20}$/.test(v) ? '' : 'El cupón solo lleva letras, números o guiones (3 a 20).';
  }
};
function validateAll() {
  var out = {};
  Object.keys(CHECKS).forEach(function (k) { var m = CHECKS[k](); if (m) out[k] = m; });
  return out;
}
function renderFields() {
  var errs = validateAll();
  Object.keys(CHECKS).forEach(function (k) {
    var box = $('[data-fld="' + k + '"]');
    var input = $('#c-' + k);
    if (!box || !input) return;
    var show = !!errs[k] && (state.touched[k] || state.submitted);
    var err = $('.fld-err', box);
    err.hidden = !show;
    err.textContent = show ? errs[k] : '';
    input.setAttribute('aria-invalid', show ? 'true' : 'false');
    box.classList.toggle('is-bad', show);
    box.classList.toggle('is-ok', !errs[k] && !!val(k));
  });
  var other = $('#c-cityOther');
  if (other) other.hidden = val('city') !== '__otro';
}
function fillDepts() {
  var s = $('#c-dept'); if (!s) return;
  Object.keys(window.COLOMBIA || {}).forEach(function (d) {
    var o = document.createElement('option'); o.value = d; o.textContent = d; s.appendChild(o);
  });
}
function fillCities() {
  var s = $('#c-city'); if (!s) return;
  var list = (window.COLOMBIA || {})[val('dept')] || [];
  s.innerHTML = '';
  var first = document.createElement('option');
  first.value = ''; first.textContent = val('dept') ? 'Selecciona la ciudad o municipio' : 'Primero elige el departamento';
  s.appendChild(first);
  list.forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = c; s.appendChild(o); });
  if (val('dept')) { var x = document.createElement('option'); x.value = '__otro'; x.textContent = 'Mi municipio no aparece'; s.appendChild(x); }
  s.disabled = !val('dept');
  s.value = '';
}

/* ---------- cálculo del carrito ---------- */
function compute() {
  var lines = PRODS.filter(function (p) { return qtyOf(p.id) > 0; }).map(function (p) {
    var q = qtyOf(p.id);
    return {
      id: p.id, name: p.name, qty: q,
      unit: fmt(p.price) + ' c/u', total: fmt(p.price * q),
      qtyValue: state.draft[p.id] !== undefined ? state.draft[p.id] : String(q)
    };
  });
  var count = lines.reduce(function (s, l) { return s + l.qty; }, 0);
  var subtotalN = PRODS.reduce(function (s, p) { return s + p.price * qtyOf(p.id); }, 0);
  var errs = validateAll();
  var labels = { name: 'nombre', phone: 'celular', phone2: 'confirmación del celular', dept: 'departamento', city: 'ciudad', address: 'dirección', email: 'correo', coupon: 'cupón' };
  var bad = Object.keys(errs).map(function (k) { return labels[k]; });
  if (!state.privOk) bad.push('aceptar las políticas de privacidad');
  var hasItems = count > 0;
  var canSend = hasItems && bad.length === 0;
  var orderLines = lines.map(function (l) { return '- ' + l.qty + ' x ' + l.name + ' (' + l.total + ')'; }).join('\n');
  var msg = 'Hola Amaya Café de Origen, hice un pedido y ya pagué por Nequi.\nPedido: ' + (state.code || '') + '\n' + orderLines +
    '\nTOTAL PAGADO: ' + fmt(subtotalN) + ' COP (el envío lo pago aparte a Inter Rapidísimo)\n\n' +
    'Nombre: ' + cleanName(val('name')) + '\nTeléfono: +57 ' + fmtPhone(val('phone')) + '\nCiudad: ' + cityName() + ', ' + val('dept') +
    '\nDirección: ' + val('address') + '\nCorreo: ' + val('email') +
    (val('coupon') ? '\nCupón: ' + val('coupon') : '') + '\nPolíticas de privacidad: aceptadas\n\nAdjunto la captura del pago.';
  return {
    lines: lines, count: count, subtotal: fmt(subtotalN), hasItems: hasItems,
    canSend: canSend, phoneMismatch: false, subtotalN: subtotalN, msg: msg,
    missingMsg: !hasItems ? 'Agrega al menos una bolsa al carrito.' :
      'Revisa: ' + bad.join(', ') + '.',
    waLink: 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(msg)
  };
}

/* ---------- dibujar ---------- */
function keepFocus(fn) {
  var a = document.activeElement, id = a && a.id, pos = null;
  try { pos = a && a.selectionStart; } catch (e) {}
  fn();
  if (id) {
    var el = document.getElementById(id);
    if (el && el !== document.activeElement) {
      el.focus();
      try { if (pos !== null && pos !== undefined) el.setSelectionRange(pos, pos); } catch (e) {}
    }
  }
}

function renderBuy() {
  var cards = PRODS.map(function (p) {
    var n = buyN(p.id);
    return {
      id: p.id, label: p.label, price: p.priceText, qtyValue: buyRaw(p.id),
      preview: 'Total: ' + fmt(p.price * n) + ' COP',
      addLabel: n === 1 ? '1 bolsa' : n + ' bolsas',
      inCart: qtyOf(p.id) ? 'En tu carrito: ' + qtyOf(p.id) : ''
    };
  });
  $('[data-list="buyCards"]').innerHTML = cards.map(TPL.buyCards).join('');
}

var lastCount = 0, toastTimer = null;
function notifyAdded(n) {
  $$('.cart-fab, .mini-cart').forEach(function (el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); });
  var t = $('.toast'); if (!t) return;
  t.textContent = 'Agregado al carrito · ' + n + (n === 1 ? ' bolsa' : ' bolsas');
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.classList.remove('on'); }, 2200);
}

function renderCart() {
  var c = compute();
  document.body.classList.toggle('cart-open', state.cartOpen);
  var flags = {
    noItems: !c.hasItems, hasItems: c.hasItems, canSend: c.canSend, cannotSend: !c.canSend,
    phoneMismatch: c.phoneMismatch, privOpen: state.privOpen, payNotice: false,
    readHint: state.readHint && !state.readOk,
    stepCart: state.step === 'cart' || !c.canSend, stepPay: state.step === 'pay' && c.canSend
  };
  $$('[data-show]').forEach(function (el) { el.hidden = !flags[el.getAttribute('data-show')]; });
  var texts = { cartCount: c.count, subtotal: c.subtotal, orderCode: state.code, missingMsg: c.missingMsg, pageLabel: 'Página ' + (state.spread + 1) + ' de ' + TOTAL };
  $$('[data-bind]').forEach(function (el) { var k = el.getAttribute('data-bind'); if (k in texts) el.textContent = texts[k]; });
  $$('[data-bind-href="waLink"]').forEach(function (a) { a.setAttribute('href', c.waLink); });
  if (c.count > lastCount) notifyAdded(c.count);
  lastCount = c.count;
  renderFields();
  var rd = $('#c-read'); if (rd) rd.checked = state.readOk;
  var wa = $('.pay-wa'); if (wa) wa.classList.toggle('is-off', !state.readOk);
  var priv = $('#c-priv'); if (priv) priv.checked = state.privOk;
  var pr = $('.priv-read'); if (pr) pr.setAttribute('aria-expanded', state.privOpen ? 'true' : 'false');
  $('[data-list="lines"]').innerHTML = c.lines.map(TPL.lines).join('');
  renderBuy();
}

function renderBook() {
  $$('.bk-spread').forEach(function (el, i) {
    el.classList.toggle('is-active', i === state.spread);
    el.classList.toggle('is-before', i < state.spread);
  });
  var items = [];
  for (var i = 0; i < TOTAL; i++) items.push({ i: i, n: i + 1, on: i === state.spread ? ' on' : '' });
  $('[data-list="dots"]').innerHTML = items.map(TPL.dots).join('');
  $$('[data-act="prev"]').forEach(function (b) { b.disabled = state.spread === 0; });
  $$('[data-act="next"]').forEach(function (b) { b.disabled = state.spread === TOTAL - 1; });
  var pl = $('[data-bind="pageLabel"]'); if (pl) pl.textContent = 'Página ' + (state.spread + 1) + ' de ' + TOTAL;
}

function goTo(n) { state.spread = Math.max(0, Math.min(TOTAL - 1, n)); renderBook(); }

/* ---------- guardar pedido (Supabase) ---------- */
function saveOrder() {
  var cfg = window.AMAYA_CONFIG || {};
  if (!cfg.supabaseUrl || !cfg.anonKey) return;
  var c = compute();
  var body = {
    code: state.code,
    items: c.lines.map(function (l) { return { id: l.id, qty: l.qty }; }),
    customer: {
      name: cleanName(val('name')), phone: '+57' + val('phone').replace(/\D/g, ''), email: val('email'),
      dept: val('dept'), city: cityName(), address: val('address')
    },
    coupon: val('coupon') || null
  };
  try {
    fetch(cfg.supabaseUrl + '/functions/v1/' + (cfg.createOrderFn || 'create-order'), {
      method: 'POST', keepalive: true,
      headers: { 'Content-Type': 'application/json', 'apikey': cfg.anonKey, 'Authorization': 'Bearer ' + cfg.anonKey },
      body: JSON.stringify(body)
    }).catch(function () {});
  } catch (e) {}
}

/* ---------- acciones ---------- */
var ACTIONS = {
  openCart: function () { state.cartOpen = true; renderCart(); },
  closeCart: function () { state.cartOpen = false; state.step = 'cart'; renderCart(); },
  showCoffee: function () {
    state.cartOpen = false; renderCart();
    setTimeout(function () {
      var img = $('.shot');
      if (img && img.scrollIntoView) img.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  },
  playStory: function (el) {
    var box = el.closest('.story-box');
    var v = box ? $('.story-main-video', box) : null;
    if (!v) return;
    v.loop = false; v.muted = false; v.controls = true; v.currentTime = 0;
    var p = v.play(); if (p && p.catch) p.catch(function () {});
  },
  toTop: function () { window.scrollTo({ top: 0, behavior: 'smooth' }); },
  scrollDown: function () { var tk = $('.tick'); window.scrollTo({ top: tk ? tk.offsetTop : window.innerHeight, behavior: 'smooth' }); },
  prev: function () { goTo(state.spread - 1); },
  next: function () { goTo(state.spread + 1); },
  go: function (el) { goTo(parseInt(el.getAttribute('data-n'), 10)); },
  togglePriv: function (el) { state.privOk = !!el.checked; renderCart(); },
  togglePrivText: function () { state.privOpen = !state.privOpen; renderCart(); },
  reveal: function () {
    state.submitted = true; renderCart();
    var order = ['name', 'phone', 'phone2', 'dept', 'city', 'address', 'email', 'coupon'], errs = validateAll();
    for (var i = 0; i < order.length; i++) {
      if (errs[order[i]]) { var el = $('#c-' + order[i]); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus({ preventScroll: true }); } return; }
    }
    if (!state.privOk) { var pc = $('#c-priv'); if (pc) { pc.scrollIntoView({ behavior: 'smooth', block: 'center' }); pc.focus({ preventScroll: true }); } }
  },
  goPay: function () {
    if (!compute().canSend) return;
    if (!state.code) state.code = 'AMY-' + Math.random().toString(36).slice(2, 6).toUpperCase() + Date.now().toString(36).slice(-2).toUpperCase();
    state.step = 'pay'; state.readOk = false; state.readHint = false; renderCart();
    var sc = $('.cart-panel > div:nth-child(2)'); if (sc) sc.scrollTop = 0;
  },
  backCart: function () { state.step = 'cart'; renderCart(); },
  copyNequi: function (el) {
    var done = function () { el.textContent = '¡Copiado!'; setTimeout(function () { el.textContent = 'Copiar número'; }, 1800); };
    try { navigator.clipboard.writeText('3126227503').then(done, done); } catch (e) { done(); }
  },
  toggleRead: function (el) { state.readOk = !!el.checked; state.readHint = false; renderCart(); },
  sendWa: function (el, e) {
    if (!state.readOk) {
      if (e) e.preventDefault();
      state.readHint = true; renderCart();
      var r = $('.pay-read'); if (r) r.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    saveOrder();
  },
  clearCart: function () { state.cart = {}; renderCart(); },
  'line-minus': function (el) { var id = el.getAttribute('data-id'); setQty(id, qtyOf(id) - 1); delete state.draft[id]; renderCart(); },
  'line-plus': function (el) { var id = el.getAttribute('data-id'); setQty(id, qtyOf(id) + 1); delete state.draft[id]; renderCart(); },
  'line-remove': function (el) { var id = el.getAttribute('data-id'); setQty(id, 0); delete state.draft[id]; renderCart(); },
  'buy-minus': function (el) { var id = el.getAttribute('data-id'); state.buy[id] = String(Math.max(1, buyN(id) - 1)); renderBuy(); },
  'buy-plus': function (el) { var id = el.getAttribute('data-id'); state.buy[id] = String(Math.min(99, buyN(id) + 1)); renderBuy(); },
  'buy-q2': function (el) { state.buy[el.getAttribute('data-id')] = '2'; renderBuy(); },
  'buy-q5': function (el) { state.buy[el.getAttribute('data-id')] = '5'; renderBuy(); },
  'buy-q10': function (el) { state.buy[el.getAttribute('data-id')] = '10'; renderBuy(); },
  'buy-add': function (el) { var id = el.getAttribute('data-id'); setQty(id, qtyOf(id) + buyN(id)); renderCart(); }
};

document.addEventListener('click', function (e) {
  var el = e.target.closest ? e.target.closest('[data-act]') : null;
  if (!el) return;
  var fn = ACTIONS[el.getAttribute('data-act')];
  if (!fn) return;
  if (el.tagName === 'A' && el.getAttribute('href') === '#') e.preventDefault();
  fn(el, e);
});

document.addEventListener('input', function (e) {
  var t = e.target;
  if (t.hasAttribute('data-field')) {
    var f = t.getAttribute('data-field');
    if (f === 'phone' || f === 'phone2') { t.value = fmtPhone(t.value); if (f === 'phone2' && digits(t.value).length >= 10) state.touched.phone2 = true; }
    if (f === 'coupon') t.value = t.value.toUpperCase().replace(/[^A-Z0-9-]/g, '');
    state.form[f] = t.value;
    if (f === 'dept') { state.form.city = ''; state.form.cityOther = ''; state.touched.city = false; fillCities(); }
    if (f === 'city' && t.value !== '__otro') state.form.cityOther = '';
    keepFocus(renderCart);
    return;
  }
  var raw;
  if (t.hasAttribute('data-qty-line')) {
    var id = t.getAttribute('data-qty-line');
    raw = String(t.value).replace(/\D/g, '').slice(0, 2);
    var n = parseInt(raw, 10);
    if (raw !== '' && n >= 1) { setQty(id, n); delete state.draft[id]; }
    else state.draft[id] = raw;
    keepFocus(renderCart);
  } else if (t.hasAttribute('data-qty-buy')) {
    state.buy[t.getAttribute('data-qty-buy')] = String(t.value).replace(/\D/g, '').slice(0, 2);
    keepFocus(renderBuy);
  }
});

document.addEventListener('focusout', function (e) {
  var t = e.target;
  if (!t.hasAttribute) return;
  var id;
  if (t.hasAttribute('data-field')) { state.touched[t.getAttribute('data-field')] = true; renderFields(); return; }
  if (t.hasAttribute('data-qty-line')) {
    id = t.getAttribute('data-qty-line');
    delete state.draft[id];
    t.value = String(qtyOf(id));
  } else if (t.hasAttribute('data-qty-buy')) {
    id = t.getAttribute('data-qty-buy');
    state.buy[id] = String(buyN(id));
    t.value = state.buy[id];
  }
});

/* barra de progreso, menú rápido y botón de subir */
(function () {
  var bar = $('.progress i'), mini = $('.mini-nav'), up = $('.to-top'), ticking = false;
  function onScroll() {
    var y = window.scrollY || 0, max = document.documentElement.scrollHeight - window.innerHeight;
    if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
    if (mini) mini.classList.toggle('show', y > window.innerHeight * 0.75);
    if (up) up.classList.toggle('show', y > 1200);
    ticking = false;
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();
})();

/* inclinación suave de la foto principal y luz que sigue al cursor */
(function () {
  var fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!fine || reduce) return;
  var hb = $('.hv-box'), top = $('.top-wrap');
  if (hb) {
    hb.addEventListener('pointermove', function (e) {
      var r = hb.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      hb.style.transform = 'perspective(900px) rotateY(' + (x * 7).toFixed(2) + 'deg) rotateX(' + (-y * 7).toFixed(2) + 'deg)';
    });
    hb.addEventListener('pointerleave', function () { hb.style.transform = ''; });
  }
  if (top) {
    top.addEventListener('pointermove', function (e) {
      var r = top.getBoundingClientRect();
      top.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      top.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
  }
})();

/* aparición suave al hacer scroll */
(function () {
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window)) return;
  var els = $$('.stage, .story-box, .bk-book, .shot, .sec h2');
  els.forEach(function (el, i) { el.classList.add('reveal'); });
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  els.forEach(function (el) { io.observe(el); });
})();

fillDepts();
fillCities();
renderCart();
renderBook();
})();
