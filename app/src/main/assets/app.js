(() => {
  "use strict";

  const STORAGE_KEY = "smart-money-data-v2";
  const $ = (selector, root = document) => root.querySelector(selector);
  const money = (value) => new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 2
  }).format(Number(value) || 0);
  const today = () => {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  };
  const thisMonth = () => today().slice(0, 7);
  const dateLabel = (value) => {
    if (!value) return "Sin fecha";
    const date = new Date(`${value}T12:00:00`);
    return Number.isNaN(date.getTime()) ? "Sin fecha" : date.toLocaleDateString("es-MX");
  };
  const recommendedPaymentDate = (value) => {
    if (!value) return "Sin fecha";
    const date = new Date(`${value}T12:00:00`);
    date.setDate(date.getDate() - 3);
    return dateLabel(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`);
  };
  const id = () => (window.crypto && crypto.randomUUID)
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const freshState = () => ({
    movements: [],
    cards: [],
    purchases: [],
    cardPayments: [],
    debts: [],
    debtPayments: [],
    savings: null,
    savingsHistory: [],
    scores: []
  });
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  let state = freshState();
  let storageFailure = "";
  let statusTimer;
  let editingCardId = null;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      const collections = ["movements", "cards", "purchases", "cardPayments", "debts", "debtPayments", "savingsHistory", "scores"];
      if (!parsed || typeof parsed !== "object" || collections.some((key) => !Array.isArray(parsed[key]))) {
        throw new Error("El formato de los datos guardados no es válido.");
      }
      state = { ...freshState(), ...parsed };
    }
  } catch (error) {
    storageFailure = `No se pudieron leer los datos locales. No se modificarán: ${error.message}`;
  }

  function notify(message, error = false) {
    const element = $("#status-message");
    element.textContent = message;
    element.classList.toggle("error", error);
    element.classList.add("visible");
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => element.classList.remove("visible"), 3500);
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      notify(`No se guardaron los cambios: ${error.message}`, true);
      return false;
    }
  }

  function setOptions(element, records, placeholder, labelFor) {
    const current = element.value;
    element.innerHTML = `<option value="">${escapeHtml(placeholder)}</option>` + records.map((record) =>
      `<option value="${escapeHtml(record.id)}">${escapeHtml(labelFor(record))}</option>`
    ).join("");
    if (records.some((record) => record.id === current)) element.value = current;
  }

  function record(title, detail, value, valueClass = "") {
    return `<article class="record"><div class="record-main"><div class="record-title">${escapeHtml(title)}</div><div class="record-detail">${escapeHtml(detail)}</div></div><div class="record-value ${valueClass}">${escapeHtml(value)}</div></article>`;
  }

  function renderMovements() {
    const sorted = [...state.movements].sort((a, b) => b.date.localeCompare(a.date));
    $("#movement-list").innerHTML = sorted.length
      ? sorted.map((item) => record(item.category, dateLabel(item.date), money(item.amount), item.type === "income" ? "positive" : "negative")).join("")
      : "Todavía no hay movimientos.";
  }

  function renderCards() {
    $("#card-list").innerHTML = state.cards.length ? state.cards.map((card) => {
      const used = Math.max(0, Number(card.limit) - Number(card.available));
      const percent = Math.min(100, Math.max(0, (used / Number(card.limit)) * 100));
      return `<article class="card-record">
        <div class="record"><div class="record-main"><div class="record-title">${escapeHtml(card.name)} ···· ${escapeHtml(card.last4)}</div>
        <div class="record-detail">Disponible ${money(card.available)} de ${money(card.limit)}</div></div>
        <button class="small-button" type="button" data-edit-card="${escapeHtml(card.id)}">Actualizar</button></div>
        <div class="progress-track"><span style="width:${percent}%"></span></div>
        <div class="card-meta"><span>Utilizado ${money(used)} (${Math.round(percent)}%)</span><span>Corte ${dateLabel(card.closingDate)} · Pago ${dateLabel(card.dueDate)} · Recomendado ${recommendedPaymentDate(card.dueDate)}</span></div>
      </article>`;
    }).join("") : "Todavía no hay tarjetas.";
    const cardLabel = (card) => `${card.name} ···· ${card.last4}`;
    setOptions($("#purchase-card"), state.cards, state.cards.length ? "Selecciona una tarjeta" : "Primero agrega una tarjeta", cardLabel);
    setOptions($("#payment-card"), state.cards, state.cards.length ? "Selecciona una tarjeta" : "Primero agrega una tarjeta", cardLabel);
    renderInstallmentOptions();
  }

  function paidInstallments(purchaseId) {
    return state.cardPayments.filter((payment) => payment.type === "installment" && payment.purchaseId === purchaseId).length;
  }

  function renderInstallmentOptions() {
    const cardId = $("#payment-card").value;
    const eligible = state.purchases.filter((purchase) =>
      purchase.cardId === cardId && purchase.installments > 1 && paidInstallments(purchase.id) < purchase.installments
    );
    setOptions($("#payment-purchase"), eligible, eligible.length ? "Selecciona una compra" : "No hay mensualidades pendientes",
      (purchase) => `${purchase.description} · pago ${paidInstallments(purchase.id) + 1} de ${purchase.installments} · ${money(purchase.monthlyCost)}`);
  }

  function renderPurchases() {
    const sorted = [...state.purchases].sort((a, b) => b.date.localeCompare(a.date));
    $("#purchase-list").innerHTML = sorted.length ? sorted.map((purchase) => {
      const card = state.cards.find((item) => item.id === purchase.cardId);
      const paid = paidInstallments(purchase.id);
      return record(purchase.description, `${card ? `${card.name} ···· ${card.last4}` : "Tarjeta"} · ${dateLabel(purchase.date)} · ${paid}/${purchase.installments} mensualidades pagadas`,
        `${money(purchase.total)} total`);
    }).join("") : "Todavía no hay compras.";
    $("#dashboard-purchases").innerHTML = sorted.length
      ? sorted.slice(0, 5).map((purchase) => record(purchase.description, `${dateLabel(purchase.date)} · ${purchase.installments} mes(es)`, money(purchase.total))).join("")
      : "Todavía no registras compras.";
  }

  function renderCardPayments() {
    const sorted = [...state.cardPayments].sort((a, b) => b.date.localeCompare(a.date));
    $("#card-payment-list").innerHTML = sorted.length
      ? sorted.map((payment) => {
        const card = state.cards.find((item) => item.id === payment.cardId);
        const title = payment.type === "installment" ? `Mensualidad · ${payment.description}` : payment.description || "Abono general";
        return record(title, `${card ? `${card.name} ···· ${card.last4}` : "Tarjeta"} · ${dateLabel(payment.date)}`, money(payment.amount), "positive");
      }).join("")
      : "Todavía no hay pagos registrados.";
  }

  function renderDebts() {
    const active = state.debts.filter((debt) => Number(debt.remaining) > 0);
    $("#debt-list").innerHTML = active.length ? active.map((debt) => {
      const paid = Math.max(0, Number(debt.total) - Number(debt.remaining));
      const percent = Math.min(100, Math.max(0, (paid / Number(debt.total)) * 100));
      return `<article class="card-record"><div class="record">
        <div class="record-main"><div class="record-title">${escapeHtml(debt.name)}</div>
        <div class="record-detail">Saldo restante ${money(debt.remaining)} · estimado ${money(debt.total / debt.installments)}/mes</div></div>
        <div class="record-value">${Math.round(percent)}%</div></div>
        <div class="progress-track"><span style="width:${percent}%"></span></div>
        <div class="card-meta"><span>Saldo inicial ${money(debt.total)}</span><span>Vence ${dateLabel(debt.dueDate)}</span></div>
      </article>`;
    }).join("") : "No hay deudas activas.";
    setOptions($("#payment-debt"), active, active.length ? "Selecciona una deuda" : "No hay deudas activas",
      (debt) => `${debt.name} · saldo ${money(debt.remaining)}`);
    const payments = [...state.debtPayments].sort((a, b) => b.date.localeCompare(a.date));
    $("#debt-payment-list").innerHTML = payments.length
      ? payments.map((payment) => record(payment.description || payment.debtName, dateLabel(payment.date), money(payment.amount), "negative")).join("")
      : "Todavía no hay pagos.";
  }

  function renderSavings() {
    const activeContainer = $("#active-savings");
    const contributionForm = $("#savings-contribution-form");
    const createForm = $("#savings-form");
    if (state.savings) {
      const savings = state.savings;
      const percent = Math.min(100, Math.max(0, (savings.saved / savings.goal) * 100));
      activeContainer.classList.remove("empty");
      activeContainer.innerHTML = `<article class="subpanel">
        <div class="section-title"><h3>Reto activo · ${escapeHtml(savings.frequencyLabel)}</h3><span>${savings.months} meses</span></div>
        <div class="card-meta"><span>Ahorrado ${money(savings.saved)}</span><span>Meta ${money(savings.goal)}</span></div>
        <div class="progress-track" style="margin:10px 0"><span style="width:${percent}%"></span></div>
        <p class="muted">${Math.round(percent)}% completado · iniciado ${dateLabel(savings.startDate)}</p>
      </article>`;
      contributionForm.classList.remove("hidden");
      createForm.classList.add("hidden");
    } else {
      activeContainer.classList.add("empty");
      activeContainer.textContent = "Aún no tienes un reto activo.";
      contributionForm.classList.add("hidden");
      createForm.classList.remove("hidden");
    }
    const history = [...state.savingsHistory].sort((a, b) => b.endDate.localeCompare(a.endDate));
    $("#savings-history").innerHTML = history.length
      ? history.map((item) => record(`Meta completada · ${money(item.goal)}`, `${dateLabel(item.startDate)} – ${dateLabel(item.endDate)} · ${item.months} meses`, money(item.saved), "positive")).join("")
      : "Todavía no has terminado retos.";
    const activeSavings = state.savings;
    $("#dashboard-savings").innerHTML = activeSavings
      ? `${money(activeSavings.saved)} de ${money(activeSavings.goal)}<div class="progress-track" style="margin:8px 0"><span style="width:${Math.min(100, activeSavings.saved / activeSavings.goal * 100)}%"></span></div>`
      : "Sin reto activo.";
  }

  function renderScores() {
    const scores = [...state.scores].sort((a, b) => b.month.localeCompare(a.month));
    const latest = scores[0];
    $("#latest-score-label").textContent = latest ? dateLabel(`${latest.month}-01`) : "Sin registrar";
    $("#score-value").textContent = latest ? String(latest.score) : "Sin score";
    $("#score-progress").style.width = latest ? `${((latest.score - 400) / 400) * 100}%` : "0%";
    $("#score-list").innerHTML = scores.length
      ? scores.map((item) => record(dateLabel(`${item.month}-01`), "Registro manual", `${item.score} / 800`)).join("")
      : "Agrega tu primer registro mensual.";
  }

  function renderDashboard() {
    const month = thisMonth();
    const income = state.movements.filter((item) => item.type === "income" && item.date.startsWith(month))
      .reduce((sum, item) => sum + Number(item.amount), 0);
    const movementExpenses = state.movements.filter((item) => item.type === "expense" && item.date.startsWith(month))
      .reduce((sum, item) => sum + Number(item.amount), 0);
    const cardExpenses = state.cardPayments.filter((item) => item.date.startsWith(month))
      .reduce((sum, item) => sum + Number(item.amount), 0);
    const debtExpenses = state.debtPayments.filter((item) => item.date.startsWith(month))
      .reduce((sum, item) => sum + Number(item.amount), 0);
    const netIncome = state.movements.filter((item) => item.type === "income").reduce((sum, item) => sum + Number(item.amount), 0);
    const netExpenses = state.movements.filter((item) => item.type === "expense").reduce((sum, item) => sum + Number(item.amount), 0);
    const totalCardPayments = state.cardPayments.reduce((sum, item) => sum + Number(item.amount), 0);
    const totalDebtPayments = state.debtPayments.reduce((sum, item) => sum + Number(item.amount), 0);
    $("#net-balance").textContent = money(netIncome - netExpenses - totalCardPayments - totalDebtPayments);
    $("#monthly-income").textContent = money(income);
    $("#monthly-expenses").textContent = money(movementExpenses + cardExpenses + debtExpenses);
    $("#active-debts").textContent = money(state.debts.reduce((sum, item) => sum + Math.max(0, Number(item.remaining)), 0));
    $("#dashboard-cards").innerHTML = state.cards.length
      ? state.cards.map((card) => record(`${card.name} ···· ${card.last4}`, `Disponible de ${money(card.limit)}`, money(card.available))).join("")
      : "Todavía no registras tarjetas.";
    const due = [
      ...state.cards.filter((card) => card.dueDate).map((card) => ({ name: `${card.name} ···· ${card.last4}`, date: card.dueDate, amount: "" })),
      ...state.debts.filter((debt) => debt.remaining > 0 && debt.dueDate).map((debt) => ({ name: debt.name, date: debt.dueDate, amount: money(debt.remaining / debt.installments) }))
    ].filter((item) => item.date >= today()).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);
    $("#dashboard-due").innerHTML = due.length
      ? due.map((item) => record(item.name, `${dateLabel(item.date)}${item.amount ? ` · estimado ${item.amount}` : ""}`, "Vence")).join("")
      : "No hay vencimientos registrados.";
  }

  function render() {
    renderMovements();
    renderCards();
    renderPurchases();
    renderCardPayments();
    renderDebts();
    renderSavings();
    renderScores();
    renderDashboard();
  }

  function formData(form) {
    return Object.fromEntries(new FormData(form).entries());
  }

  function numeric(value) {
    const result = Number(value);
    return Number.isFinite(result) && result > 0 ? result : 0;
  }

  function setFormDates() {
    document.querySelectorAll('input[type="date"]').forEach((input) => { input.value = today(); });
    $('input[name="month"]').value = thisMonth();
  }

  function fillNumberOptions(element, max, label) {
    element.innerHTML = Array.from({ length: max }, (_, index) =>
      `<option value="${index + 1}">${index + 1} ${label(index + 1)}</option>`
    ).join("");
  }

  function refreshDerivedValues() {
    const monthlyCost = numeric($('form#purchase-form [name="monthlyCost"]').value);
    const months = Number($("#purchase-installments").value) || 1;
    $("#purchase-total").textContent = money(monthlyCost * months);
    const debtTotal = numeric($('form#debt-form [name="total"]').value);
    const debtMonths = Number($("#debt-installments").value) || 1;
    $("#debt-monthly").textContent = money(debtTotal / debtMonths);
  }

  function findCard(cardId) {
    return state.cards.find((card) => card.id === cardId);
  }

  $("#movement-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const item = formData(event.currentTarget);
    const amount = numeric(item.amount);
    if (!amount) return notify("Escribe un monto mayor a cero.", true);
    state.movements.push({ ...item, id: id(), amount });
    if (save()) {
      event.currentTarget.reset();
      $('input[name="date"]', event.currentTarget).value = today();
      render();
      notify("Movimiento guardado.");
    }
  });

  $("#card-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const item = formData(event.currentTarget);
    const limit = numeric(item.limit);
    const available = Number(item.available);
    if (!limit || !Number.isFinite(available) || available < 0 || available > limit) return notify("El crédito disponible debe estar entre cero y el límite.", true);
    const card = { ...item, limit, available };
    if (editingCardId) {
      const index = state.cards.findIndex((entry) => entry.id === editingCardId);
      if (index >= 0) state.cards[index] = { ...state.cards[index], ...card };
      editingCardId = null;
      event.currentTarget.querySelector("button").textContent = "Agregar tarjeta";
    } else {
      state.cards.push({ ...card, id: id() });
    }
    if (save()) {
      event.currentTarget.reset();
      render();
      notify("Tarjeta guardada.");
    }
  });

  $("#card-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-edit-card]");
    if (!button) return;
    const card = findCard(button.dataset.editCard);
    if (!card) return;
    editingCardId = card.id;
    const form = $("#card-form");
    for (const [key, value] of Object.entries(card)) {
      if (form.elements.namedItem(key)) form.elements.namedItem(key).value = value;
    }
    form.querySelector("button").textContent = "Guardar cambios";
    form.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  $("#purchase-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const item = formData(event.currentTarget);
    const card = findCard(item.cardId);
    const monthlyCost = numeric(item.monthlyCost);
    const installments = Number(item.installments);
    const total = monthlyCost * installments;
    if (!card || !monthlyCost || !Number.isInteger(installments) || total > Number(card.available)) {
      return notify("Revisa la tarjeta y confirma que tenga crédito disponible suficiente para el total.", true);
    }
    card.available = Number((Number(card.available) - total).toFixed(2));
    state.purchases.push({ ...item, id: id(), monthlyCost, installments, total });
    if (save()) {
      event.currentTarget.reset();
      $('input[name="date"]', event.currentTarget).value = today();
      render();
      refreshDerivedValues();
      notify("Compra registrada; el crédito disponible se actualizó.");
    }
  });

  $("#card-payment-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const item = formData(event.currentTarget);
    const card = findCard(item.cardId);
    let amount = numeric(item.amount);
    let description = item.description || "Abono general";
    if (!card || !amount) return notify("Selecciona una tarjeta y un monto válido.", true);
    const used = Number(card.limit) - Number(card.available);
    let purchaseId = null;
    if (item.type === "installment") {
      const purchase = state.purchases.find((entry) => entry.id === item.purchaseId && entry.cardId === card.id);
      if (!purchase || paidInstallments(purchase.id) >= purchase.installments) return notify("Selecciona una mensualidad pendiente.", true);
      amount = Number(purchase.monthlyCost);
      purchaseId = purchase.id;
      description = purchase.description;
    }
    if (amount > used + 0.005) return notify("El pago supera el crédito utilizado en esta tarjeta.", true);
    card.available = Math.min(Number(card.limit), Number((Number(card.available) + amount).toFixed(2)));
    state.cardPayments.push({ id: id(), cardId: card.id, type: item.type, purchaseId, amount, description, date: item.date });
    if (save()) {
      event.currentTarget.reset();
      $('input[name="date"]', event.currentTarget).value = today();
      $("#installment-field").classList.add("hidden");
      render();
      notify("Pago de tarjeta registrado.");
    }
  });

  $("#debt-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const item = formData(event.currentTarget);
    const total = numeric(item.total);
    if (!total) return notify("Escribe un saldo mayor a cero.", true);
    state.debts.push({ ...item, id: id(), total, remaining: total, installments: Number(item.installments) || 1 });
    if (save()) {
      event.currentTarget.reset();
      render();
      refreshDerivedValues();
      notify("Deuda agregada.");
    }
  });

  $("#debt-payment-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const item = formData(event.currentTarget);
    const debt = state.debts.find((entry) => entry.id === item.debtId);
    const amount = numeric(item.amount);
    if (!debt || !amount || amount > Number(debt.remaining) + 0.005) return notify("El monto debe ser válido y no superar el saldo pendiente.", true);
    debt.remaining = Math.max(0, Number((Number(debt.remaining) - amount).toFixed(2)));
    state.debtPayments.push({ id: id(), debtId: debt.id, debtName: debt.name, amount, date: item.date, description: item.description });
    if (save()) {
      event.currentTarget.reset();
      $('input[name="date"]', event.currentTarget).value = today();
      render();
      notify("Pago de deuda registrado.");
    }
  });

  $("#savings-form").addEventListener("submit", (event) => {
    event.preventDefault();
    if (state.savings) return notify("Termina el reto activo antes de crear otro.", true);
    const item = formData(event.currentTarget);
    const goal = numeric(item.goal);
    if (!goal) return notify("Escribe una meta mayor a cero.", true);
    const labels = { daily: "Diario", weekly: "Semanal", biweekly: "Quincenal", yearly: "Anual" };
    state.savings = { id: id(), goal, saved: 0, months: Number(item.months), frequency: item.frequency, frequencyLabel: labels[item.frequency], startDate: today() };
    if (save()) {
      event.currentTarget.reset();
      render();
      notify("Reto de ahorro creado.");
    }
  });

  $("#savings-contribution-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const item = formData(event.currentTarget);
    const amount = numeric(item.amount);
    if (!state.savings || !amount) return notify("Escribe un abono válido.", true);
    const savings = state.savings;
    savings.saved = Number((Number(savings.saved) + amount).toFixed(2));
    if (savings.saved >= savings.goal) {
      state.savingsHistory.push({ ...savings, endDate: item.date, saved: savings.saved });
      state.savings = null;
    }
    if (save()) {
      event.currentTarget.reset();
      $('input[name="date"]', event.currentTarget).value = today();
      render();
      if (!state.savings) {
        notify("¡Reto de ahorro completado!");
        if (window.AndroidNotifications && typeof window.AndroidNotifications.show === "function") {
          window.AndroidNotifications.show("¡Reto de ahorro completado!", `Ahorraste ${money(savings.saved)} para tu meta.`);
        }
      } else {
        notify("Abono registrado.");
      }
    }
  });

  $("#score-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const item = formData(event.currentTarget);
    const score = Number(item.score);
    if (!Number.isInteger(score) || score < 400 || score > 800) return notify("El score debe estar entre 400 y 800.", true);
    const existing = state.scores.find((entry) => entry.month === item.month);
    if (existing) existing.score = score;
    else state.scores.push({ id: id(), month: item.month, score });
    if (save()) {
      render();
      notify("Score mensual guardado.");
    }
  });

  $("#micro-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const item = formData(event.currentTarget);
    const amount = numeric(item.amount);
    const times = numeric(item.times);
    if (!amount || !times) return notify("Escribe un importe y una frecuencia válidos.", true);
    const monthly = amount * times * 52 / 12;
    const savings = monthly * Number(item.reduction) / 100;
    const result = $("#micro-result");
    result.classList.remove("hidden");
    result.innerHTML = `<h3>${escapeHtml(item.concept)}</h3>
      <p>Gasto estimado: <strong>${money(monthly)}</strong> al mes.</p>
      <p>Al reducir ${Number(item.reduction)}%, podrías ahorrar aproximadamente <strong class="positive">${money(savings)}</strong> al mes.</p>`;
  });

  $("#payment-type").addEventListener("change", () => {
    const isInstallment = $("#payment-type").value === "installment";
    $("#installment-field").classList.toggle("hidden", !isInstallment);
    if (isInstallment) {
      renderInstallmentOptions();
      const purchase = state.purchases.find((item) => item.id === $("#payment-purchase").value);
      if (purchase) $("#card-payment-amount").value = purchase.monthlyCost;
    }
  });
  $("#payment-card").addEventListener("change", renderInstallmentOptions);
  $("#payment-purchase").addEventListener("change", () => {
    const purchase = state.purchases.find((item) => item.id === $("#payment-purchase").value);
    if (purchase) $("#card-payment-amount").value = purchase.monthlyCost;
  });
  $("#purchase-form").addEventListener("input", refreshDerivedValues);
  $("#debt-form").addEventListener("input", refreshDerivedValues);
  $("#menu-button").addEventListener("click", () => {
    const open = $("#sidebar").classList.toggle("open");
    $("#menu-button").setAttribute("aria-expanded", String(open));
  });
  $("#sidebar").addEventListener("click", (event) => {
    if (event.target.closest("a")) {
      $("#sidebar").classList.remove("open");
      $("#menu-button").setAttribute("aria-expanded", "false");
    }
  });

  fillNumberOptions($("#purchase-installments"), 12, (value) => value === 1 ? "mes" : "meses");
  fillNumberOptions($("#debt-installments"), 24, (value) => value === 1 ? "mes" : "meses");
  fillNumberOptions($("#savings-months"), 24, (value) => value === 1 ? "mes" : "meses");
  setFormDates();
  refreshDerivedValues();
  render();
  if (storageFailure) {
    document.querySelectorAll("form button").forEach((button) => { button.disabled = true; });
    notify(storageFailure, true);
  }
})();
