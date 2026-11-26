"use strict";

const views = {
  dashboard: ["Dashboard", "Operations overview", "Track patient census, open alerts, and upcoming work in one place.", "grid"],
  referral: ["Referral & intake", "Referral & intake", "Review incoming documents and route each case to the right next step.", "inbox"],
  "chart-qa": ["Clinical chart & QA", "Clinical chart & OASIS QA", "Compare OASIS-E2 responses with evidence from the assessment notes.", "clipboard"],
  coding: ["Coding assistant", "Coding assistant", "Review suggested ICD-10-CM sequencing and the resulting PDGM clinical group.", "code"],
  compliance: ["Medicare compliance", "Medicare compliance", "Review five documentation checks for Medicare fee-for-service home health.", "shield"],
  recertification: ["Recert & discharge", "Recertification & discharge", "Track certification and payment periods and prepare the next review.", "calendar"],
  authorizations: ["Authorizations", "Authorizations", "Check visit balances and expiration dates in the payer register.", "ticket"]
};

const paths = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  inbox: '<path d="M4 5h16l2 10v4H2v-4L4 5Z"/><path d="M2 15h6l2 3h4l2-3h6"/>',
  clipboard: '<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M8 12h8m-8 4h6"/>',
  code: '<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-3-14-2 16"/>',
  shield: '<path d="m12 2 8 4v5c0 5-3 8-8 11-5-3-8-6-8-11V6l8-4Z"/><path d="m8.5 12 2.3 2.3 4.7-4.7"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2"/>',
  ticket: '<path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4V6Zm12 2v1m0 3v1m0 3v1"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m2-15a3 3 0 0 1 0 6m1 3a5 5 0 0 1 3 4v2"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Zm-8 12a2 2 0 0 0 4 0"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  chart: '<path d="M4 3v17h17M8 15l4-5 4 2 5-7"/>'
};
const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
const html = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);
const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const date = (value) => shortDate.format(asTime(value));
const badge = (label, tone) => `<span class="badge ${tone}"><span aria-hidden="true"></span>${html(label)}</span>`;
const toneOf = (status) => ({ Pass: "green", Warn: "amber", Fail: "red" })[status];
const picker = (label, options, key) => `<label class="picker">${label}<select id="${key}" data-picker="${key}">${options.map((option, index) =>
  `<option value="${index}" ${index === selection[key] ? "selected" : ""}>${html(option)}</option>`).join("")}</select></label>`;
const sectionHead = (heading, line, extra = "") => `<div class="section-head"><div><h2>${heading}</h2><p>${line}</p></div>${extra}</div>`;
const caseOptions = (cases) => cases.map(({ id, title }) => `${id} · ${title}`);
const metric = (label, number, note, glyph) => `<article class="metric"><div><p>${label}</p><strong>${number}</strong></div><span class="metric-icon">${icon(glyph)}</span><small>${note}</small></article>`;

const main = document.getElementById("main");
const nav = document.getElementById("navigation");
const menuToggle = document.getElementById("menu-toggle");
const selection = { referral: 0, chart: 0, coding: 0, compliance: 0, recertification: 0, range: 0, severity: 0, payer: 0 };
const recertCases = episodes.filter((episode) => episode.followup);
const payers = ["All payers", ...new Set(authorizations.map(({ payer }) => payer))];
const severityOptions = ["All priorities", "Red", "Amber", "Green"];
const priority = { red: 0, amber: 1, green: 2 };
const alertRows = [
  ...episodes.flatMap((episode, index) => complianceReview(episode, demoDate).filter(({ status }) => status !== "Pass")
    .map((check) => ({ tone: toneOf(check.status), title: check.title, detail: check.evidence, id: episode.id, view: "compliance", index }))),
  ...recertCases.map((episode, index) => ({
    tone: "amber", id: episode.id, view: "recertification", index,
    title: episode.followup.continued ? "Recertification assessment due" : "Discharge assessment pending",
    detail: episode.followup.continued ? `Certification through ${date(reviewPeriods(episode.soc, demoDate).cert.end)}.` : "Goals and agreement documented. Complete the final assessment."
  })),
  ...authorizations.map((record) => {
    const status = authorizationStatus(record, demoDate);
    return { tone: status.tone, title: `Authorization · ${status.state}`, detail: `${record.payer} · ${status.remaining} visits remaining · ends ${date(record.expires)}.`, id: record.id, view: "authorizations", index: payers.indexOf(record.payer) };
  })
].sort((left, right) => priority[left.tone] - priority[right.tone]);

function censusChart() {
  const samples = selection.range === 1 ? censusHistory.slice(-2) : censusHistory;
  const x = (index) => 36 + index * 402 / (samples.length - 1);
  const y = (count) => 158 - count * 14;
  const points = samples.map(([, count], index) => `${x(index)},${y(count)}`).join(" ");
  const label = samples.map(([when, count]) => `${when}: ${count}`).join(", ");
  return `<svg class="census-chart" role="img" aria-label="Active patients. ${label}." viewBox="0 0 466 188">
    <defs><linearGradient id="chart-fill" x2="0" y2="1"><stop stop-color="#c5e8ea"/><stop offset="1" stop-color="#f2fafb"/></linearGradient></defs>
    ${[0, 2, 4, 6, 8, 10].map((count) => `<path class="grid-line" d="M36 ${y(count)}H438"/><text x="25" y="${y(count) + 4}" text-anchor="end">${count}</text>`).join("")}
    <polygon points="36,158 ${points} 438,158" fill="url(#chart-fill)"/>
    <polyline points="${points}" fill="none" stroke="#16787c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
    ${samples.map(([when, count], index) => `<circle cx="${x(index)}" cy="${y(count)}" r="4.5" fill="#fff" stroke="#16787c" stroke-width="2.5"/><text x="${x(index)}" y="181" text-anchor="middle">${when}</text>`).join("")}
  </svg>`;
}

function alertChart() {
  const counts = Object.keys(priority).map((color) => alertRows.filter(({ tone }) => tone === color).length);
  let offset = 0;
  const rings = counts.map((count, index) => {
    const portion = count / alertRows.length * 100;
    const segment = `<circle class="ring-${index}" cx="61" cy="61" r="47" pathLength="100" stroke-dasharray="${portion - 2} ${102 - portion}" stroke-dashoffset="${-offset}"/>`;
    offset += portion;
    return segment;
  }).join("");
  return `<div class="alert-chart">
    <svg viewBox="0 0 122 122" aria-hidden="true"><g fill="none" stroke-width="12" transform="rotate(-90 61 61)">${rings}</g>
    <text class="donut-number" x="61" y="61" text-anchor="middle">${alertRows.length}</text><text class="donut-label" x="61" y="79" text-anchor="middle">total</text></svg>
    <div class="alert-legend">${["Red", "Amber", "Green"].map((name, index) => `<button type="button" class="legend-row" data-priority="${index + 1}" aria-label="Filter to ${name.toLowerCase()} alerts" aria-pressed="${selection.severity === index + 1}" aria-describedby="alert-count-${index}"><span class="legend-dot ring-${index}"></span><span>${name}</span><strong id="alert-count-${index}">${counts[index]}</strong></button>`).join("")}</div>
  </div>`;
}

function dashboard() {
  const soon = episodes.map((episode) => ({
    episode, periods: reviewPeriods(episode.soc, demoDate)
  })).filter(({ periods }) => daysBetween(demoDate, periods.cert.end) <= 7 || daysBetween(demoDate, periods.payment.end) <= 7);
  const qa = chartCases.reduce((sum, chart) => sum + chartReview(chart).filter(({ status }) => status !== "Consistent").length, 0);
  const open = alertRows.filter(({ tone }) => tone !== "green").length;
  const filtered = alertRows.filter(({ tone }) => selection.severity === 0 || tone === severityOptions[selection.severity].toLowerCase());
  return `<section class="metrics" aria-label="Key metrics">
    ${metric("Active census", activeCensus.length, "Patients on service", "users")}
    ${metric("Open alerts", open, "Red and amber items", "bell")}
    ${metric("Periods ending soon", soon.length, "Cases with a period end in 7 days", "calendar")}
    ${metric("Coding / QA queues", `${codingCases.length} / ${qa}`, "Coding cases / QA findings to review", "clipboard")}
  </section>
  <div class="dashboard-grid">
    <section class="panel chart-panel">${sectionHead("Census trend", "Active patients at each snapshot", picker("Range", ["Last 4 weeks", "Last 7 days"], "range"))}${censusChart()}</section>
    <section class="panel chart-panel">${sectionHead("Alert breakdown", "Open alerts and tracked green items")}${alertChart()}</section>
  </div>
  <div class="dashboard-grid">
    <section class="panel">${sectionHead("Review queue", "Open a finding to review the case.", picker("Priority", severityOptions, "severity"))}
      <ul class="list">${filtered.map((row) => `<li class="work-row"><div>${badge(row.tone[0].toUpperCase() + row.tone.slice(1), row.tone)}<span class="case-id">${row.id}</span><a class="row-link" href="#${row.view}" data-case="${row.index ?? ""}">${html(row.title)} ${icon("arrow")}</a></div><p>${html(row.detail)}</p></li>`).join("")}</ul>
    </section>
    <div class="stack">
      <section class="panel">${sectionHead("Period watch", "Certification or payment periods ending within 7 days.")}
        <ul class="list">${soon.map(({ episode, periods }) => `<li class="compact-row"><strong>${episode.id}</strong><span>Certification ${date(periods.cert.end)} · Payment ${date(periods.payment.end)}</span></li>`).join("")}</ul>
        <a class="text-link" href="#recertification">Open recertification ${icon("arrow")}</a>
      </section>
      <section class="panel">${sectionHead("Specialist queues", "Cases and findings waiting for human review.")}
        <a class="quick-link" href="#coding"><span>Coding review</span><strong>${codingCases.length}</strong>${icon("arrow")}</a>
        <a class="quick-link" href="#chart-qa"><span>OASIS QA findings</span><strong>${qa}</strong>${icon("arrow")}</a>
      </section>
    </div>
  </div>`;
}

function referral() {
  const source = referrals[selection.referral];
  const { fields, checklist, status, tone, reason } = intakeReview(source.text);
  const extracted = ["Case", "Received", "Source", "Payer", "Requested care", "Homebound evidence"];
  return `<div class="toolbar">${picker("Referral document", referrals.map(({ label }) => label), "referral")}</div>
    <div class="split">
      <section class="panel">${sectionHead("Source document", "Synthetic referral text")}<pre class="document">${html(source.text)}</pre></section>
      <section class="panel">${sectionHead("Extracted fields", "Read from the selected document.")}<dl class="fields">${extracted.map((field) => `<div><dt>${html(field)}</dt><dd>${html(fields[field])}</dd></div>`).join("")}</dl></section>
    </div>
    <div class="split">
      <section class="panel">${sectionHead("Documentation checklist", "Brightwater intake checklist")}
        <ul class="list">${checklist.map(({ name, ready, next }) => `<li class="check-row">${badge(ready ? "Ready" : "Follow up", ready ? "green" : "amber")}<div><strong>${html(name)}</strong>${ready ? "" : `<p>${html(next)}</p>`}</div></li>`).join("")}</ul>
      </section>
      <section class="panel">${sectionHead("Intake suggestion", "Agency workflow · Staff decision required")}
        ${badge(status, tone)}<p class="detail-copy">${html(reason)}</p>
      </section>
    </div>`;
}

function chart() {
  const record = chartCases[selection.chart];
  return `<div class="toolbar">${picker("Patient case", caseOptions(chartCases), "chart")}<span class="context">Start of care · ${date(record.date)}, 2026</span></div>
    <div class="split">
      <section class="panel">${sectionHead("Visit notes", "Start-of-care assessment evidence")}
        ${record.notes.map((note) => `<div class="document note"><strong>${html(note.id)}</strong><p>${html(note.text)}</p></div>`).join("")}
      </section>
      <section class="panel">${sectionHead("Item findings", "OASIS-E2 · Chapter 3, Section G")}
        ${chartReview(record).map((item) => `<article class="finding"><div class="finding-head"><h3><span class="code">${item.id}</span> ${item.name}</h3>${badge(item.status, { Incomplete: "amber", Mismatch: "red", Consistent: "green" }[item.status])}</div>
          <p><strong>Recorded response</strong> · ${item.recorded ?? "Blank"}</p><p><strong>Evidence</strong> · ${html(item.source.id)} · ${html(item.detail)}</p>
          <p><strong>Next step</strong> · ${html(item.action)}</p></article>`).join("")}
      </section>
    </div>`;
}

function coding() {
  const record = codingCases[selection.coding];
  const review = codingReview(record);
  return `<div class="toolbar">${picker("Coding case", caseOptions(codingCases), "coding")}<span class="context">ICD-10-CM · FY 2027</span></div>
    <div class="split">
      <section class="panel">${sectionHead("Clinical narrative", html(record.source))}<div class="document">${html(record.text)}</div>
        <div class="callout"><strong>Clinical documentation first</strong><p>Check the complete record and official coding instructions before finalizing the sequence.</p></div>
      </section>
      <section class="panel">${sectionHead("Suggested sequence", "Coder review required")}
        ${review.entries.length ? review.entries.map((entry, index) => `<article class="finding">
          <div class="finding-head"><h3><span class="code">${entry.code}</span> ${entry.name}</h3>${badge(index === 0 ? "Primary" : "Secondary", index === 0 ? "green" : "neutral")}</div>
          <p>${entry.reason}</p></article>`).join("") : `${badge("Clarify", "amber")}<p class="detail-copy">The referral describes possible COVID-19 and an unclear cause for pneumonia. Ask the provider to clarify. No condition-specific sequence is proposed by the demo.</p>`}
        <div class="callout"><strong>PDGM clinical group</strong><p class="group-name">${review.group ?? "Pending primary diagnosis"}</p><p>${review.group ? "The primary diagnosis drives this component of the payment grouping." : "Review the documented reason for the period before assigning a group."}</p></div>
      </section>
    </div>`;
}

function compliance() {
  const episode = episodes[selection.compliance];
  return `<div class="toolbar">${picker("Patient case", caseOptions(episodes), "compliance")}<span class="context">Start of care · ${date(episode.soc)}, 2026</span></div>
    <section class="panel">${sectionHead("Documentation review", "Pass means the sample evidence satisfies the displayed check. Warn means review is needed. Fail means a shown criterion is unmet.")}
      <div class="compliance-list">${complianceReview(episode, demoDate).map(({ title, status, evidence, rule, ref }) => `<article class="finding">
        <div class="finding-head"><h3>${title}</h3>${badge(status, toneOf(status))}</div>
        <p><strong>Evidence</strong> · ${html(evidence)}</p><p><strong>Rule</strong> · ${html(rule)}</p><p class="ref">${html(ref)}</p></article>`).join("")}</div>
    </section>`;
}

function recertification() {
  const episode = recertCases[selection.recertification];
  const followup = episode.followup;
  const { cert, payment, assessmentStart } = reviewPeriods(episode.soc, demoDate);
  const due = followup.continued ? [
    ["Update the comprehensive assessment and OASIS", `Usual window · ${date(assessmentStart)} to ${date(cert.end)}`, followup.assessment],
    ["Obtain signed recertification", "Document continued eligibility if services are still needed.", followup.recertSigned],
    ["Review the individualized plan of care", "Update the plan for current needs, progress and goals.", followup.planReviewed]
  ] : [
    ["Confirm measurable goals are met", "Use the latest therapy note.", followup.goalsMet],
    ["Confirm agency and practitioner agreement", "Document that agency services are no longer needed.", followup.agreement],
    ["Complete discharge assessment", "Update the comprehensive assessment and OASIS at discharge.", followup.assessment]
  ];
  return `<div class="toolbar">${picker("Patient case", caseOptions(recertCases), "recertification")}<span class="context">Start of care · ${date(episode.soc)}, 2026</span></div>
    <section class="periods" aria-label="Current periods">
      ${metric("60-day certification", `${date(cert.start)} – ${date(cert.end)}`, `Certification ${cert.number} · Last five days begin ${date(assessmentStart)}`, "calendar")}
      ${metric("30-day PDGM payment", `${date(payment.start)} – ${date(payment.end)}`, `Payment period ${payment.number} · Continuous care example`, "chart")}
    </section>
    <div class="split">
      <section class="panel">${sectionHead("Items due", followup.continued ? "Continuing care review" : "Goals-met discharge review")}
        <ul class="list">${due.map(([item, explanation, ready]) => `<li class="check-row">${badge(ready ? "Ready" : "To do", ready ? "green" : "amber")}
          <div><strong>${html(item)}</strong><p>${html(explanation)}</p></div></li>`).join("")}</ul>
      </section>
      <section class="panel">${sectionHead(followup.continued ? "Draft recertification justification" : "Discharge planning note", "Clinician review required")}
        <div class="document"><p>${html(followup.current)}</p>${followup.continued ? `<p>${html(followup.purpose)}</p><p>${html(followup.goals)}</p>` : ""}</div>
      </section>
    </div>`;
}

function authorizationView() {
  const shown = authorizations.filter(({ payer }) => selection.payer === 0 || payer === payers[selection.payer]);
  return `<div class="toolbar">${picker("Payer", payers, "payer")}</div>
    <section class="panel">${sectionHead("Visit authorization register", "The demo flags expirations within seven days and authorizations with no units left.")}
      <ul class="auth-grid list">${shown.map((record) => {
        const status = authorizationStatus(record, demoDate);
        return `<li class="auth-card"><div class="finding-head"><strong class="case-id">${record.id}</strong>${badge(status.state, status.tone)}</div>
          <h3>${record.payer}</h3><p>${record.discipline}</p>
          <dl class="auth-numbers"><div><dt>Authorized</dt><dd>${record.approved}</dd></div><div><dt>Used</dt><dd>${record.used}</dd></div><div><dt>Remaining</dt><dd>${status.remaining}</dd></div></dl>
          <progress value="${record.used}" max="${record.approved}" aria-label="${record.id} authorized visits used"></progress>
          <p class="auth-expiry">Expires ${date(record.expires)}, 2026 · Units in ${record.unit}</p></li>`;
      }).join("")}</ul>
    </section>`;
}

const renderers = { dashboard, referral, "chart-qa": chart, coding, compliance, recertification, authorizations: authorizationView };

function currentView() {
  const route = location.hash.slice(1);
  return Object.hasOwn(views, route) ? route : "dashboard";
}

function renderBody(focusId) {
  const view = currentView();
  const [, title, description] = views[view];
  main.innerHTML = `<div class="page-heading"><h1>${title}</h1><p>${description}</p></div>${renderers[view]()}`;
  if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
}

function renderPage(focus = false) {
  const view = currentView();
  document.title = `${views[view][0]} | Brightwater Home Health`;
  document.getElementById("breadcrumb").textContent = views[view][0];
  nav.innerHTML = Object.entries(views).map(([id, [label, , , glyph]]) =>
    `<a href="#${id}" ${view === id ? 'aria-current="page"' : ""}>${icon(glyph)}<span>${label}</span></a>`).join("");
  renderBody();
  if (focus) {
    main.focus({ preventScroll: true });
    scrollTo(0, 0);
  }
}

function closeMenu() {
  menuToggle.setAttribute("aria-expanded", "false");
  nav.classList.remove("expanded");
}

menuToggle.addEventListener("click", () => {
  const expanded = nav.classList.toggle("expanded");
  menuToggle.setAttribute("aria-expanded", String(expanded));
});

nav.addEventListener("click", (event) => {
  const link = event.target.closest("a[href]");
  if (!link) return;
  closeMenu();
  if (link.getAttribute("href") === location.hash) main.focus();
});

document.querySelector(".skip").addEventListener("click", (event) => {
  event.preventDefault();
  main.focus();
});

main.addEventListener("change", (event) => {
  const control = event.target.closest("[data-picker]");
  if (!control) return;
  selection[control.dataset.picker] = Number(control.value);
  renderBody(control.id);
});

main.addEventListener("click", (event) => {
  const priorityButton = event.target.closest("[data-priority]");
  if (priorityButton) {
    selection.severity = Number(priorityButton.dataset.priority);
    renderBody("severity");
    document.getElementById("severity").scrollIntoView({ block: "nearest" });
    return;
  }
  const link = event.target.closest("[data-case]");
  if (link?.dataset.case) {
    const target = link.hash.slice(1);
    selection[target === "authorizations" ? "payer" : target] = Number(link.dataset.case);
  }
});

addEventListener("hashchange", () => renderPage(true));
renderPage();
