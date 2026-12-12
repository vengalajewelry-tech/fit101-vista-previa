/* FIT101 · Movimiento. Base de msvnutrition.com (GSAP + ScrollTrigger + SplitText + Lenis) con más
   energía para un gimnasio: al bajar, cada sección entra (rápido y una sola vez), los precios cuentan,
   la cinta se mueve con el scroll, las pestañas tienen transición y, en computadora, el método se queda
   fijo mientras las fotos pasan. Con «movimiento reducido» o sin JS todo se ve quieto y completo. */
(function () {
	'use strict';

	var html = document.documentElement;
	var body = document.body;
	var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	var ready = function () { window.__fit101Motion = true; html.classList.add('motion-ready'); };

	if (reduce || !window.gsap || !window.ScrollTrigger || !window.SplitText) {
		html.classList.remove('js-motion');
		ready();
		return;
	}

	var gsap = window.gsap;
	var ScrollTrigger = window.ScrollTrigger;
	var SplitText = window.SplitText;
	gsap.registerPlugin(ScrollTrigger, SplitText);

	var EASE = 'expo.out';
	var START = 'top 90%'; // entra apenas asoma: en el celular nada se queda esperando
	var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
	var small = window.matchMedia('(max-width: 960px)').matches;
	var $ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
	var inIntro = function (el) { return !!el.closest('.hero-home, .page-hero, .mobile-menu, .site-header, dialog'); };
	var whenFonts = Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise(function (r) { setTimeout(r, 700); })]);

	/* ---------- Utilidades ---------- */

	// Corre fn(lote) una sola vez cuando los elementos asoman por abajo. Con end 'max' también corre para
	// los que ya quedaron arriba (al recargar a mitad de página o al entrar por un ancla).
	var onView = function (els, fn) {
		if (els.length) { ScrollTrigger.batch(els, { start: START, end: 'max', once: true, interval: 0.08, onEnter: fn }); }
	};

	// Suben y aparecen en cascada. each(el, retraso) agrega extras (iconos, números).
	var rise = function (sel, vars) {
		vars = vars || {};
		var step = vars.stagger || 0.08;
		var els = $(sel).filter(function (el) { return !inIntro(el); });
		if (!els.length) { return; }
		gsap.set(els, { autoAlpha: 0, y: vars.y || 40 });
		onView(els, function (batch) {
			gsap.to(batch, { autoAlpha: 1, y: 0, duration: vars.duration || 1.05, ease: EASE, stagger: step, overwrite: 'auto', clearProps: 'transform' });
			if (vars.each) { batch.forEach(function (el, i) { vars.each(el, i * step); }); }
		});
	};

	// Foto que se descubre de abajo hacia arriba mientras se aleja un poco.
	var HIDDEN = 'inset(100% 0% 0% 0%)';
	var clipIn = function (wrap, delay) {
		var img = wrap.querySelector('img.mx-img');
		var tl = gsap.timeline({ delay: delay || 0 });
		tl.fromTo(wrap, { clipPath: HIDDEN }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.35, ease: 'expo.inOut', clearProps: 'clipPath' }, 0);
		if (img) { tl.fromTo(img, { '--img-s': 1.34 }, { '--img-s': 1.12, duration: 1.8, ease: EASE }, 0); }
		return tl;
	};

	// Icono que se dibuja trazo a trazo. Al crearlo el icono queda vacío; paused: espera a .play().
	var drawSvg = function (svg, delay, paused) {
		var tl = gsap.timeline({ delay: delay || 0, paused: !!paused });
		if (!svg) { return tl; }
		$('path, rect, circle, ellipse, line, polyline', svg).forEach(function (p, i) {
			var len = 0;
			try { len = p.getTotalLength(); } catch (e) { len = 0; }
			var filled = p.getAttribute('fill') && p.getAttribute('fill') !== 'none';
			if (filled || !len) {
				tl.fromTo(p, { opacity: 0, scale: 0.4, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(2)' }, 0.25 + i * 0.05);
				return;
			}
			tl.fromTo(p, { strokeDasharray: len + 1, strokeDashoffset: len + 1 }, { strokeDashoffset: 0, duration: 1.1, ease: 'power2.inOut', clearProps: 'strokeDasharray,strokeDashoffset' }, i * 0.07);
		});
		return tl;
	};

	// Números que suben desde cero. Toma el primer número del elemento (no el precio tachado); mientras
	// cuenta, el valor real queda para lectores de pantalla y el ancho reservado evita que la fila se
	// mueva. Al terminar vuelve a ser texto normal (se copia bien: «$130», no «$130130»).
	var prepCount = function (el) {
		if (el.__count) { return el.__count; }
		if (el.__count === null) { return null; }
		el.__count = null;
		var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
		var node, m = null;
		while ((node = walker.nextNode())) {
			if (node.parentNode.closest('del, .sr-only')) { continue; }
			m = node.nodeValue.match(/^(\D*?)(\d+)([\s\S]*)$/);
			if (m) { break; }
		}
		if (!m || parseInt(m[2], 10) < 5) { return null; }
		var wrap = document.createElement('span');
		wrap.className = 'count';
		var sr = document.createElement('span');
		sr.className = 'sr-only';
		sr.textContent = m[2];
		var vis = document.createElement('span');
		vis.className = 'count__n';
		vis.setAttribute('aria-hidden', 'true');
		vis.textContent = m[2];
		if (m[1]) { wrap.appendChild(document.createTextNode(m[1])); }
		wrap.appendChild(sr);
		wrap.appendChild(vis);
		var frag = document.createDocumentFragment();
		frag.appendChild(wrap);
		if (m[3]) { frag.appendChild(document.createTextNode(m[3])); }
		node.parentNode.replaceChild(frag, node);
		el.__count = { wrap: wrap, vis: vis, text: m[1] + m[2], target: parseInt(m[2], 10), tween: null };
		return el.__count;
	};
	var countUp = function (el, delay) {
		var c = prepCount(el);
		if (!c) { return; }
		if (c.tween) { c.tween.kill(); }
		c.vis.style.minWidth = '';
		c.vis.textContent = c.target;
		var w = c.vis.getBoundingClientRect().width;
		if (w) { c.vis.style.minWidth = Math.ceil(w) + 'px'; }
		var o = { v: 0 };
		c.vis.textContent = '0';
		c.tween = gsap.to(o, {
			v: c.target,
			duration: 1.4,
			delay: delay || 0,
			ease: 'power3.out',
			onUpdate: function () { c.vis.textContent = Math.round(o.v); },
			onComplete: function () {
				c.wrap.parentNode.replaceChild(document.createTextNode(c.text), c.wrap);
				el.__count = undefined; // la próxima vez (al cambiar de pestaña) se prepara de nuevo
			}
		});
	};

	/* ---------- Scroll suave (solo con mouse; en táctil el nativo es mejor) ---------- */
	var lenis = null;
	if (window.Lenis && finePointer) {
		// lerp en vez de duración fija: sigue al mouse y al trackpad de cerca, sin esa inercia extra que
		// se siente «flotada» (con duración, cada giro de la rueda tardaba 1,1 s en llegar).
		lenis = new window.Lenis({
			lerp: 0.12,
			wheelMultiplier: 1,
			smoothWheel: true,
			anchors: true, // respeta el scroll-padding del CSS
			allowNestedScroll: true,
			prevent: function (node) { return !!(node.closest && node.closest('.mobile-menu, dialog')); }
		});
		window.__fit101Lenis = lenis;
		lenis.on('scroll', ScrollTrigger.update);
		// El método fijo agrega alto a la página: Lenis debe conocer el nuevo final.
		ScrollTrigger.addEventListener('refresh', function () { lenis.resize(); });
		gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
		gsap.ticker.lagSmoothing(0);
	}
	document.addEventListener('fit101:lock', function () { if (lenis) { lenis.stop(); } });
	document.addEventListener('fit101:unlock', function () { if (lenis) { lenis.start(); } });

	/* ---------- Encabezado y barra de progreso ---------- */
	var header = document.querySelector('[data-header]');
	if (header) {
		ScrollTrigger.create({
			start: 0,
			end: 'max',
			onUpdate: function (self) {
				var y = self.scroll();
				header.classList.toggle('is-scrolled', y > 8);
				if (html.classList.contains('is-menu-open')) { return; }
				if (y < 160 || self.direction !== 1) { header.classList.remove('is-hidden'); }
				else { header.classList.add('is-hidden'); }
			}
		});
		header.addEventListener('focusin', function () { header.classList.remove('is-hidden'); });
	}
	var bar = document.createElement('div');
	bar.className = 'scroll-progress';
	bar.setAttribute('aria-hidden', 'true');
	body.appendChild(bar);
	gsap.to(bar, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });

	/* ---------- Intro del encabezado ---------- */
	var intro = gsap.timeline({ defaults: { ease: EASE } });
	var headerItems = $('.site-header .brand, .main-nav li, .site-header__actions > *, .site-header .menu-toggle');
	if (headerItems.length) {
		intro.fromTo(headerItems, { autoAlpha: 0, y: -14 }, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.05 }, 0);
	}

	/* ---------- Intro del hero (y salida al bajar: la foto se queda atrás y el texto se desvanece) ---------- */
	var hero = document.querySelector('.hero-home');
	if (hero) {
		var copy = hero.querySelector('.hero-home__copy');
		var title = hero.querySelector('.hero-home__title');
		var media = hero.querySelector('.hero-home__media');
		var photo = hero.querySelector('.hero-home__photo img');
		var lines = $(':scope > span', title);
		lines.forEach(function (s) {
			var mask = document.createElement('span');
			mask.className = 'line-mask';
			s.parentNode.insertBefore(mask, s);
			mask.appendChild(s);
		});
		gsap.set(title, { autoAlpha: 1 });
		gsap.set(lines, { yPercent: 115 });

		intro
			.fromTo(media, { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.6, ease: 'power2.out' }, 0.05)
			.fromTo(photo, { '--img-s': 1.14 }, { '--img-s': 1, duration: 2.2 }, 0.05)
			.to(lines, { yPercent: 0, duration: 1.35, stagger: 0.12 }, 0.2)
			.fromTo($(':scope > *:not(.hero-home__title)', copy), { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 1.1, stagger: 0.08 }, 0.55)
			.fromTo(title.querySelector('.is-soft'), { '--shine': '140%' }, { '--shine': '-40%', duration: 1.8, ease: 'power2.inOut' }, 1.1);
		var tag = hero.querySelector('.hero-tag');
		if (tag) { intro.fromTo(tag, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 1.1, clearProps: 'transform' }, 1.0); }

		gsap.to(media, { y: small ? 40 : 110, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
		gsap.to(copy, { y: small ? -20 : -70, autoAlpha: 0.25, ease: 'none', scrollTrigger: { trigger: hero, start: 'center top', end: 'bottom top', scrub: true } });
	}

	/* ---------- Intro del encabezado de las páginas internas (y salida al bajar) ---------- */
	var pageHero = document.querySelector('.page-hero');
	if (pageHero) {
		var pCopy = pageHero.querySelector('.page-hero__copy');
		var pTitle = pageHero.querySelector('.page-hero__title');
		var pMedia = pageHero.querySelector('.page-hero__media');
		var pRest = $(':scope > *:not(.page-hero__title)', pCopy);
		gsap.set(pTitle, { autoAlpha: 0 });
		if (pMedia) {
			var pImg = pMedia.querySelector('img');
			intro
				.fromTo(pMedia, { autoAlpha: 0, clipPath: 'inset(8% 0% 0% 0% round 12px)' }, { autoAlpha: 1, clipPath: 'inset(0% 0% 0% 0% round 12px)', duration: 1.5, ease: 'power3.out', clearProps: 'clipPath' }, 0.1)
				.fromTo(pImg, { '--img-s': 1.16 }, { '--img-s': 1.08, duration: 2 }, 0.1);
			gsap.to(pImg, { '--py': '3.5%', ease: 'none', scrollTrigger: { trigger: pageHero, start: 'top top', end: 'bottom top', scrub: true } });
		}
		intro.fromTo(pRest, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 1.1, stagger: 0.07 }, 0.45);
		gsap.to(pCopy, { y: small ? -16 : -50, autoAlpha: 0.3, ease: 'none', scrollTrigger: { trigger: pageHero, start: 'center top', end: 'bottom top', scrub: true } });
		whenFonts.then(function () {
			gsap.set(pTitle, { autoAlpha: 1 });
			SplitText.create(pTitle, {
				type: 'lines',
				mask: 'lines',
				linesClass: 'split-line',
				autoSplit: true,
				onSplit: function (self) { return gsap.from(self.lines, { yPercent: 118, duration: 1.3, ease: EASE, stagger: 0.1, delay: 0.15 }); }
			});
		});
	}

	/* ---------- Fotos con un leve parallax al bajar ---------- */
	$('.mode-card__media img, .stack__photo img, .space__photo img, .diff__photo img').forEach(function (img) {
		img.classList.add('mx-img');
		gsap.fromTo(img, { '--py': '-5%' }, {
			'--py': '5%',
			ease: 'none',
			scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true }
		});
	});

	/* ---------- Acerca de, el método (computadora): la lista se queda quieta y al bajar pasa de un pilar al siguiente.
	   La foto del pilar activo ocupa la derecha. Clic en un pilar = baja hasta él. Va antes de los revelados:
	   el pin cambia el alto de la página y los demás se miden después. ---------- */
	gsap.matchMedia().add('(min-width: 1081px) and (min-height: 700px)', function () {
		var undo = [];
		$('[data-pilares]').forEach(function (box) {
			var items = $('.pilares__item', box);
			var figs = items.map(function (it) { return it.querySelector('.pilares__photo'); });
			if (items.length < 2 || figs.indexOf(null) > -1) { return; }
			var stage = document.createElement('div');
			stage.className = 'pilares__stage';
			figs.forEach(function (f) { stage.appendChild(f); });
			box.appendChild(stage);
			box.classList.add('is-pilares');
			gsap.set(figs, { clipPath: HIDDEN });
			var cur = -1, st = null;
			var show = function (i) {
				if (i === cur) { return; }
				var prev = cur;
				cur = i;
				items.forEach(function (it, k) {
					it.classList.toggle('is-on', k === i);
					it.querySelector('.pilares__hit').setAttribute('aria-pressed', k === i ? 'true' : 'false');
				});
				figs.forEach(function (f, k) { f.style.zIndex = k === i ? 2 : (k === prev ? 1 : 0); });
				// Bajando, la foto nueva sube desde abajo; subiendo, baja desde arriba.
				gsap.fromTo(figs[i], { clipPath: prev > i ? 'inset(0% 0% 100% 0%)' : HIDDEN }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.9, ease: 'power3.inOut', overwrite: true });
				gsap.fromTo(figs[i].querySelector('img'), { scale: 1.14 }, { scale: 1, duration: 1.2, ease: EASE, overwrite: true });
			};
			items.forEach(function (it, k) {
				var b = document.createElement('button');
				b.type = 'button';
				b.className = 'pilares__hit';
				b.setAttribute('aria-label', 'Ver ' + it.querySelector('.pilares__name').textContent.trim());
				b.addEventListener('click', function () {
					if (!st) { show(k); return; }
					var y = st.start + (k + 0.5) / items.length * (st.end - st.start);
					var l = window.__fit101Lenis;
					if (l) { l.scrollTo(y, { duration: 1.1 }); } else { window.scrollTo({ top: y, behavior: 'smooth' }); }
				});
				it.appendChild(b);
			});
			var headerH = function () { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 88; };
			// La primera foto aparece al asomar la sección; después manda el scroll.
			ScrollTrigger.create({ trigger: box, start: 'top 85%', once: true, onEnter: function () { if (cur < 0) { show(0); } } });
			st = ScrollTrigger.create({
				trigger: box,
				pin: true,
				start: function () { return 'center ' + Math.round((window.innerHeight + headerH()) / 2) + 'px'; },
				end: function () { return '+=' + Math.round(window.innerHeight * 0.42 * items.length); },
				invalidateOnRefresh: true,
				onUpdate: function (self) { show(Math.min(items.length - 1, Math.floor(self.progress * items.length))); }
			});
			undo.push(function () {
				items.forEach(function (it, k) {
					var b = it.querySelector('.pilares__hit');
					if (b) { b.remove(); }
					it.appendChild(figs[k]);
					it.classList.toggle('is-on', k === 0);
				});
				gsap.set(figs, { clearProps: 'clipPath,zIndex' });
				gsap.set($('img', box), { clearProps: 'transform,scale' });
				stage.remove();
				box.classList.remove('is-pilares');
			});
		});
		return function () { undo.forEach(function (f) { f(); }); };
	});
	// En el celular (o pantallas bajas) cada pilar trae su foto, que se descubre al llegar.
	gsap.matchMedia().add('(max-width: 1080px), (max-height: 699px)', function () {
		var figs = $('[data-pilares] .pilares__photo');
		if (!figs.length) { return; }
		gsap.set(figs, { clipPath: HIDDEN });
		onView(figs, function (batch) { batch.forEach(function (w, i) { clipIn(w, i * 0.1); }); });
		return function () { gsap.set(figs, { clearProps: 'clipPath' }); };
	});

	/* ---------- El método del inicio: al llegar la siguiente tarjeta, la de atrás se achica y oscurece ---------- */
	var stack = $('.stack__card');
	stack.forEach(function (card, i) {
		var next = stack[i + 1];
		if (!next) { return; }
		var top = parseFloat(getComputedStyle(next).top) || 0;
		gsap.fromTo(card, { scale: 1, filter: 'brightness(1)' }, { // «brightness(1)» explícito: desde «none» GSAP parte de 0
			scale: 0.94,
			filter: 'brightness(0.55)',
			ease: 'none',
			scrollTrigger: { trigger: next, start: 'top bottom', end: function () { return 'top ' + (parseFloat(getComputedStyle(next).top) || top) + 'px'; }, scrub: true, invalidateOnRefresh: true }
		});
	});

	/* ---------- Titulares línea por línea al bajar ---------- */
	var heads = $('.site-main h2.h-display, .faq-page__title').filter(function (h) { return !inIntro(h); });
	if (heads.length) { gsap.set(heads, { autoAlpha: 0 }); }
	whenFonts.then(function () {
		heads.forEach(function (h) {
			gsap.set(h, { autoAlpha: 1 });
			SplitText.create(h, {
				type: 'lines',
				mask: 'lines',
				linesClass: 'split-line',
				autoSplit: true,
				onSplit: function (self) {
					if (h.__shown) { return; } // al cambiar el ancho de la ventana no se repite
					return gsap.from(self.lines, {
						yPercent: 118,
						duration: 1.2,
						ease: EASE,
						stagger: 0.1,
						scrollTrigger: { trigger: h, start: START, end: 'max', once: true },
						onStart: function () { h.__shown = true; }
					});
				}
			});
		});
	});

	/* ---------- Textos que suben ---------- */
	rise([
		'.site-main .mono-label', '.section-head__aside', '.section-foot', '.coach__role', '.diff__lead',
		'.pass__steps', '.pass__stub > .btn', '.pass__ask', '.plans-home__copy > .tabs', '.plans-home__lead', '.plans-home__copy > .link-arrow',
		'.prices__tabs', '.prices__foot', '.ask__q', '.faq-home__links', '.contact-form', '.legal__billing', '.legal__more', '.faq-page__index', '.foot__lead', '.foot__bar', '.site-footer__bottom'
	].join(','), { y: 30 });
	rise('.hint-box', { each: function (el, d) { drawSvg(el.querySelector('.hint-box__icon'), d + 0.2); } });
	rise('.contact-rows li', { each: function (el, d) { drawSvg(el.querySelector('.contact-rows__icon'), d + 0.15); } });

	/* ---------- Listas y tarjetas en cascada ---------- */
	rise([
		'.pilares__item', '.space__card', '.pass__prices > div', '.pillar', '.shift', '.month__part', '.matrix tbody tr', '.rules__list li', '.diff__list li',
		'.faq__item', '.legal__block', '.foot__links li', '.foot__block'
	].join(','), { y: 44, stagger: 0.09 });

	// Modalidades: la tarjeta sube y la foto se descubre.
	var goals = $('.mode-card');
	if (goals.length) {
		gsap.set(goals, { autoAlpha: 0, y: 48 });
		goals.forEach(function (c) { gsap.set(c.querySelector('.mode-card__media'), { clipPath: HIDDEN }); });
		onView(goals, function (batch) {
			gsap.to(batch, { autoAlpha: 1, y: 0, duration: 1.1, ease: EASE, stagger: 0.12, clearProps: 'transform' });
			batch.forEach(function (c, i) { clipIn(c.querySelector('.mode-card__media'), i * 0.12); });
		});
		// La «o» entre las dos aparece después, como un sello.
		$('.mode-or > span').forEach(function (o) {
			gsap.set(o, { autoAlpha: 0, scale: 0.4 });
			onView([o], function () { gsap.to(o, { autoAlpha: 1, scale: 1, duration: 0.8, delay: 0.35, ease: 'back.out(2)', clearProps: 'transform' }); });
		});
	}

	// El método del inicio: al entrar cada tarjeta, su foto se descubre y luego entran la palabra y su frase.
	var stackCards = $('.stack__card');
	if (stackCards.length) {
		gsap.set($('.stack__photo'), { clipPath: HIDDEN });
		gsap.set($('.stack__title, .stack__text'), { autoAlpha: 0, y: 24 });
		onView(stackCards, function (batch) {
			batch.forEach(function (c, i) {
				clipIn(c.querySelector('.stack__photo'), i * 0.1);
				gsap.to(c.querySelectorAll('.stack__title, .stack__text'), { autoAlpha: 1, y: 0, duration: 1, delay: 0.35 + i * 0.1, stagger: 0.12, ease: EASE, clearProps: 'transform' });
			});
		});
	}

	/* ---------- Acerca de: lo que suele haber en otro gimnasio se tacha al llegar a su fila ---------- */
	var nots = $('.diff__not s');
	if (nots.length) {
		gsap.set(nots, { '--strike': '0%' });
		onView(nots, function (batch) {
			batch.forEach(function (el, i) { gsap.to(el, { '--strike': '100%', duration: 0.7, ease: 'power2.inOut', delay: 0.45 + i * 0.12 }); });
		});
	}

	/* ---------- Fotos que se descubren ---------- */
	var photos = $('.space__photo, .space__video, .diff__photo, .coach__photo, .map');
	if (photos.length) {
		gsap.set(photos, { clipPath: HIDDEN });
		onView(photos, function (batch) { batch.forEach(function (w, i) { clipIn(w, i * 0.1); }); });
	}

	/* ---------- «Cómo funciona»: las barras crecen desde la línea (hacia arriba; en el celular, hacia la derecha) ---------- */
	var steps = $('.steps__list .step');
	if (steps.length) {
		var sideways = window.matchMedia('(max-width: 1080px)').matches;
		var draws = steps.map(function (st) { return drawSvg(st.querySelector('.step__icon svg'), 0, true); });
		gsap.set(steps, { clipPath: sideways ? 'inset(0% 100% 0% 0%)' : 'inset(100% 0% 0% 0%)' });
		gsap.set($('.steps__list .step > :not(.step__icon)'), { autoAlpha: 0, y: 14 });
		onView(steps, function (batch) {
			batch.forEach(function (st, i) {
				var at = i * 0.18;
				gsap.to(st, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'power3.inOut', delay: at, clearProps: 'clipPath' });
				gsap.to(st.querySelectorAll(':scope > :not(.step__icon)'), { autoAlpha: 1, y: 0, duration: 0.8, ease: EASE, delay: at + 0.5, stagger: 0.08, clearProps: 'transform' });
				gsap.delayedCall(at + 0.45, function () { draws[steps.indexOf(st)].play(); });
			});
		});
	}

	/* ---------- Horarios: las clases de cada turno se encienden una tras otra ---------- */
	$('.shift__slots').forEach(function (list) {
		var items = $(':scope > li', list);
		gsap.set(items, { autoAlpha: 0, scaleX: 0.4, transformOrigin: 'left center' });
		onView([list], function () {
			gsap.to(items, { autoAlpha: 1, scaleX: 1, duration: 0.6, ease: EASE, stagger: 0.09, delay: 0.35, clearProps: 'transform' });
		});
	});

	/* ---------- Precios y cifras que suben ---------- */
	onView($('.plans-home__price, .matrix__price, .pass__prices strong, .mode-card__price'), function (batch) {
		batch.forEach(function (el, i) { countUp(el, 0.15 + i * 0.06); });
	});

	/* ---------- Pestañas: el plan elegido entra en cascada y su precio cuenta ---------- */
	document.addEventListener('fit101:tab', function (e) {
		var panel = e.detail && e.detail.panel;
		if (!panel) { return; }
		gsap.fromTo($('.pick__opt, .pick-box, .plans-home__inc, .check-list li, :scope > .btn', panel), { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 0.85, ease: EASE, stagger: 0.045, overwrite: true, clearProps: 'transform' });
		$('.plans-home__price', panel).forEach(function (el, i) { countUp(el, 0.05 + i * 0.04); });
		ScrollTrigger.refresh(); // el panel nuevo tiene otro alto
	});

	// Planes: el mes se llena día por día al llegar (los 30 días, de izquierda a derecha).
	onView($('.month'), function (batch) {
		batch.forEach(function (m) {
			gsap.fromTo($('.month__days > span', m), { autoAlpha: 0.1, scale: 0.55 }, { autoAlpha: 1, scale: 1, duration: 0.4, ease: 'back.out(2)', stagger: 0.035, delay: 0.25, clearProps: 'transform,opacity,visibility' });
		});
	});

	// Planes del inicio: las clases del mes se encienden una tras otra (al llegar a la sección y al cambiar de plan).
	var lightWeeks = function (scope, delay) {
		var on = $('.weeks .is-on', scope);
		if (!on.length) { return; }
		gsap.fromTo(on, { autoAlpha: 0, scale: 0.4 }, { autoAlpha: 1, scale: 1, duration: 0.4, ease: 'back.out(2.2)', stagger: 0.03, delay: delay || 0, overwrite: true, clearProps: 'transform,opacity,visibility' });
	};
	onView($('.pick-box'), function (batch) {
		batch.forEach(function (box) { if (box.offsetParent) { lightWeeks(box.querySelector('.pick-result:not([hidden])'), 0.5); } });
	});
	document.addEventListener('fit101:tab', function (e) {
		var panel = e.detail && e.detail.panel;
		if (panel) { lightWeeks(panel.querySelector('.pick-result:not([hidden])'), 0.3); }
	});

	// Planes del inicio: al elegir otra cantidad de clases, la caja se asienta y el precio corre del anterior al nuevo.
	document.addEventListener('fit101:plan', function (e) {
		var to = e.detail && e.detail.to, from = e.detail && e.detail.from;
		if (!to) { return; }
		gsap.fromTo(to, { autoAlpha: 0.35, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: EASE, overwrite: true, clearProps: 'transform,opacity,visibility' });
		lightWeeks(to, 0.1);
		var el = to.querySelector('.plans-home__price'), prev = from && from.querySelector('.plans-home__price');
		if (!el || !prev || el.__count) { return; }
		var a = parseFloat(prev.getAttribute('data-precio')), b = parseFloat(el.getAttribute('data-precio'));
		if (isNaN(a) || isNaN(b)) { return; }
		var o = { v: a };
		if (el.__tw) { el.__tw.kill(); }
		el.__tw = gsap.to(o, { v: b, duration: 0.6, ease: 'power2.out', onUpdate: function () { el.textContent = '$' + Math.round(o.v); }, onComplete: function () { el.textContent = '$' + el.getAttribute('data-precio'); } });
	});

	/* ---------- Cinta: avanza sola a paso de lectura, acompaña el scroll (sentido incluido) y se frena con el mouse ---------- */
	$('[data-ticker]').forEach(function (box) {
		var track = box.querySelector('.ticker__track');
		if (!track) { return; }
		var speed = small ? 46 : 70; // píxeles por segundo: se alcanza a leer cada dato
		var loop = gsap.to(track, { xPercent: -50, duration: Math.max(12, track.scrollWidth / 2 / speed), ease: 'none', repeat: -1, paused: true });
		loop.totalTime(loop.duration() * 500); // margen para poder ir hacia atrás
		var dir = 1;
		var idle = null;
		var hover = false;
		var settle = function () {
			gsap.to(loop, { timeScale: hover ? 0 : dir, duration: 1.1, ease: 'power2.out' });
		};
		box.addEventListener('mouseenter', function () { hover = true; gsap.killTweensOf(loop); gsap.to(loop, { timeScale: 0, duration: 0.7, ease: 'power2.out' }); });
		box.addEventListener('mouseleave', function () { hover = false; settle(); });
		ScrollTrigger.create({
			trigger: box,
			start: 'top bottom',
			end: 'bottom top',
			onToggle: function (self) { if (self.isActive) { loop.resume(); } else { loop.pause(); } },
			onUpdate: function (self) {
				var v = self.getVelocity();
				dir = self.direction || dir;
				gsap.killTweensOf(loop);
				if (hover) { return; }
				loop.timeScale(dir * (1 + Math.min(Math.abs(v) / 400, 2)));
				if (idle) { idle.kill(); }
				idle = gsap.delayedCall(0.1, settle); // al dejar de bajar vuelve a su velocidad
			}
		});
	});

	/* ---------- Botones magnéticos ---------- */
	if (finePointer) {
		$('.btn--hero, .site-header__actions .btn, .section-foot .btn').forEach(function (btn) {
			btn.classList.add('is-magnetic');
			var xTo = gsap.quickTo(btn, 'x', { duration: 0.6, ease: 'power3.out' });
			var yTo = gsap.quickTo(btn, 'y', { duration: 0.6, ease: 'power3.out' });
			btn.addEventListener('pointermove', function (e) {
				var r = btn.getBoundingClientRect();
				xTo((e.clientX - (r.left + r.width / 2)) * 0.18);
				yTo((e.clientY - (r.top + r.height / 2)) * 0.32);
			});
			btn.addEventListener('pointerleave', function () {
				gsap.to(btn, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.45)', overwrite: true });
			});
		});
	}

	/* ---------- Acordeones ---------- */
	$('.faq__item').forEach(function (d) {
		var sum = d.querySelector('summary');
		var ans = d.querySelector('.faq__a');
		if (!sum || !ans) { return; }
		sum.addEventListener('click', function (e) {
			e.preventDefault();
			if (d.dataset.busy) { return; }
			d.dataset.busy = '1';
			var done = function () {
				delete d.dataset.busy;
				gsap.set(ans, { clearProps: 'height,paddingBottom,opacity,overflow' });
				ScrollTrigger.refresh();
			};
			gsap.set(ans, { overflow: 'hidden' });
			if (!d.open) {
				d.open = true;
				gsap.from(ans, { height: 0, paddingBottom: 0, opacity: 0, duration: 0.6, ease: 'power3.out', onComplete: done });
			} else {
				gsap.to(ans, { height: 0, paddingBottom: 0, opacity: 0, duration: 0.45, ease: 'power3.inOut', onComplete: function () { d.open = false; done(); } });
			}
		});
	});

	/* ---------- Menú móvil en cascada ---------- */
	document.addEventListener('fit101:menu-open', function () {
		gsap.fromTo('.mobile-menu__nav li, .mobile-menu__cta > *, .mobile-menu__foot', { autoAlpha: 0, y: 22 }, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.04, ease: EASE });
	});

	ScrollTrigger.sort();
	window.addEventListener('load', function () { ScrollTrigger.refresh(); });
	ready();
})();
