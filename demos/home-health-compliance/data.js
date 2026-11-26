"use strict";

const demoDate = "2026-11-26";

const referrals = [
  {
    label: "BW-R101 · Hospital discharge",
    text: `Case: BW-R101
Received: 2026-11-26
Source: Harborline Medical Center
Payer: Medicare fee-for-service (reported)
Requested care: Intermittent skilled nursing for new ostomy teaching
Homebound evidence: Needs a walker and help on the entry steps after surgery. Normally remains home except for follow-up. Leaving requires frequent rests due to fatigue.
Practitioner orders: Attached
Discharge summary: Attached
Face-to-face note: Attached
Patient decision: Wants home health services`
  },
  {
    label: "BW-R102 · Primary care referral",
    text: `Case: BW-R102
Received: 2026-11-25
Source: Eastbank Primary Care
Payer: Medicare fee-for-service (reported)
Requested care: Physical therapy evaluation after a decline in gait safety
Homebound evidence: Uses a walker. Baseline ability to leave home and level of effort are pending clarification.
Practitioner orders: Attached
Discharge summary: Not applicable, community referral
Face-to-face note: Requested, pending
Patient decision: Wants home health services`
  },
  {
    label: "BW-R103 · Family inquiry",
    text: `Case: BW-R103
Received: 2026-11-24
Source: Family inquiry
Payer: Not provided
Requested care: Housekeeping and meal delivery
Homebound evidence: Not sent
Practitioner orders: Not sent
Discharge summary: Not applicable, community referral
Face-to-face note: Not sent
Patient decision: Declines home health visits`
  }
];

const chartCases = [
  {
    id: "BW-1042", title: "Mobility and bathing", date: "2026-10-28",
    notes: [
      { id: "PT SOC note §2", text: "At the start-of-care assessment, patient needs standby supervision every time they walk, including on level floors. Uses a rolling walker." },
      { id: "SN SOC note §3", text: "Patient washes in the shower but the caregiver must stay throughout the bath for safety and supervision." }
    ],
    items: [{ id: "M1860", recorded: 0, note: 0 }, { id: "M1830", recorded: null, note: 1 }]
  },
  {
    id: "BW-1051", title: "Shower transfers", date: "2026-11-08",
    notes: [
      { id: "OT SOC note §2", text: "Patient needs hands-on help getting into and out of the shower only. Patient safely washes while alone after transfer." },
      { id: "PT SOC note §1", text: "Patient walks alone on level floors with a two-handed walker and needs supervision on stairs." }
    ],
    items: [{ id: "M1830", recorded: 0, note: 0 }, { id: "M1860", recorded: 2, note: 1 }]
  }
];

const codingCases = [
  {
    id: "BW-1060", title: "Confirmed respiratory diagnosis",
    source: "Practitioner plan of care · Nov 20, 2026 · Diagnosis and orders",
    text: "The practitioner documents confirmed active COVID-19 and pneumonia due to COVID-19. The pneumonia is the chief reason for this home health period. Intermittent skilled nursing is ordered for respiratory assessment and monitoring after discharge.",
    confirmed: true
  },
  {
    id: "BW-1064", title: "Pending diagnosis clarification",
    source: "Unsigned referral addendum · Nov 24, 2026 · Reason for referral",
    text: "Possible COVID-19. Pneumonia cause is unknown. The referral requests a nursing evaluation following discharge. Clarification from the ordering practitioner is pending.",
    confirmed: false
  }
];

const episodes = [
  {
    id: "BW-1038", title: "Heart failure monitoring", soc: "2026-09-29",
    encounter: { date: "2026-09-25", related: true, allowed: true },
    homebound: [true, true, true],
    homeEvidence: "Start-of-care assessment §2 · Needs a walker and another person on entry steps, normally leaves only for medical visits, and pauses repeatedly due to exertional dyspnea.",
    skilled: true,
    skilledEvidence: "Plan of care §4 · Intermittent nursing for assessment of fluid status and evaluation of response after a diuretic change.",
    certification: { established: "2026-09-29", signed: "2026-09-29", authorizedSigner: true, elements: true },
    plan: { signed: null, individualized: true, type: "Agency plan of care" },
    followup: { assessment: false, recertSigned: false, planReviewed: false, continued: true,
      current: "The latest nursing note describes ongoing exertional dyspnea and two pauses to reach the entry steps. The patient continues to need a walker and another person to leave home.",
      purpose: "Intermittent skilled nursing remains indicated to assess fluid status and evaluate response to a recent diuretic change.",
      goals: "The weight-log teach-back goal remains open. Review the updated assessment and proposed care plan before signing." }
  },
  {
    id: "BW-1047", title: "Gait and transfer training", soc: "2026-09-30",
    encounter: { date: "2026-09-24", related: true, allowed: true },
    homebound: [true, true, true],
    homeEvidence: "Start-of-care assessment §2 · Initially needed another person to negotiate steps. Ordinarily stayed at home and needed repeated rest breaks to leave.",
    skilled: true,
    skilledEvidence: "Initial plan §4 · Physical therapy was ordered for skilled gait and transfer training.",
    certification: { established: "2026-09-30", signed: "2026-09-30", authorizedSigner: true, elements: true },
    plan: { signed: "2026-09-30", individualized: true, type: "CMS-485-style agency plan" },
    followup: { continued: false, goalsMet: true, agreement: true, assessment: false,
      current: "The latest therapy note records all measurable goals as met. The responsible practitioner and the agency agree that agency services are no longer needed." }
  },
  {
    id: "BW-1029", title: "Late encounter review", soc: "2026-10-18",
    encounter: { date: "2026-11-19", related: true, allowed: true },
    homebound: [true, null, null],
    homeEvidence: "Visit note §2 · A cane is documented for leaving home. Usual ability to leave and the effort required are unclear.",
    skilled: true,
    skilledEvidence: "Plan of care §4 · Physical therapy for skilled gait assessment and training following a functional decline.",
    certification: { established: "2026-10-18", signed: "2026-10-18", authorizedSigner: true, elements: null },
    plan: { signed: "2026-10-18", individualized: true, type: "Agency plan of care" }
  },
  {
    id: "BW-1060", title: "Respiratory monitoring", soc: "2026-11-20",
    encounter: { date: "2026-11-18", related: true, allowed: true },
    homebound: [true, true, true],
    homeEvidence: "Initial assessment §2 · Needs a walker and standby help due to breathlessness. Normally remains home, and leaving requires several rests.",
    skilled: true,
    skilledEvidence: "Practitioner plan §4 · Intermittent post-discharge nursing for skilled respiratory assessment and monitoring.",
    certification: { established: "2026-11-20", signed: "2026-11-20", authorizedSigner: true, elements: true },
    plan: { signed: "2026-11-20", individualized: true, type: "Agency plan of care" }
  }
];

const authorizations = [
  { id: "BW-1051", payer: "Seagrass Health Plan", discipline: "Physical therapy", unit: "visits", approved: 8, used: 8, expires: "2026-11-30" },
  { id: "BW-1055", payer: "Northbank Care", discipline: "Skilled nursing", unit: "visits", approved: 12, used: 9, expires: "2026-12-02" },
  { id: "BW-1042", payer: "Seagrass Health Plan", discipline: "Occupational therapy", unit: "visits", approved: 6, used: 2, expires: "2026-12-18" },
  { id: "BW-1065", payer: "Blue Harbor Mutual", discipline: "Physical therapy", unit: "visits", approved: 10, used: 6, expires: "2026-11-24" }
];

const activeCensus = ["BW-1029", "BW-1038", "BW-1042", "BW-1047", "BW-1051", "BW-1055", "BW-1060", "BW-1065"];
const censusHistory = [
  ["Oct 29", 5], ["Nov 5", 6], ["Nov 12", 5], ["Nov 19", 7], ["Nov 26", activeCensus.length]
];
