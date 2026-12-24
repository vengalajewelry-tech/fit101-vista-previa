/* FIT101 · menú móvil, barra fija, pestañas, video y formulario de WhatsApp (sin dependencias) */
(function () {
	'use strict';

	var emit = function (name) { document.dispatchEvent(new CustomEvent(name)); };
	var html = document.documentElement;

	/* Menú móvil: foco atrapado, Escape y retorno al botón de origen */
	var menu = document.querySelector('[data-menu]');
	var openBtn = document.querySelector('[data-menu-open]');
	if (menu && openBtn) {
		var closeBtn = menu.querySelector('[data-menu-close]');
		var focusables = function () { return Array.prototype.slice.call(menu.querySelectorAll('a[href], button:not([disabled])')); };
		var onKey = function (e) {
			if (e.key === 'Escape') { closeMenu(); return; }
			if (e.key !== 'Tab') { return; }
			var f = focusables();
			var first = f[0], last = f[f.length - 1];
			if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
			else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
		};
		var openMenu = function () {
			menu.hidden = false;
			openBtn.setAttribute('aria-expanded', 'true');
			html.classList.add('is-menu-open');
			document.addEventListener('keydown', onKey);
			emit('fit101:lock');
			emit('fit101:menu-open');
			closeBtn.focus();
		};
		var closeMenu = function () {
			menu.hidden = true;
			openBtn.setAttribute('aria-expanded', 'false');
			html.classList.remove('is-menu-open');
			document.removeEventListener('keydown', onKey);
			emit('fit101:unlock');
			openBtn.focus({ preventScroll: true });
		};
		openBtn.addEventListener('click', openMenu);
		closeBtn.addEventListener('click', closeMenu);
		menu.addEventListener('click', function (e) {
			var link = e.target.closest('a[href*="#"]');
			if (link && link.pathname === location.pathname) { closeMenu(); }
		});
		window.addEventListener('resize', function () { if (!menu.hidden && window.innerWidth > 1180) { closeMenu(); } });
	}

	/* Barra fija del celular: aparece después de la portada */
	var sticky = document.querySelector('[data-sticky-cta]');
	if (sticky) {
		var toggleSticky = function () { sticky.classList.toggle('is-visible', window.scrollY > 520); };
		window.addEventListener('scroll', toggleSticky, { passive: true });
		toggleSticky();
	}

	/* Desplazamiento suave a un elemento (con Lenis si está activo; si no, el del navegador).
	   Los dos respetan el scroll-padding-top del CSS (el alto del encabezado). Se espera un momento
	   para que el cambio de alto de la página (al cambiar de pestaña) no corte la animación. */
	var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	var scrollToEl = function (el, instant) {
		setTimeout(function () {
			var lenis = window.__fit101Lenis;
			if (lenis) {
				lenis.resize();
				lenis.scrollTo(el, { immediate: !!instant || reduce, force: true });
			} else {
				el.scrollIntoView({ behavior: instant || reduce ? 'auto' : 'smooth', block: 'start' });
			}
		}, 60);
	};

	/* Pestañas (Semipersonalizado / Personalizado): clic, flechas del teclado y enlaces con ancla
	   (/planes/#personalizado abre esa pestaña). Sin JS se ven los dos paneles. La marca blanca se
	   desliza a la pestaña elegida y, si la elige la persona, motion.js anima el panel nuevo. */
	Array.prototype.forEach.call(document.querySelectorAll('[data-tabs]'), function (box) {
		var tabs = Array.prototype.slice.call(box.querySelectorAll('[role="tab"]'));
		var list = box.querySelector('[role="tablist"]');
		var panelOf = function (t) { return document.getElementById(t.getAttribute('aria-controls')); };
		if (list) {
			var ink = document.createElement('span');
			ink.className = 'tabs__ink';
			ink.setAttribute('aria-hidden', 'true');
			list.appendChild(ink);
			list.classList.add('has-ink');
		}
		var select = function (tab, focus, user) {
			var changed = tab.getAttribute('aria-selected') !== 'true';
			tabs.forEach(function (t) {
				var on = t === tab;
				t.setAttribute('aria-selected', on ? 'true' : 'false');
				t.tabIndex = on ? 0 : -1;
				panelOf(t).hidden = !on;
			});
			if (list) { list.style.setProperty('--tab-i', tabs.indexOf(tab)); }
			if (focus) { tab.focus(); }
			if (user && changed) { document.dispatchEvent(new CustomEvent('fit101:tab', { detail: { panel: panelOf(tab) } })); }
		};
		var byHash = function (hash) {
			var id = (hash || '').replace(/^#/, '');
			for (var i = 0; i < tabs.length; i++) { if (id && tabs[i].getAttribute('aria-controls') === id) { return tabs[i]; } }
			return null;
		};
		box.classList.add('is-tabbed');
		var fromHash = byHash(location.hash);
		select(fromHash || tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0] || tabs[0]);
		if (fromHash && list) {
			// El navegador ya bajó al ancla con los dos paneles visibles; se vuelve a ubicar al cambiar el alto.
			var fix = function () { scrollToEl(list, true); };
			requestAnimationFrame(fix);
			window.addEventListener('load', fix, { once: true });
		}
		tabs.forEach(function (t, n) {
			t.addEventListener('click', function () { select(t, false, true); });
			t.addEventListener('keydown', function (e) {
				if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
					e.preventDefault();
					select(tabs[(n + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length], true, true);
				}
			});
		});
		// Enlaces a un panel desde la misma página (p. ej. «Te recomendamos personalizado»).
		document.addEventListener('click', function (e) {
			var a = e.target.closest && e.target.closest('a[href*="#"]');
			if (!a || a.pathname !== location.pathname) { return; }
			var tab = byHash(a.hash);
			if (!tab) { return; }
			e.preventDefault();
			e.stopPropagation();
			select(tab, false, true);
			if (history.replaceState) { history.replaceState(null, '', a.hash); }
			scrollToEl(list || box);
		}, true);
	});

	/* Preguntas del inicio: una abierta a la vez. En computadora el globo de la respuesta se pone al lado
	   de la pregunta elegida y su piquito la apunta; en el celular sale debajo de la pregunta. */
	Array.prototype.forEach.call(document.querySelectorAll('[data-ask]'), function (ask) {
		var btns = Array.prototype.slice.call(ask.querySelectorAll('.ask__q button'));
		if (!btns.length) { return; }
		var panel = function (b) { return document.getElementById(b.getAttribute('aria-controls')); };
		var place = function () {
			var b = ask.querySelector('.ask__q [aria-expanded="true"]');
			var a = b && panel(b);
			if (!a || getComputedStyle(ask).display !== 'grid') { ask.style.removeProperty('--shift'); ask.style.removeProperty('--caret-y'); return; }
			// offsetTop (no getBoundingClientRect): no cambia mientras las preguntas entran animadas.
			var q = b.parentNode, first = btns[0].parentNode, last = btns[btns.length - 1].parentNode;
			var h = a.offsetHeight, room = last.offsetTop + last.offsetHeight - first.offsetTop;
			var mid = q.offsetTop + q.offsetHeight / 2 - first.offsetTop;
			var shift = Math.max(0, Math.min(mid - h / 2, room - h));
			var y = Math.max(28, Math.min(mid - shift, h - 28));
			ask.style.setProperty('--shift', Math.round(shift) + 'px');
			ask.style.setProperty('--caret-y', Math.round(y) + 'px');
		};
		var open = function (btn) {
			btns.forEach(function (b) {
				var on = b === btn, a = panel(b);
				b.setAttribute('aria-expanded', on ? 'true' : 'false');
				a.hidden = !on;
				a.classList.toggle('is-in', on);
			});
			place();
		};
		btns.forEach(function (b) {
			b.addEventListener('click', function () {
				if (b.getAttribute('aria-expanded') === 'true') { return; }
				// En el celular se cierra la de arriba: la pregunta tocada no debe saltar en la pantalla.
				var antes = b.getBoundingClientRect().top;
				open(b);
				var d = b.getBoundingClientRect().top - antes;
				// «instant»: la página usa scroll-behavior: smooth y aquí no debe verse el ajuste. Lenis lo toma del evento de scroll.
				if (Math.abs(d) > 1) { window.scrollBy({ top: d, left: 0, behavior: 'instant' }); }
			});
		});
		ask.classList.add('is-ready');
		open(btns.filter(function (b) { return b.getAttribute('aria-expanded') === 'true'; })[0] || btns[0]);
		ask.querySelector('.ask__a:not([hidden])').classList.remove('is-in');
		window.addEventListener('resize', place);
		window.addEventListener('load', place);
	});

	/* Planes del inicio: eliges cuántas clases y la caja muestra ese plan (ya viene armado del servidor).
	   El piquito de la caja apunta al número elegido. motion.js anima el precio con «fit101:plan». */
	Array.prototype.forEach.call(document.querySelectorAll('[data-pick]'), function (pick) {
		var box = pick.parentNode.querySelector('[data-pick-box]');
		if (!box) { return; }
		var results = Array.prototype.slice.call(box.querySelectorAll('[data-pick-result]'));
		var caret = function () {
			var on = pick.querySelector('input:checked');
			if (!on || !box.offsetParent) { return; }
			var chip = on.nextElementSibling.getBoundingClientRect();
			var b = box.getBoundingClientRect();
			box.style.setProperty('--caret', Math.round(chip.left + chip.width / 2 - b.left) + 'px');
			box.classList.add('has-caret');
		};
		pick.addEventListener('change', function (e) {
			var k = e.target.value, from = null, to = null;
			results.forEach(function (r) {
				if (!r.hidden) { from = r; }
				r.hidden = r.getAttribute('data-pick-result') !== k;
				if (!r.hidden) { to = r; }
			});
			caret();
			if (from !== to) { document.dispatchEvent(new CustomEvent('fit101:plan', { detail: { from: from, to: to } })); }
		});
		caret();
		window.addEventListener('resize', caret);
		window.addEventListener('load', caret);
		document.addEventListener('fit101:tab', function () { requestAnimationFrame(caret); });
		Array.prototype.forEach.call(document.querySelectorAll('[role="tab"]'), function (t) { t.addEventListener('click', function () { requestAnimationFrame(caret); }); });
	});

	/* Formulario de Contacto: arma el mensaje y abre WhatsApp. No guarda nada en el sitio.
	   Mientras escribes, «Así nos llega» muestra el mensaje tal cual va a salir. */
	Array.prototype.forEach.call(document.querySelectorAll('[data-wa-form]'), function (form) {
		var val = function (name) {
			var el = form.querySelector('[name="' + name + '"]:checked') || form.querySelector('[name="' + name + '"]:not([type="radio"])');
			return el ? el.value.trim() : '';
		};
		var lines = function () {
			var out = ['Hola, soy ' + val('nombre') + '.'];
			if (val('interes')) { out.push('Me interesa: ' + val('interes') + '.'); }
			if (val('text')) { out.push(val('text')); }
			return out;
		};
		var box = form.querySelector('[data-wa-preview]');
		var bubble = form.querySelector('[data-wa-bubble]');
		var paint = function () {
			if (!bubble) { return; }
			var l = lines();
			bubble.textContent = '';
			if (!val('nombre')) {
				// Sin nombre todavía: el hueco se ve en gris para que se entienda qué falta.
				bubble.appendChild(document.createTextNode('Hola, soy '));
				var gap = document.createElement('em');
				gap.textContent = 'tu nombre';
				bubble.appendChild(gap);
				bubble.appendChild(document.createTextNode('.' + (l.length > 1 ? '\n' + l.slice(1).join('\n') : '')));
			} else {
				bubble.textContent = l.join('\n');
			}
		};
		if (box) {
			box.hidden = false;
			paint();
			form.addEventListener('input', paint);
			form.addEventListener('change', paint);
		}
		form.addEventListener('submit', function (e) {
			e.preventDefault();
			if (form.reportValidity && !form.reportValidity()) { return; }
			window.open(form.action + '?text=' + encodeURIComponent(lines().join('\n')), '_blank', 'noopener');
		});
	});

	/* Video en silencio: se descarga al acercarse, se reproduce solo mientras se ve y se puede pausar.
	   Con «movimiento reducido» o ahorro de datos queda la portada y arranca solo con el botón. */
	Array.prototype.forEach.call(document.querySelectorAll('video[data-video]'), function (v) {
		var btn = v.parentNode.querySelector('[data-video-toggle]');
		var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches || !!(navigator.connection && navigator.connection.saveData);
		var stopped = calm;
		var paint = function () {
			btn.classList.toggle('is-paused', v.paused);
			btn.setAttribute('aria-label', v.paused ? 'Reproducir el video' : 'Pausar el video');
		};
		var play = function () {
			if (!v.src) { v.src = v.getAttribute('data-video'); }
			var pr = v.play();
			if (pr && pr.catch) { pr.catch(paint); }
		};
		btn.hidden = false;
		paint();
		v.addEventListener('play', paint);
		v.addEventListener('pause', paint);
		btn.addEventListener('click', function () {
			stopped = !v.paused;
			if (v.paused) { play(); } else { v.pause(); }
		});
		if ('IntersectionObserver' in window) {
			new IntersectionObserver(function (en) {
				if (en[0].isIntersecting) { if (!stopped) { play(); } } else if (!v.paused) { v.pause(); }
			}, { threshold: 0.25 }).observe(v);
		}
	});
	/* Preguntas: en la lista de la izquierda se marca el momento que estás leyendo (la franja a un tercio de la pantalla) */
	var qaNav = document.querySelector('[data-qa-nav]');
	if (qaNav && 'IntersectionObserver' in window) {
		var qaLinks = Array.prototype.slice.call(qaNav.querySelectorAll('ol a[href^="#"]'));
		var qaGroups = qaLinks.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); }).filter(Boolean);
		var qaSeen = {};
		var qaMark = function (id) {
			qaLinks.forEach(function (a) {
				var on = a.getAttribute('href') === '#' + id;
				a.classList.toggle('is-on', on);
				if (on) { a.setAttribute('aria-current', 'location'); } else { a.removeAttribute('aria-current'); }
			});
		};
		if (qaGroups.length) {
			qaMark(qaGroups[0].id);
			var qaIo = new IntersectionObserver(function (en) {
				en.forEach(function (e) { qaSeen[e.target.id] = e.isIntersecting; });
				var cur = qaGroups.filter(function (g) { return qaSeen[g.id]; })[0];
				if (cur) { qaMark(cur.id); }
			}, { rootMargin: '-30% 0px -60% 0px' });
			qaGroups.forEach(function (g) { qaIo.observe(g); });
		}
	}

	/* Precios del inicio: cada tarjeta muestra el plan más elegido y «Ver todos los planes» despliega el resto.
	   Sin JS se ven todos (el CSS solo pliega cuando está .has-more). Un enlace a #personalizado lo abre desplegado. */
	var shop = document.querySelector('[data-shop]');
	if (shop) {
		var setOpen = function (col, open) {
			var b = col.querySelector('[data-shop-more]');
			col.classList.toggle('is-open', open);
			if (b) { b.setAttribute('aria-expanded', open ? 'true' : 'false'); }
		};
		Array.prototype.forEach.call(shop.querySelectorAll('[data-shop-more]'), function (b) {
			var col = b.closest('.shop__col');
			b.hidden = false;
			b.addEventListener('click', function () { setOpen(col, !col.classList.contains('is-open')); });
		});
		var fromHash = function () {
			var col = location.hash && document.getElementById(location.hash.slice(1));
			if (col && col.classList.contains('shop__col')) { setOpen(col, true); }
		};
		shop.classList.add('has-more');
		fromHash();
		window.addEventListener('hashchange', fromHash);
	}

	/* «Comprar»: primero pregunta si ya tiene cuenta en la app. Sin <dialog>, el enlace lleva a crear la cuenta. */
	var buy = document.querySelector('[data-buy]');
	if (buy && typeof buy.showModal === 'function') {
		var login = buy.querySelector('[data-buy-login]');
		var loginUrl = login.href;
		var from = null;
		Array.prototype.forEach.call(document.querySelectorAll('[data-buy-open]'), function (a) {
			a.addEventListener('click', function (e) {
				if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) { return; }
				e.preventDefault();
				from = a;
				buy.querySelector('[data-buy-plan]').textContent = a.getAttribute('data-plan');
				buy.querySelector('[data-buy-precio]').textContent = a.getAttribute('data-precio');
				login.href = a.getAttribute('data-enlace') || loginUrl;
				buy.showModal();
			});
		});
		buy.querySelector('[data-buy-close]').addEventListener('click', function () { buy.close(); });
		buy.querySelector('[data-buy-pasos]').addEventListener('click', function () { from = null; buy.close(); }); // baja a «Cómo inscribirte»
		buy.addEventListener('click', function (e) { if (e.target === buy) { buy.close(); } });
		buy.addEventListener('close', function () { if (from) { from.focus({ preventScroll: true }); } });
	}
})();
