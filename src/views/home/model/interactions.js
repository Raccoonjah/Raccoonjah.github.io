// dist/_astro/Home.astro_astro_type_script_index_0_lang.Dyd_Y0Ez.js
var e = (e) => document.querySelector(e);
var t = (e) => Array.from(document.querySelectorAll(e));
var n = (t) => e(t).scrollIntoView({ block: `start` });
var r = e(`#navband`);
var i = e(`.mobile-toggle`);
function a(e) {
	r.classList.toggle(`open`, e), i.setAttribute(`aria-expanded`, String(e)), i.setAttribute(`aria-label`, e ? `Закрыть меню` : `Открыть меню`);
}
i.onclick = () => a(!r.classList.contains(`open`)), r.querySelectorAll(`a`).forEach((e) => e.onclick = () => a(!1)), document.addEventListener(`keydown`, (e) => {
	e.key === `Escape` && r.classList.contains(`open`) && !d.open && (a(!1), i.focus());
});
var o = t(`.search input`);
var s = e(`#results`);
var c = s.textContent;
var l = (e) => e.toLowerCase().replaceAll(`ё`, `е`).trim();
function u(e) {
	let n = l(e).split(/\s+/).filter(Boolean), r = 0;
	for (let e of t(`.card`)) {
		let t = 0;
		for (let r of e.querySelectorAll(`li`)) {
			let i = l(`${e.dataset.category} ${r.textContent}`);
			r.hidden = !n.every((e) => i.includes(e)), r.hidden || t++;
		}
		e.hidden = !t, r += t;
	}
	o.forEach((t) => {
		t.value !== e && (t.value = e);
	}), s.textContent = n.length ? r ? `Найдено подразделов: ${r}` : `Подразделы не найдены. Попробуйте «труб» или добавьте нужную позицию в форму расчёта.` : c;
}
t(`.search`).forEach((e) => {
	e.onsubmit = (t) => {
		t.preventDefault(), u(e.querySelector(`input`).value), n(`#catalog`);
	};
}), o.forEach((e) => e.oninput = () => u(e.value)), e(`#reset`).onclick = () => u(``);
var d = e(`#panel`);
var f = e(`#city-form`);
var p = e(`#city`);
var m = e(`#pick-actions`);
var h = e(`#add`);
var g = e(`#spec`);
var _ = e(`#contact`);
var v = e(`#file`);
var y = e(`#form-status`);
var b = /* @__PURE__ */ new Set();
var x = ``;
var S = ``;
function C(t, n, r) {
	e(`#dialog-title`).textContent = t, e(`#dialog-text`).textContent = n, f.hidden = r !== `city`, m.hidden = r !== `pick`, d.showModal(), r === `city` && p.focus();
}
e(`.close`).onclick = () => d.close(), d.onclick = (e) => {
	if (e.target === d) {
		let t = d.getBoundingClientRect();
		(e.clientX < t.left || e.clientX > t.right || e.clientY < t.top || e.clientY > t.bottom) && d.close();
	}
}, t(`[data-city]`).forEach((e) => e.onclick = () => {
	p.value = S, C(`Город поставки`, `Менеджер уточнит возможность и стоимость доставки. Город не обязателен для заявки.`, `city`);
}), f.onsubmit = (n) => {
	n.preventDefault(), S = p.value.trim(), t(`[data-city-label]`).forEach((e) => e.textContent = S || `Выбрать город`);
	let r = e(`.region`);
	r.hidden = !S, r.textContent = `Город поставки: ${S}`, d.close(), a(!1), w();
}, t(`[data-notice]`).forEach((e) => e.onclick = () => {
	let t = e.dataset.notice;
	C(t, {
		Реквизиты: `Реквизиты компании появятся после подтверждения перед публикацией.`,
		"Обработка данных": `Это тестовый сайт. Данные заявки и содержимое выбранного файла не отправляются и не сохраняются на сервере.`
	}[t] || `Ссылка на ${t} пока не подключена. Вы можете проверить форму расчёта на этой странице.`, `note`);
});
function w() {
	y.textContent = `Тестовая форма. Данные и файл не отправляются.`, y.classList.remove(`done`), g.setCustomValidity(``);
}
function T() {
	let t = e(`.selected`), n = e(`.selected ul`);
	n.replaceChildren(), t.hidden = !b.size;
	for (let e of b) {
		let t = document.createElement(`li`), r = document.createElement(`span`), i = document.createElement(`button`);
		r.textContent = e, i.type = `button`, i.textContent = `Убрать`, i.setAttribute(`aria-label`, `Убрать: ${e}`), i.onclick = () => {
			b.delete(e), T(), g.focus();
		}, t.append(r, i), n.append(t);
	}
	let r = e(`.basket-count`);
	r.hidden = !b.size, r.textContent = String(b.size), w();
}
t(`[data-pick]`).forEach((e) => e.onclick = () => {
	x = e.dataset.pick, h.disabled = b.has(x), h.textContent = h.disabled ? `Уже в заявке` : `Добавить в заявку`, C(x, `Добавьте позицию в список на расчёт. Размеры и количество можно уточнить в форме заявки.`, `pick`);
}), h.onclick = () => {
	b.add(x), T(), d.close();
}, m.querySelector(`a`).onclick = () => d.close();
var E = e(`#filename`);
var D = e(`#clearfile`);
function O() {
	let e = v.files?.[0], t = ``;
	e && !/\.(xlsx|docx|pdf)$/i.test(e.name) ? t = `Выберите файл XLSX, DOCX или PDF.` : e && e.size > 0xa00000 && (t = `Файл больше 10 МБ. Выберите файл меньшего размера.`), v.setCustomValidity(t), E.textContent = t || e?.name || `XLSX, DOCX, PDF · до 10 МБ`, D.hidden = !e, w(), t && v.reportValidity();
}
v.onchange = O, D.onclick = () => {
	v.value = ``, O(), v.focus();
};
var k = e(`#request`);
k.oninput = () => {
	w(), _.setCustomValidity(``);
}, k.onsubmit = (e) => {
	if (e.preventDefault(), !g.value.trim() && !v.files?.length && !b.size) {
		g.setCustomValidity(`Опишите прокат, добавьте позицию из каталога или выберите файл.`), g.reportValidity();
		return;
	}
	let t = _.value.trim();
	!(/^[+\d()\s.-]+$/.test(t) && /^\d{7,15}$/.test(t.replace(/\D/g, ``))) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t) ? (_.setCustomValidity(`Введите телефон с кодом города или электронную почту.`), _.reportValidity()) : (y.textContent = `Тест пройден: заявка заполнена. Данные и файл не отправлены.`, y.classList.add(`done`));
}, e(`#send`).disabled = !1;
