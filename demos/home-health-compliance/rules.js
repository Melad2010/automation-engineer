"use strict";

const day = 86_400_000;
const asTime = (date) => Date.parse(date + "T00:00:00Z");
const daysBetween = (from, to) => (asTime(to) - asTime(from)) / day;
const addDays = (date, count) => new Date(asTime(date) + count * day).toISOString().slice(0, 10);

function intakeReview(document) {
  const fields = Object.fromEntries(document.split("\n").map((line) => {
    const divider = line.indexOf(":");
    return [line.slice(0, divider), line.slice(divider + 1).trim()];
  }));
  const checklist = [
    { name: "Practitioner orders", ready: fields["Practitioner orders"] === "Attached", next: "Request the ordering practitioner's documentation." },
    { name: "Discharge summary", ready: /^(Attached|Not applicable)/.test(fields["Discharge summary"]), next: "Request the hospital discharge summary, when applicable." },
    { name: "Face-to-face note", ready: fields["Face-to-face note"] === "Attached", next: "Request the encounter note or confirm the follow-up plan." },
    { name: "Homebound narrative", ready: !/pending|not sent/i.test(fields["Homebound evidence"]), next: "Clarify usual ability to leave home and the effort it takes." },
    { name: "Payer information", ready: fields.Payer !== "Not provided", next: "Confirm the payer with intake staff." }
  ];
  if (fields["Patient decision"] === "Declines home health visits") {
    return { fields, checklist, status: "Decline", tone: "red",
      reason: "The person declines home health visits. The inquiry requests household services only. Route the request to intake staff for closure and appropriate resource information." };
  }
  if (checklist.some((item) => !item.ready)) {
    return { fields, checklist, status: "Hold", tone: "amber",
      reason: "The packet has unresolved items. Obtain the missing evidence and then return the referral for an intake decision." };
  }
  return { fields, checklist, status: "Admit", tone: "green",
    reason: "The person wants visits and the packet describes a skilled need and functional limits. Send it to the intake clinician for admission and eligibility review." };
}

const oasisItems = {
  M1860: {
    name: "Ambulation / locomotion",
    patterns: [
      { match: /standby supervision every time/i, value: 3, detail: "Human supervision is needed whenever the patient walks." },
      { match: /walks alone on level floors with a two-handed walker/i, value: 2, detail: "A two-handed device is needed to walk alone on level surfaces." }
    ]
  },
  M1830: {
    name: "Bathing",
    patterns: [
      { match: /stay throughout the bath/i, value: 3, detail: "A helper must stay throughout the shower for supervision." },
      { match: /help getting into and out of the shower only/i, value: 2, detail: "The patient needs intermittent help with shower transfers." }
    ]
  }
};

function chartReview(chart) {
  return chart.items.map(({ id, recorded, note }) => {
    const item = oasisItems[id];
    const source = chart.notes[note];
    const evidence = item.patterns.find(({ match }) => match.test(source.text));
    const status = recorded === null ? "Incomplete" : recorded === evidence?.value ? "Consistent" : "Mismatch";
    const detail = evidence?.detail ?? "The scripted patterns need clinician review for this note.";
    const action = status === "Consistent" ? "No discrepancy found in this item."
      : evidence ? `Ask the assessing clinician to verify the evidence and ${recorded === null ? "complete the item" : "reconcile the score"}. The note supports response ${evidence.value}.`
        : "Ask the assessing clinician to verify safe performance and complete the review.";
    return { id, name: item.name, recorded, status, detail, action, source };
  });
}

function codingReview(record) {
  const confirmed = record.confirmed && /confirmed active covid-19/i.test(record.text);
  const paired = confirmed && /pneumonia due to covid-19/i.test(record.text) && /pneumonia is the chief reason/i.test(record.text);
  return paired ? {
    group: "MMTA · Respiratory",
    entries: [
      { code: "U07.1", name: "COVID-19", reason: "The practitioner confirms active infection. Its respiratory manifestation is the chief reason for this home health period, so U07.1 is first-listed in this example." },
      { code: "J12.82", name: "Pneumonia due to coronavirus disease 2019", reason: "The practitioner explicitly links the pneumonia to COVID-19. Report the manifestation after U07.1." }
    ]
  } : { group: null, entries: [] };
}

function triage(values) {
  if (values.includes(false)) return "Fail";
  return values.every((value) => value === true) ? "Pass" : "Warn";
}

function encounterReview(episode, today) {
  const encounter = episode.encounter;
  if (!encounter.date || encounter.date > today) {
    const deadline = addDays(episode.soc, 30);
    return { status: today > deadline ? "Fail" : "Warn", evidence: "An encounter has yet to be documented in the available packet." };
  }
  const offset = daysBetween(episode.soc, encounter.date);
  const when = offset === 0 ? "on the start-of-care date" : `${Math.abs(offset)} days ${offset < 0 ? "before" : "after"} start of care`;
  const status = triage([offset >= -90 && offset <= 30, encounter.related, encounter.allowed]);
  return { status, evidence: `Encounter note · ${encounter.date}, ${when}. The packet ${encounter.related === true ? "links the visit to the primary reason for care" : "needs review for the visit's clinical relationship"}.` };
}

function complianceReview(episode, today) {
  const face = encounterReview(episode, today);
  const { certification, plan } = episode;
  const signature = certification.signed ? triage([certification.authorizedSigner, certification.elements]) : "Warn";
  const certificationStatus = signature === "Pass" && certification.signed !== certification.established ? "Warn" : signature;
  return [
    { title: "Homebound status", status: triage(episode.homebound), evidence: episode.homeEvidence,
      rule: "Illness or injury requires a device, special transportation or another person's help to leave, or leaving is medically inadvisable. The person must also normally be unable to leave home, and leaving must take considerable effort.", ref: "MBPM ch. 7 §30.1.1" },
    { title: "Skilled need", status: triage([episode.skilled]), evidence: episode.skilledEvidence,
      rule: "A qualifying need includes intermittent skilled nursing other than blood-draw-only nursing, physical therapy or speech-language pathology. A continued occupational therapy need can qualify after eligibility was established through a qualifying service.", ref: "42 CFR §§409.42(c), 424.22(a)(1)(i)" },
    { title: "Face-to-face timing", ...face,
      rule: "A qualifying provider's encounter related to the primary reason for home health must occur from 90 days before through 30 days after start of care. The certifier documents the date.", ref: "42 CFR §424.22(a)(1)(v)" },
    { title: "Physician / practitioner certification", status: certificationStatus,
      evidence: certification.signed ? `Certification record · Signed ${certification.signed}. ${certification.elements === true ? "Required statements documented in the sample packet." : "Required statements need verification."}` : "Certification record · Signature or signed date is missing.",
      rule: "The physician or allowed practitioner who establishes the plan signs and dates the certification when the plan is established or as soon as possible afterward.", ref: "42 CFR §424.22(a)(1)–(2)" },
    { title: "Signed plan of care", status: plan.signed ? triage([plan.individualized]) : "Warn",
      evidence: `${plan.type} · ${plan.signed ? `Signed ${plan.signed}.` : "Signature is pending in the sample packet."}`,
      rule: "Use an individualized plan signed and dated by a physician or allowed practitioner for final payment. CMS-485 is an example format. Review at least every 60 days and sooner when the condition or needs require.", ref: "42 CFR §§409.43(c)(2), 484.60(a), (c)" }
  ];
}

function reviewPeriods(soc, today) {
  const elapsed = daysBetween(soc, today);
  const period = (length) => {
    const index = Math.floor(elapsed / length);
    const start = addDays(soc, index * length);
    return { number: index + 1, start, end: addDays(start, length - 1) };
  };
  const cert = period(60);
  const payment = period(30);
  return { cert, payment, assessmentStart: addDays(cert.end, -4) };
}

function authorizationStatus(record, today) {
  const remaining = record.approved - record.used;
  const days = daysBetween(today, record.expires);
  if (days < 0) return { tone: "red", state: "Expired", remaining };
  if (remaining <= 0) return { tone: "red", state: "Units exhausted", remaining };
  if (days <= 7) return { tone: "amber", state: "Expiring soon", remaining };
  return { tone: "green", state: "On track", remaining };
}
