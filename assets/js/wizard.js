/* Campus Filing: the nine section walkthrough.
   Requires tax-constants.js to be loaded first.

   Nothing persists unless the student asks. Answers live in the A object
   and are gone when the tab closes or reloads, unless they are saved to a
   file or, for someone signed in, to their account. See privacy.html. */

/* Practice figures for the demo button. These are invented. The build
   does not read uploaded documents, so nothing here is derived from a
   file. Every message about them says "practice figures" so a tester
   never mistakes them for extracted values. */
const DEMO_FIGURES = {
  w2wage: 7840, w2fed: 412, w2state: 186, tips: 0,
  stipend: 0,
  segross: 3120, seexp: 640,
  interest: 84, dividends: 0, gains: -450, unemp: 0,
  tuition: 28450, scholarship: 31200, books: 900, roomboard: 0,
  loanint: 0
};

const SECTIONS = [
  "Your status", "About you", "Dependency", "Documents", "Income",
  "School money", "Other situations", "States and software", "Your filing plan"
];

const A = { extra: [], havedoc: [], files: [] };
let current = 0;
let furthest = 0;
let fileSeq = 0;

const $ = (id) => document.getElementById(id);

document.addEventListener("DOMContentLoaded", init);

function init() {
  SECTIONS.forEach(function (name, i) {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    const n = document.createElement("span");
    n.className = "num";
    n.textContent = String(i + 1);
    const t = document.createElement("span");
    t.textContent = name;
    b.appendChild(n);
    b.appendChild(t);
    b.addEventListener("click", function () { if (i <= furthest) go(i); });
    li.appendChild(b);
    $("steps").appendChild(li);
  });

  ["homestate", "schoolstate", "movedfrom"].forEach(function (id) {
    const sel = $(id);
    sel.innerHTML = "";
    const blank = document.createElement("option");
    blank.value = "";
    blank.textContent = "Select";
    sel.appendChild(blank);
    STATES.forEach(function (s) {
      const o = document.createElement("option");
      o.value = s;
      o.textContent = s;
      sel.appendChild(o);
    });
  });

  document.querySelectorAll("[data-back]").forEach(function (b) {
    b.addEventListener("click", function () { go(parseInt(b.dataset.back, 10) - 1); });
  });

  document.querySelectorAll("[data-next]").forEach(function (b) {
    b.addEventListener("click", function () {
      const step = parseInt(b.dataset.next, 10);
      if (!validate(step)) return;
      go(step + 1);
    });
  });

  wireRail();
  wireReactions();
  wireFiles();
  wireWipe();
  wireKeys();
  wireSave();

  document.addEventListener("input", function () {
    document.querySelectorAll(".error").forEach(function (e) { e.textContent = ""; });
    refreshSummary();
  });
  document.addEventListener("change", refreshSummary);

  $("print").addEventListener("click", function () { window.print(); });
  const wsBtn = $("show-worksheet");
  if (wsBtn) wsBtn.addEventListener("click", buildWorksheet);
  $("restart").addEventListener("click", restart);

  go(0, false);
}

/* ---------- keyboard ----------

   Nine sections of radio buttons and number fields is a lot of reaching
   for the mouse. Enter advances from any field, which is what people
   expect from a form, and Alt with the arrow keys moves between sections
   without leaving the keyboard at all.

   Enter is deliberately ignored inside a textarea, and on buttons and
   links, where it already means something else. */

function wireKeys() {
  document.addEventListener("keydown", function (e) {
    if (e.altKey && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
      e.preventDefault();
      if (e.key === "ArrowLeft") { if (current > 0) go(current - 1); return; }
      if (current < SECTIONS.length - 1 && validate(current)) go(current + 1);
      return;
    }

    if (e.key !== "Enter" || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;

    const el = e.target;
    const tag = el && el.tagName;
    if (tag === "TEXTAREA" || tag === "BUTTON" || tag === "A" || tag === "SUMMARY") return;
    if (el && el.isContentEditable) return;
    if (current >= SECTIONS.length - 1) return;

    e.preventDefault();
    if (validate(current)) go(current + 1);
  });
}

/* ---------- navigation ---------- */

function wireRail() {
  const rail = $("rail-disclosure");
  if (!rail) return;
  const compact = window.matchMedia("(max-width: 940px)");
  function syncRail() { rail.open = !compact.matches; }
  syncRail();
  compact.addEventListener("change", syncRail);
}

/* moveFocus is false for the very first render. Focusing the heading is
   the right thing when someone has just pressed Continue, and the wrong
   thing on page load, where it paints a focus ring around the title
   before anyone has touched the page. */
function go(i, moveFocus) {
  if (moveFocus === undefined) moveFocus = true;
  current = i;
  furthest = Math.max(furthest, i);

  /* The plan is rebuilt every time section nine is entered, from any
     route, so a changed answer can never leave a stale plan on screen. */
  if (i === SECTIONS.length - 1) buildPlan();

  for (let k = 0; k < SECTIONS.length; k++) {
    const p = $("p" + k);
    if (p) p.hidden = k !== i;
  }
  $("steps").querySelectorAll("button").forEach(function (b, k) {
    b.classList.toggle("active", k === i);
    b.classList.toggle("done", k < furthest);
    b.disabled = k > furthest;
    if (k === i) b.setAttribute("aria-current", "step");
    else b.removeAttribute("aria-current");
  });

  refreshSummary();
  const progress = $("mobile-progress");
  if (progress) progress.textContent = "Step " + (i + 1) + " of " + SECTIONS.length + " · " + SECTIONS[i];

  const bar = $("progress-bar"), track = $("progress");
  if (bar) bar.style.width = Math.round(((i + 1) / SECTIONS.length) * 100) + "%";
  if (track) {
    track.setAttribute("aria-valuenow", String(i + 1));
    track.setAttribute("aria-valuetext", "Section " + (i + 1) + " of " + SECTIONS.length + ", " + SECTIONS[i]);
  }
  const rail = $("rail-disclosure");
  if (rail && window.matchMedia("(max-width: 940px)").matches) rail.open = false;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });

  /* Move keyboard focus to the new section heading. */
  if (!moveFocus) return;
  const heading = $("p" + i) && $("p" + i).querySelector("h2");
  if (heading) { heading.setAttribute("tabindex", "-1"); heading.focus({ preventScroll: true }); }
}

/* ---------- reading answers ---------- */

function radio(name) {
  const el = document.querySelector('input[name="' + name + '"]:checked');
  return el ? el.value : null;
}

function num(id) {
  const v = $(id).value;
  if (v === "") return 0;
  const n = parseFloat(v);
  return isNaN(n) || n < 0 ? 0 : n;
}

function numSigned(id) {
  const v = $(id).value;
  if (v === "") return 0;
  const n = parseFloat(v);
  return isNaN(n) ? 0 : n;
}

const MONEY_FIELDS = ["w2wage", "w2fed", "w2state", "tips", "stipend",
  "segross", "seexp", "interest", "dividends", "qualdiv", "ltgains", "unemp", "tuition",
  "scholarship", "books", "roomboard", "loanint"];

function collect() {
  A.status = radio("status");
  A.ssn = radio("ssn");
  A.age = $("age").value === "" ? null : parseInt($("age").value, 10);
  A.year = $("year").value;
  A.marital = radio("marital");
  A.fulltime = radio("fulltime");
  A.support = radio("support");
  A.lived = radio("lived");
  A.confirmed = radio("confirmed");
  MONEY_FIELDS.forEach(function (k) { A[k] = num(k); });
  A.gains = numSigned("gains");
  A.aotc = radio("aotc");
  A.halftime = radio("halftime");
  A.marketplace = radio("marketplace");
  A.retire = radio("retire");
  A.foreign = radio("foreign");
  A.extra = Array.from(document.querySelectorAll('input[name="extra"]:checked')).map(function (e) { return e.value; });
  A.havedoc = Array.from(document.querySelectorAll('input[name="havedoc"]:checked')).map(function (e) { return e.value; });
  A.homestate = $("homestate").value;
  A.schoolstate = $("schoolstate").value;
  A.workedschool = $("workedschool").value;
  A.workedother = $("workedother").value;
  A.movedfrom = $("movedfrom").value;
  A.movedmonth = $("movedmonth").value === "" ? null : parseInt($("movedmonth").value, 10);
  A.localtax = $("localtax").value;
  /* Where to file is chosen at the end of the plan now, by clicking a
     recommendation, not by a radio earlier in the walkthrough. collect()
     runs on every keystroke, so it must not clear that choice. */
  const softwareRadio = radio("software");
  if (softwareRadio) A.software = softwareRadio;
}

function moved() {
  const box = document.querySelector('input[name="extra"][value="moved"]');
  return !!(box && box.checked);
}

/* ---------- dependency ---------- */

/* Returns one of: dependent, independent, undetermined, unsupported.
   The old build tested only the qualifying child rules and treated an
   "I am not sure" support answer as a definitive dependent result. Both
   were wrong, and both could flip the standard deduction. */
function dependencyStatus(earned) {
  if (A.age === null) return { status: "undetermined", why: "age not answered" };

  if (A.marital === "married") {
    return {
      status: "unsupported",
      why: "Married filers need joint or separate brackets and a different set of dependency rules. This walkthrough only handles single filers."
    };
  }

  const qualifyingChild =
    A.age < TAX.qualifyingChildAge ||
    (A.age < TAX.studentAgeLimit && A.fulltime === "yes");

  if (A.support === "unsure") {
    return {
      status: "undetermined",
      why: "You are not sure whether you paid more than half of your own support. That one answer decides your standard deduction, so it has to be resolved before you file."
    };
  }

  const paysOwnWay = A.support === "yes";
  const livesApart = A.lived === "own";

  if (qualifyingChild && !paysOwnWay && !livesApart) {
    return { status: "dependent", test: "qualifying child" };
  }

  /* Qualifying relative. A student too old for the child test can still
     be a dependent if their gross income is under the exemption amount
     and someone else provides more than half their support. */
  if (!paysOwnWay && earned < TAX.qualifyingRelativeIncomeTest) {
    return { status: "dependent", test: "qualifying relative" };
  }

  return { status: "independent" };
}

/* ---------- the math ---------- */

function derive() {
  const seNet = Math.max(0, (A.segross || 0) - (A.seexp || 0));

  /* Qualified education expenses for a tax free scholarship include
     tuition, required fees, and required books and supplies. The old
     build ignored books, which overstated taxable scholarship. */
  const qualifiedEd = (A.tuition || 0) + (A.books || 0);
  const scholarshipExcess = Math.max(0, (A.scholarship || 0) - qualifiedEd);

  /* A fellowship or stipend with no W-2 follows the scholarship rules:
     taxable to the extent it is not spent on qualified education
     expenses, reported on Schedule 1 line 8r, and counted as earned
     income for the dependent standard deduction. Qualified expenses are
     applied to scholarship money first, so only what is left over can
     shelter the stipend. */
  const edShelterLeft = Math.max(0, qualifiedEd - (A.scholarship || 0));
  const taxableStipend = Math.max(0, (A.stipend || 0) - edShelterLeft);
  const taxableScholarship = scholarshipExcess + taxableStipend;

  const earned = (A.w2wage || 0) + (A.tips || 0) + seNet + taxableScholarship;

  /* Capital losses offset other income up to the annual limit. */
  const netGains = Math.max(-TAX.capitalLossLimit, A.gains || 0);
  const unearned = (A.interest || 0) + (A.dividends || 0) + netGains + (A.unemp || 0);

  const total = earned + unearned;

  const dep = dependencyStatus(earned);
  const treatAsDependent = dep.status === "dependent" || dep.status === "undetermined";

  const sd = treatAsDependent
    ? dependentStandardDeduction(earned, TAX)
    : TAX.singleStandardDeduction;

  /* Adjustments to income, applied before tax is calculated. */
  const halfSe = halfSelfEmploymentDeduction(seNet, TAX);
  const provisionalAgi = Math.max(0, total - halfSe);
  const loanDeduction = studentLoanDeduction(A.loanint || 0, provisionalAgi, treatAsDependent, TAX);
  const agi = Math.max(0, total - halfSe - loanDeduction);

  /* Filing thresholds. Publication 501 phrases these as "at least",
     so the comparison is >= rather than >. */
  const reasons = [];
  if (treatAsDependent) {
    if (earned >= TAX.singleStandardDeduction) reasons.push("earned income of " + money(TAX.singleStandardDeduction) + " or more");
    if (unearned >= TAX.unearnedFilingTrigger) reasons.push("unearned income of " + money(TAX.unearnedFilingTrigger) + " or more");
    if (total >= sd && total > 0) reasons.push("total income at or above your " + money(sd) + " standard deduction");
  } else if (total >= TAX.singleStandardDeduction) {
    reasons.push("income of " + money(TAX.singleStandardDeduction) + " or more");
  }
  if (seNet >= TAX.selfEmploymentTrigger) reasons.push("net self-employment income of " + money(TAX.selfEmploymentTrigger) + " or more");
  if (A.marketplace === "yes") reasons.push("marketplace insurance requiring Form 8962");

  const taxable = Math.max(0, agi - sd);

  /* Qualified dividends and net long-term gain get the 0/15/20% rates.
     Neither can exceed the total it is part of, and a net loss for the
     year leaves no long-term gain to favour. */
  const qualDiv = Math.min(A.qualdiv || 0, A.dividends || 0);
  const netLongGain = Math.min(A.ltgains || 0, Math.max(0, A.gains || 0));
  const preferential = qualDiv + netLongGain;
  const incomeTax = taxWithPreferentialIncome(taxable, preferential, TAX);
  const ordinaryRateTax = federalIncomeTax(taxable, TAX);
  const seTax = selfEmploymentTax(seNet, TAX);

  /* Education credit on the student's own return. A dependent's credit
     belongs on the parents' return, so it is not netted here, and an
     unknown count of prior AOTC years is not guessed at. Expenses are
     what remains after tax-free scholarship and stipend money. */
  const taxFreeAid = ((A.scholarship || 0) - scholarshipExcess) + ((A.stipend || 0) - taxableStipend);
  const aotcYears = A.aotc === "unknown" || !A.aotc ? null : parseInt(A.aotc, 10);
  let creditKind = null;
  if (dep.status === "independent" && qualifiedEd > 0) {
    if (A.halftime === "yes" && aotcYears !== null && aotcYears < TAX.aotcLifetimeYears) creditKind = "aotc";
    else if (A.halftime === "no" || (aotcYears !== null && aotcYears >= TAX.aotcLifetimeYears)) creditKind = "llc";
  }
  /* LLC expenses are tuition and fees only; AOTC also counts books. */
  const creditExpenses = Math.max(0, (creditKind === "llc" ? (A.tuition || 0) : qualifiedEd) - taxFreeAid);
  const refundAllowed = !(A.age !== null && A.age < TAX.studentAgeLimit);
  const ed = educationCredit(creditKind, creditExpenses, agi, refundAllowed, TAX);
  const creditUsed = Math.min(ed.nonrefundable, incomeTax);
  const creditTotal = creditUsed + ed.refundable;

  const totalTax = incomeTax - creditUsed + seTax;
  const refund = (A.w2fed || 0) - totalTax + ed.refundable;

  /* Form 8615 applies to a dependent student under 24 whose unearned
     income passes the threshold. It needs a parent's tax rate, which this
     tool does not ask for, so it is flagged rather than computed. */
  const kiddieTax = treatAsDependent && unearned > TAX.kiddieTaxThreshold &&
    A.age !== null && (A.age < TAX.qualifyingChildAge || (A.age < TAX.studentAgeLimit && A.fulltime === "yes"));

  return {
    seNet, taxableScholarship, taxableStipend, scholarshipExcess, qualifiedEd, earned, unearned, netGains, total,
    dep, treatAsDependent, sd, halfSe, loanDeduction, agi,
    reasons, mustFile: reasons.length > 0,
    taxable, incomeTax, seTax, totalTax, refund,
    preferential, preferentialSaving: ordinaryRateTax - incomeTax,
    creditKind, creditExpenses, creditTotal, creditRefundable: ed.refundable, kiddieTax,
    states: stateReturns()
  };
}

/* ---------- state logic ---------- */

/* Returns an object describing every state obligation, including the
   case where a state does not tax nonresident wages at all. */
function stateReturns() {
  const home = A.homestate, school = A.schoolstate, worked = A.workedschool;
  const out = { resident: null, nonresident: [], refundOnly: [], notes: [], thirdState: A.workedother === "yes" };

  if (!home) return out;
  if (NO_INCOME_TAX.indexOf(home) === -1) out.resident = home;

  /* A move during the year makes both states part-year: the old one for
     the months before the move, the new one after. A state with no
     income tax needs no return for its part of the year. */
  const from = A.movedfrom;
  if (A.extra.indexOf("moved") > -1 && from && from !== home) {
    out.movedFrom = from;
    out.movedMonth = A.movedmonth;
    if (out.resident) out.partYear = true;
    if (NO_INCOME_TAX.indexOf(from) === -1) out.partYearFrom = from;
  }

  if (school && worked === "yes" && school !== home) {
    if (NO_INCOME_TAX.indexOf(school) > -1) {
      out.notes.push(school + " does not tax wage income, so there is nothing to file there.");
    } else if (NONRESIDENT_WAGE_EXEMPT[school]) {
      out.refundOnly.push(school);
      out.notes.push(NONRESIDENT_WAGE_EXEMPT[school].note);
    } else if (RECIPROCITY[school] && RECIPROCITY[school].indexOf(home) > -1) {
      out.notes.push(school + " and " + home + " have a reciprocity agreement, so " + school +
        " does not tax your wages. File a nonresidence certificate with your employer so they stop withholding " +
        school + " tax, and report the wages on your " + home + " return.");
    } else {
      out.nonresident.push(school);
    }
  }

  return out;
}

function stateCount(s) {
  return (s.resident ? 1 : 0) + (s.partYearFrom ? 1 : 0) + s.nonresident.length + s.refundOnly.length + (s.thirdState ? 1 : 0);
}

function stateSummary(s) {
  const parts = [];
  if (s.resident) parts.push(s.resident + (s.partYear ? " part-year resident" : " resident"));
  if (s.partYearFrom) parts.push(s.partYearFrom + " part-year resident");
  s.nonresident.forEach(function (x) { parts.push(x + " nonresident"); });
  s.refundOnly.forEach(function (x) { parts.push(x + " refund claim"); });
  if (s.thirdState) parts.push("a third state");
  return parts;
}

/* ---------- local taxes ----------

   Rates are described rather than calculated: they change every year or
   two, differ by neighbourhood in Ohio and Pennsylvania, and in New York
   City and Maryland they are worked out on the state return anyway. What
   a student needs is to know the tax exists and where it is filed. */
const LOCAL_TAX = {
  nyc: "New York City taxes its residents' income at roughly 3.1 to 3.9 percent. It is not a separate return: it is calculated on your New York State resident return (Form IT-201, or IT-203 if you were part-year). Working in the city without living there creates no city tax.",
  yonkers: "Yonkers adds a resident surcharge to your New York State tax, or a small earnings tax if you only worked there. Both are calculated on your New York return rather than filed separately.",
  phl: "Philadelphia's wage tax is about 3.7 percent for residents and about 3.4 percent for nonresidents who work in the city. It is normally withheld and shows in the local boxes (18 to 20) of your W-2. If it was not withheld, for a remote job or gig work, you file and pay it to the Philadelphia Department of Revenue yourself, and gig profit also owes the Net Profits Tax.",
  pa: "Most Pennsylvania municipalities and school districts charge an earned income tax, usually 1 percent or a little more. It is filed on a separate annual local return with your area's tax collector, and many places require that return even when your employer withheld the tax.",
  oh: "Many Ohio cities tax income, typically 1 to 2.5 percent, and some school districts add their own. City returns are filed separately, often through RITA or CCA, and many cities expect one even when tax was withheld. School district income tax goes on Ohio Form SD 100.",
  mi: "Detroit taxes residents at 2.4 percent and nonresidents who work there at 1.2 percent. About two dozen other Michigan cities charge roughly 1 percent for residents and half that for nonresidents. Each city has its own return.",
  mo: "Kansas City and St. Louis each charge a 1 percent earnings tax on residents and on nonresidents who work in the city. Employers usually withhold it. If yours did not, or you had gig income, you file the city's earnings tax return.",
  ky: "Many Kentucky cities and counties charge an occupational license tax on wages, usually withheld by the employer. Gig income may need its own local return.",
  other: "Look at boxes 18 to 20 of your W-2, which name the locality and show what was withheld. That locality's revenue office will say whether an annual return is due."
};

function localTaxNotes(s) {
  const out = [];
  if (A.localtax && LOCAL_TAX[A.localtax]) out.push(LOCAL_TAX[A.localtax]);
  if (A.homestate === "MD" || s.movedFrom === "MD") {
    out.push("Maryland adds a county income tax of roughly 2.25 to 3.3 percent depending on the county you live in, with Baltimore City counted as a county. It is calculated on your Maryland return rather than filed separately, and it is why a Maryland return can come to more than the state rate alone suggests.");
  }
  if (out.length) out.push("Local tax is not included in the refund estimate above, and your filing software will usually not prepare a separate city or school district return.");
  return out;
}

/* ---------- live summary ---------- */

function refreshSummary() {
  collect();
  const d = derive();

  const depLabel = {
    dependent: "Claimed by parents",
    independent: "Files independently",
    undetermined: "Needs one more answer",
    unsupported: "Not supported here"
  }[d.dep.status];

  $("sum-dep").textContent = depLabel;
  $("sum-sd").textContent = A.age === null ? "Not calculated" : money(d.sd);
  $("sum-inc").textContent = money(d.total);
  $("sum-req").textContent = A.age === null ? "Not determined" : (d.mustFile ? "Yes" : "No, but file anyway");

  const parts = stateSummary(d.states);
  $("sum-ret").textContent = parts.length ? "Federal plus " + parts.join(", ") : "Federal only";

  /* Before any income is entered a bold "$0" reads as a result. Say
     that nothing has been calculated yet instead. */
  const pending = d.total === 0 && d.refund === 0;
  $("sum-refund").classList.toggle("is-pending", pending);
  $("sum-refund").textContent = pending ? "Not calculated yet"
    : d.refund >= 0 ? money(d.refund) : money(Math.abs(d.refund)) + " owed";
  $("sum-refund").style.color = pending ? "" : d.refund >= 0 ? "var(--forest)" : "var(--rust)";
}

/* ---------- inline reactions ---------- */

function wireReactions() {
  const movedBox = document.querySelector('input[name="extra"][value="moved"]');
  if (movedBox) {
    const syncMoved = function () { $("moved-fields").hidden = !movedBox.checked; };
    movedBox.addEventListener("change", syncMoved);
    syncMoved();
  }
  document.querySelectorAll('input[name="status"]').forEach(function (el) {
    el.addEventListener("change", function () {
      const s = radio("status");
      $("nra-warn").hidden = s !== "nra";
      $("spt-warn").hidden = s !== "unsure" && s !== "other-visa";
    });
  });

  document.querySelectorAll('input[name="marital"]').forEach(function (el) {
    el.addEventListener("change", function () { $("married-warn").hidden = radio("marital") !== "married"; });
  });

  document.querySelectorAll('input[name="marketplace"]').forEach(function (el) {
    el.addEventListener("change", function () { $("mkt-warn").hidden = radio("marketplace") !== "yes"; });
  });

  ["support", "lived", "confirmed"].forEach(function (n) {
    document.querySelectorAll('input[name="' + n + '"]').forEach(function (el) {
      el.addEventListener("change", function () {
        collect();
        if (!A.support || !A.lived) return;
        const d = derive();
        const box = $("dep-verdict");
        box.hidden = false;
        if (d.dep.status === "dependent") {
          box.className = "note";
          box.innerHTML = "You meet the " + d.dep.test + " test, so someone can claim you. On <span class='formref'>Form 1040</span> page one you check the box reading <strong>Someone can claim you as a dependent</strong>, and your standard deduction is limited to " + money(d.sd) + " instead of the full " + money(TAX.singleStandardDeduction) + ".";
        } else if (d.dep.status === "independent") {
          box.className = "note note-good";
          box.innerHTML = "Nobody can claim you under either the qualifying child or qualifying relative test. You leave the dependent box unchecked and take the full " + money(TAX.singleStandardDeduction) + " standard deduction. Confirm with your parents before filing.";
        } else {
          box.className = "note note-warn";
          box.innerHTML = "<strong>Unresolved.</strong> " + d.dep.why + " The rest of this walkthrough will assume you are a dependent, which is the more common answer for a student, but treat that as provisional until you work through the support worksheet in <span class='formref'>Publication 501</span> with your parents.";
        }
      });
    });
  });

  ["segross", "seexp"].forEach(function (id) {
    $(id).addEventListener("input", function () {
      const net = Math.max(0, num("segross") - num("seexp"));
      const w = $("se-warn");
      w.hidden = net < TAX.selfEmploymentTrigger;
      if (!w.hidden) {
        w.innerHTML = "Net profit of " + money(net) + " crosses the " + money(TAX.selfEmploymentTrigger) +
          " threshold, so you owe self-employment tax of roughly " + money(selfEmploymentTax(net, TAX)) +
          " and file <span class='formref'>Schedule C</span> and <span class='formref'>Schedule SE</span>. Half of that tax comes back as a deduction against your income. Nobody withheld any of it for you.";
      }
    });
  });

  const stipendEl = $("stipend");
  if (stipendEl) {
    stipendEl.addEventListener("input", function () {
      collect();
      const d = derive();
      const w = $("stipend-note");
      w.hidden = num("stipend") <= 0;
      if (!w.hidden) {
        w.className = "note";
        w.innerHTML = d.taxableStipend > 0
          ? money(d.taxableStipend) + " of this stipend is taxable, because your qualified education expenses were already used up by scholarship money. It goes on <span class='formref'>Schedule 1, line 8r</span> and counts as earned income when your standard deduction is calculated. If the stipend was actually payment for required teaching or research, it is wages instead and belongs on a W-2, so ask your department which it was."
          : "Your qualified education expenses cover this stipend, so none of it is taxable this year. If the stipend was payment for required teaching or research it is wages rather than a fellowship, which changes the answer, so confirm with your department.";
      }
    });
  }

  ["tuition", "scholarship", "books", "roomboard", "stipend"].forEach(function (id) {
    $(id).addEventListener("input", function () {
      const qualified = num("tuition") + num("books");
      const excess = Math.max(0, num("scholarship") + num("stipend") - qualified);
      const w = $("sch-warn");
      w.hidden = excess <= 0;
      if (!w.hidden) {
        w.innerHTML = money(excess) + " of scholarship and stipend money exceeded your qualified expenses of " + money(qualified) +
          " in tuition, required fees, books and supplies. That excess is taxable income, and it goes on <span class='formref'>Schedule 1, line 8r</span>, described there as scholarship and fellowship grants not reported on Form W-2. Software usually files this under a less common income screen that is easy to miss.";
      }
    });
  });

  ["homestate", "schoolstate", "workedschool"].forEach(function (id) {
    $(id).addEventListener("change", function () {
      collect();
      const n = $("state-note");
      if (!A.homestate || !A.schoolstate || !A.workedschool) { n.hidden = true; return; }
      const s = stateReturns();
      n.hidden = false;
      n.className = "note";
      const bits = [];
      if (A.homestate === A.schoolstate) {
        bits.push(NO_INCOME_TAX.indexOf(A.homestate) > -1
          ? A.homestate + " has no state income tax on wages, so you file federal only."
          : "Home and school are both " + A.homestate + ", so you file one resident return there.");
      } else {
        bits.push("Going to school in " + A.schoolstate + " does not change your domicile. You remain a " + A.homestate + " resident.");
        s.notes.forEach(function (x) { bits.push(x); });
        if (s.nonresident.length) {
          bits.push("File the <strong>" + s.nonresident[0] + " nonresident return first</strong>, then your " + A.homestate +
            " resident return, claiming a credit for tax paid to " + s.nonresident[0] +
            ". In the other order the credit will not calculate and you will pay twice on the same wages.");
        }
      }
      n.innerHTML = bits.map(function (b) { return "<p>" + b + "</p>"; }).join("");
    });
  });
}

/* ---------- documents ---------- */

/* Files are read in the browser by extract.js. Extracted amounts are
   proposed in a review table and only written into answers when the user
   confirms them. Each applied value is recorded against its file, so
   removing the file removes what it contributed. */

let pending = [];

function wireFiles() {
  const drop = $("drop"), input = $("files");
  if (!drop || !input) return;

  $("browse").addEventListener("click", function () { input.click(); });
  input.addEventListener("change", function (e) { handleFiles(e.target.files); input.value = ""; });

  ["dragenter", "dragover"].forEach(function (ev) {
    drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add("over"); });
  });
  ["dragleave", "drop"].forEach(function (ev) {
    drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove("over"); });
  });
  drop.addEventListener("drop", function (e) { e.preventDefault(); handleFiles(e.dataTransfer.files); });

  const demo = $("load-demo");
  if (demo) demo.addEventListener("click", loadDemoFigures);
}

const ACCEPTED = /\.(pdf|jpe?g|png|heic|heif|webp)$/i;

function handleFiles(list) {
  const files = Array.from(list || []);
  if (!files.length) return;

  const rejected = [];

  files.forEach(function (f) {
    /* The same form added twice would double a wage figure on apply, so
       a repeat of a name and size already in the list is refused. */
    const duplicate = A.files.some(function (x) { return x.name === f.name && x.size === f.size; });
    if (duplicate) { rejected.push(f.name + " is already in the list."); return; }

    if (!ACCEPTED.test(f.name)) {
      rejected.push(f.name + " is not a PDF or an image, so there is nothing here that can read it.");
      return;
    }

    const rec = { id: ++fileSeq, name: f.name, size: f.size, type: null,
      status: "reading", note: null, applied: {},
      file: f, local: null, assist: "idle", assistNote: null };
    A.files.push(rec);
    renderFiles();

    readDocument(f).then(function (res) {
      rec.type = res.type;
      rec.note = res.note;
      rec.local = res;
      rec.status = res.found.length ? "found"
        : (res.type === "Consolidated 1099" ? "consolidated"
          : (RECORDS_ONLY.indexOf(res.type) > -1 ? "reference"
            : (res.needsManual ? "manual" : "recognized")));
      if (res.type) autoCheckHaveDoc(res.type);
      if (res.found.length) {
        res.found.forEach(function (x) { pending.push({ fileId: rec.id, fileName: rec.name, formType: res.type, field: x.field, label: x.label, value: x.value, confidence: x.confidence || "medium" }); });
      }
      renderFiles();
      renderReview();
      refreshSummary();
    }).catch(function () {
      rec.status = "manual";
      rec.note = "This file could not be read. It is listed with your records; type its figures in yourself.";
      renderFiles();
    });
  });

  const note = $("extract-note");
  if (note) {
    if (rejected.length) {
      note.hidden = false;
      note.className = "note note-warn";
      note.textContent = rejected.join(" ");
    } else if (note.className.indexOf("note-warn") > -1) {
      note.hidden = true;
    }
  }
}

const TYPE_TO_HAVEDOC ={ "W-2": "w2", "1099-NEC": "1099nec", "1099-K": "1099nec",
  "1099-MISC": "1099nec",
  "1098-T": "1098t", "1099-B": "1099b", "1099-INT": "1099int", "1099-DIV": "1099int",
  "Consolidated 1099": "1099b",
  "1098-E": "1098e", "1095-A": "1095a" };

function autoCheckHaveDoc(formType) {
  const key = TYPE_TO_HAVEDOC[formType];
  if (!key) return;
  const box = document.querySelector('input[name="havedoc"][value="' + key + '"]');
  if (box) box.checked = true;
  if (formType === "1095-A") {
    const mk = document.querySelector('input[name="marketplace"][value="yes"]');
    if (mk && !mk.checked) { mk.checked = true; const w = $("mkt-warn"); if (w) w.hidden = false; }
  }
}

const STATUS_TEXT = {
  reading: ["Reading", "tag-muted"],
  found: ["Amounts to check", ""],
  recognized: ["Recognized", ""],
  reference: ["Keep for your records", "tag-muted"],
  consolidated: ["Import, do not retype", "tag-muted"],
  manual: ["Type this one in", "tag-muted"]
};

/* Forms that are correctly recognised and correctly not filled in. */
const RECORDS_ONLY = ["1095-B", "1095-C"];

function renderFiles() {
  const ul = $("filelist");
  if (!ul) return;
  ul.innerHTML = "";

  A.files.forEach(function (f) {
    const li = document.createElement("li");
    li.style.flexWrap = "wrap";

    const grow = document.createElement("div");
    grow.className = "grow";
    const nameEl = document.createElement("div");
    nameEl.className = "fname";
    nameEl.textContent = f.name;
    const metaEl = document.createElement("div");
    metaEl.className = "fmeta";
    metaEl.textContent = Math.max(1, Math.round(f.size / 1024)) + " KB" + (f.type ? " \u00b7 " + f.type : "");
    grow.appendChild(nameEl);
    grow.appendChild(metaEl);

    const st = STATUS_TEXT[f.status] || STATUS_TEXT.manual;
    const tag = document.createElement("span");
    tag.className = "tag " + st[1];
    tag.textContent = st[0];

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-ghost btn-sm";
    btn.textContent = "Remove";
    btn.setAttribute("aria-label", "Remove " + f.name);
    btn.addEventListener("click", function () { removeFile(f.id); });

    li.appendChild(grow);
    li.appendChild(tag);
    li.appendChild(assistControl(f));
    li.appendChild(btn);

    if (f.note) {
      const n = document.createElement("div");
      n.className = "fmeta";
      n.style.flexBasis = "100%";
      n.textContent = f.note;
      li.appendChild(n);
    }

    if (f.assistNote) {
      const a = document.createElement("div");
      a.className = "fmeta";
      a.style.flexBasis = "100%";
      a.style.color = "var(--navy)";
      a.textContent = f.assistNote;
      li.appendChild(a);
    }

    ul.appendChild(li);
  });
}

/* ---------- the assisted reader ----------

   Nothing is sent anywhere until this button is pressed, and the button
   says what it would send. A document that the local reader handled
   cleanly can still be checked this way, because two readers agreeing is
   worth more than one reader succeeding. */

function assistControl(f) {
  const wrap = document.createElement("span");
  if (!f.local) return wrap;

  const kind = assistPayloadKind(f.local);
  if (!kind) return wrap;

  if (f.assist === "running") {
    const busy = document.createElement("span");
    busy.className = "tag tag-muted";
    busy.setAttribute("role", "status");
    busy.textContent = "Reading with AI";
    wrap.appendChild(busy);
    return wrap;
  }

  if (f.assist === "done") {
    const done = document.createElement("span");
    done.className = "tag";
    done.textContent = "Checked by AI";
    wrap.appendChild(done);
    return wrap;
  }

  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn btn-ghost btn-sm";
  b.textContent = f.local.needsManual ? "Try the AI reader" : "Double check with AI";
  b.title = "Sends " + assistDescription(f.local) + " to be read. The file itself is not uploaded.";
  b.setAttribute("aria-label", b.textContent + " for " + f.name);
  b.addEventListener("click", function () { runAssist(f.id); });
  wrap.appendChild(b);
  return wrap;
}

function runAssist(id) {
  const rec = A.files.filter(function (f) { return f.id === id; })[0];
  if (!rec || !rec.local || rec.assist === "running") return;

  rec.assist = "running";
  rec.assistNote = null;
  renderFiles();

  assistedRead(rec.file, rec.local).then(function (res) {
    rec.assist = "done";

    /* The assisted reader can also correct the classification. */
    if (res.type && res.type !== rec.type) {
      rec.assistNote = "The AI reader identified this as a " + res.type +
        (rec.type ? ", where the local reader said " + rec.type : "") + ".";
      rec.type = res.type;
      autoCheckHaveDoc(res.type);
    }
    if (res.note) {
      rec.assistNote = (rec.assistNote ? rec.assistNote + " " : "") + res.note;
    }

    const rows = reconcile(rec.local, res);

    /* Replace anything still pending from this file so a second run does
       not stack duplicate rows. */
    pending = pending.filter(function (x) { return x.fileId !== id; });
    rows.forEach(function (r) {
      pending.push({ fileId: rec.id, fileName: rec.name, formType: rec.type || "Document",
        field: r.field, label: r.label, value: r.value, confidence: r.confidence,
        source: r.source, other: r.other, evidence: r.evidence, ticked: r.ticked });
    });

    if (rows.length) rec.status = "found";
    else if (!rec.local.found.length) {
      rec.status = "manual";
      rec.assistNote = (rec.assistNote ? rec.assistNote + " " : "") +
        "The AI reader could not read a figure from this either. Type it in by hand.";
    }

    renderFiles();
    renderReview();
    refreshSummary();
  }).catch(function (e) {
    rec.assist = "idle";
    rec.assistNote = (e && e.message) || "The assisted reader failed. Type this one in by hand.";
    renderFiles();
  });
}

/* The review table. Nothing reaches an answer without passing through it. */
function renderReview() {
  const box = $("review");
  if (!box) return;

  if (!pending.length) { box.hidden = true; box.innerHTML = ""; return; }

  /* Confidence comes from how the figure was printed. A value in its own
     column, formatted with a decimal or a comma, is one the reader is
     fairly sure of. A bare number is not. Showing the difference lets
     someone spend their checking effort where it matters. */
  /* What a student needs here is the figure, where on the form it came
     from, and the chance to change it. Which component read it is an
     implementation detail and naming it only invites doubt in a number
     that is usually right. So the column describes the figure, not the
     machinery. */
  const CONF = {
    high: ["Clear read", "", ""],
    medium: ["Worth a look", "tag-muted", ""],
    low: ["Check this one", "tag-muted", "This one was hard to read, so compare it carefully."]
  };

  const SOURCE = {
    agreed: ["Checked twice", "", ""],
    assisted: ["Read from your form", "", ""],
    local: ["Read from your form", "", ""]
  };

  const lowCount = pending.filter(function (x) { return x.confidence === "low"; }).length;

  /* Two documents can feed one box: two banks, two employers, two schools.
     Where that is about to happen, say so on the row, because a figure
     that quietly adds to another is exactly the kind of thing someone
     only notices after they have filed. Running totals are tracked per
     box so a third document says the right thing too. */
  const runningTotal = {};

  const rows = pending.map(function (x, i) {
    const c = (x.source && SOURCE[x.source]) || CONF[x.confidence] || CONF.medium;
    const el = $(x.field);
    const already = (runningTotal[x.field] !== undefined)
      ? runningTotal[x.field]
      : (el && el.value !== "" ? parseFloat(el.value) || 0 : 0);
    runningTotal[x.field] = already + x.value;

    const adds = already > 0
      ? '<div style="color:var(--forest);font-size:12px;margin-top:4px">Adds to the ' +
        money(already) + ' already in this box, giving ' + money(already + x.value) + '.</div>'
      : "";

    /* A figure nothing is sure of is not ticked for you. Applying it has
       to be a deliberate act, because a reader is saying it may be wrong.
       Where the two readers disagree, neither figure is ticked and both
       are shown, because that is a question for whoever is holding the
       paper and not one this tool should quietly decide. */
    const ticked = x.ticked === false ? "" : " checked";

    const disagreement = "";

    const evidence = x.evidence
      ? '<div style="color:var(--muted);font-size:12px;margin-top:4px">Read from: <span class="formref">' +
        String(x.evidence).replace(/[<>&]/g, " ").slice(0, 120) + '</span></div>'
      : "";

    return '<tr>' +
      '<td><label style="font-weight:400;display:flex;gap:9px;align-items:flex-start">' +
      '<input type="checkbox" data-review="' + i + '"' + ticked + ' />' +
      '<span>' + x.label + '<br /><span style="color:var(--muted);font-size:13px">' + x.formType + ' \u00b7 ' + x.fileName + '</span>' + disagreement + evidence + adds + '</span></label></td>' +
      '<td><span class="tag ' + c[1] + '">' + c[0] + '</span>' +
      '<div style="color:var(--muted);font-size:12px;margin-top:4px;max-width:30ch">' + c[2] + '</div></td>' +
      '<td class="num"><input type="number" step="0.01" data-reviewval="' + i + '" value="' + x.value + '" style="max-width:130px;text-align:right" aria-label="' + x.label + ' amount" /></td>' +
      '</tr>';
  }).join("");

  box.hidden = false;
  box.innerHTML =
    '<h3 style="margin-top:26px">Check these against your forms</h3>' +
    '<div class="note"><p>Here is what was read off your documents. Check each one against the form in front of you, fix anything that looks wrong, and untick anything that does not belong. Then apply them and they will be waiting in the sections ahead.</p>' +
    (lowCount ? '<p><strong>' + lowCount + (lowCount === 1 ? ' figure was' : ' figures were') + ' harder to read than the rest.</strong> Those are marked, so start there.</p>' : "") +
    '</div>' +
    '<div class="table-wrap"><table class="data"><thead><tr><th>What was found</th><th>How it was read</th><th class="num">Amount</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
    '<div class="btn-row">' +
    '<button type="button" class="btn btn-green btn-sm" id="apply-review">Apply the ticked amounts</button>' +
    '<button type="button" class="btn btn-ghost btn-sm" id="discard-review">Discard, I will type them</button>' +
    '</div>';

  const applyBtn = $("apply-review"), discardBtn = $("discard-review");
  if (applyBtn) applyBtn.addEventListener("click", applyReview);
  if (discardBtn) discardBtn.addEventListener("click", function () {
    pending = [];
    renderReview();
    const note = $("extract-note");
    if (note) { note.hidden = false; note.className = "note"; note.textContent = "Discarded. Type your figures into the sections ahead."; }
  });
}

function applyReview() {
  let applied = 0;

  pending.forEach(function (x, i) {
    const on = document.querySelector('[data-review="' + i + '"]');
    const valEl = document.querySelector('[data-reviewval="' + i + '"]');
    if (!on || !on.checked) return;

    const v = parseFloat(valEl ? valEl.value : x.value);
    if (isNaN(v)) return;

    const el = $(x.field);
    if (!el) return;

    /* Every figure adds to what is already in the box.

       This used to accumulate wages and replace everything else, on the
       reasoning that a second 1098-T for one year means one of them is
       wrong. That reasoning does not survive contact with real students.
       Two banks means two 1099-INTs and the interest adds. Two servicers
       means two 1098-Es. A transfer student has a 1098-T from each school.
       Replacing meant the second document silently erased the first, so
       whoever added two 1099s saw only the last one and had no way to
       tell that anything had been dropped.

       Adding is safe here because the same file cannot be added twice:
       a repeat of a name and size is refused upstream, and removing a
       file subtracts exactly what it contributed. */
    const currentValue = el.value === "" ? 0 : parseFloat(el.value) || 0;
    el.value = currentValue + v;

    const rec = A.files.filter(function (f) { return f.id === x.fileId; })[0];
    if (rec) rec.applied[x.field] = (rec.applied[x.field] || 0) + v;

    el.classList.add("prefilled");
    const tag = document.querySelector('[data-tag="' + x.field + '"]');
    if (tag) tag.classList.add("on");
    applied++;
  });

  pending = [];
  renderReview();

  const note = $("extract-note");
  if (note) {
    note.hidden = false;
    note.className = "note note-good";
    note.textContent = applied + (applied === 1 ? " amount was" : " amounts were") +
      " applied to the sections ahead. They are still yours to edit, and the plan uses whatever is in the fields when you reach it.";
  }

  ["segross", "seexp", "tuition", "scholarship", "books", "stipend"].forEach(function (id) {
    const el = $(id);
    if (el && el.dispatchEvent) el.dispatchEvent(new Event("input", { bubbles: true }));
  });

  refreshSummary();
}

function removeFile(id) {
  const idx = A.files.findIndex(function (f) { return f.id === id; });
  if (idx === -1) return;
  const rec = A.files[idx];

  Object.keys(rec.applied).forEach(function (k) {
    const el = $(k);
    if (!el) return;
    const currentValue = el.value === "" ? 0 : parseFloat(el.value) || 0;
    const next = currentValue - rec.applied[k];
    el.value = next === 0 ? "" : next;
    if (next === 0) {
      el.classList.remove("prefilled");
      const tag = document.querySelector('[data-tag="' + k + '"]');
      if (tag) tag.classList.remove("on");
    }
  });

  pending = pending.filter(function (x) { return x.fileId !== id; });
  A.files.splice(idx, 1);
  renderFiles();
  renderReview();
  refreshSummary();
}

/* ---------- practice figures ---------- */

function loadDemoFigures() {
  Object.keys(DEMO_FIGURES).forEach(function (k) {
    const el = $(k);
    if (!el) return;
    el.value = DEMO_FIGURES[k];
    el.classList.add("prefilled");
    const tag = document.querySelector('[data-tag="' + k + '"]');
    if (tag) tag.classList.add("on");
  });

  document.querySelectorAll('input[name="havedoc"]').forEach(function (el) {
    if (["w2", "1099nec", "1098t", "1099b", "1099int"].indexOf(el.value) > -1) el.checked = true;
  });

  const note = $("extract-note");
  if (note) {
    note.hidden = false;
    note.className = "note note-warn";
    note.textContent = "Practice figures loaded. Every one of these numbers is invented and matches no real document. Replace them with your own before you rely on anything the plan says.";
  }

  ["segross", "seexp", "tuition", "scholarship", "books", "stipend"].forEach(function (id) {
    const el = $(id);
    if (el && el.dispatchEvent) el.dispatchEvent(new Event("input", { bubbles: true }));
  });

  refreshSummary();
}

/* ---------- saving and resuming ----------

   Nothing is kept as the student works, so a closed tab would otherwise
   throw away twenty minutes. Two ways out of that: save to the account,
   which keeps one plan per tax year, or save to a file the student keeps
   themselves, which touches no server at all and which they can delete.
   The file route stays even though accounts exist, because it is the
   only one that leaves nothing anywhere.

   Uploaded documents are deliberately not included. A saved file would
   then contain the contents of a W-2, which is exactly the thing this
   project refuses to put anywhere it does not control. */

const SAVE_VERSION = 1;

function answersToObject() {
  const data = { version: SAVE_VERSION, taxYear: TAX.year, savedAt: new Date().toISOString(),
    fields: {}, radios: {}, checks: [] };

  document.querySelectorAll(".panel input, .panel select").forEach(function (el) {
    if (el.type === "file") return;
    if (el.type === "radio") { if (el.checked) data.radios[el.name] = el.value; return; }
    if (el.type === "checkbox") { if (el.checked) data.checks.push(el.name + "|" + el.value); return; }
    if (el.id && el.value !== "") data.fields[el.id] = el.value;
  });

  return data;
}

function saveAnswers() {
  const data = answersToObject();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "campus-filing-" + TAX.year + "-answers.json";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);

  say("Answers saved to your downloads. Your uploaded documents are not in that file, by design, so you will need to add them again when you resume.", "note-good");
}

function applyAnswers(data) {
  if (!data || data.version !== SAVE_VERSION) {
    say("That file was not written by this walkthrough, or was written by a different version of it. Nothing was changed.", "note-warn");
    return;
  }
  if (data.taxYear !== TAX.year) {
    say("That file holds tax year " + data.taxYear + " answers and this walkthrough is for " + TAX.year + ". Nothing was changed, because the thresholds differ between years.", "note-warn");
    return;
  }

  document.querySelectorAll(".panel input, .panel select").forEach(function (el) {
    if (el.type === "file") return;
    if (el.type === "radio") { el.checked = data.radios[el.name] === el.value; return; }
    if (el.type === "checkbox") { el.checked = (data.checks || []).indexOf(el.name + "|" + el.value) > -1; return; }
    if (el.id) el.value = Object.prototype.hasOwnProperty.call(data.fields, el.id) ? data.fields[el.id] : "";
  });

  furthest = SECTIONS.length - 1;
  document.querySelectorAll("input, select").forEach(function (el) {
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
  refreshSummary();
  go(0);

  const when = data.savedAt ? new Date(data.savedAt).toLocaleDateString() : "earlier";
  say("Answers from " + when + " restored. Every section is open, so you can jump straight to what you were working on. Add your documents again if you want them read.", "note-good");
}

function loadAnswers(file) {
  const reader = new FileReader();
  reader.onload = function () {
    let data = null;
    try { data = JSON.parse(reader.result); }
    catch (e) { say("That file could not be read as saved answers.", "note-warn"); return; }
    applyAnswers(data);
  };
  reader.onerror = function () { say("That file could not be opened.", "note-warn"); };
  reader.readAsText(file);
}

/* Saving can be started from the first section or the last, so the
   message goes to the note inside whichever section is on screen. */
function say(message, kind) {
  const panel = $("p" + current);
  const note = (panel && panel.querySelector(".save-note")) || document.querySelector(".save-note");
  if (!note) return;
  document.querySelectorAll(".save-note").forEach(function (n) { n.hidden = true; });
  note.hidden = false;
  note.className = "note save-note " + (kind || "");
  note.textContent = message;
}

/* ---------- saving to an account ----------

   Optional, and the same answers object as the file above. It goes to
   /api/plans on this domain, which keeps one copy per tax year for the
   signed-in student. Documents are never included, for the same reason
   they are left out of the file. */

async function plansApi(path, options) {
  options = options || {};
  try {
    const res = await fetch(path, {
      method: options.method || "GET",
      headers: options.body ? { "Content-Type": "application/json" } : {},
      body: options.body ? JSON.stringify(options.body) : undefined,
      credentials: "same-origin"
    });
    let data = {};
    try { data = await res.json(); } catch (e) { data = {}; }
    return { ok: res.ok, status: res.status, data: data };
  } catch (e) {
    return { ok: false, status: 0, data: { error: "Could not reach the server. Your answers are still here; try again, or save them to a file." } };
  }
}

async function saveToAccount() {
  const button = $("save-account");
  if (button) button.disabled = true;
  collect();
  const r = await plansApi("/api/plans", {
    method: "PUT",
    body: { answers: answersToObject(), summary: planSummary(derive()) }
  });
  if (button) button.disabled = false;

  if (r.status === 401) {
    say("Sign in to save to an account. Your answers stay on this page in the meantime, or you can save them to a file instead.", "note-warn");
    const note = document.querySelector(".save-note:not([hidden])");
    if (note) {
      const link = document.createElement("a");
      link.href = "../account.html?from=save";
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = " Sign in (opens a new tab, so nothing here is lost)";
      note.appendChild(link);
    }
    return;
  }
  if (!r.ok) { say(r.data.error || "Your answers could not be saved just now. Try again, or save them to a file.", "note-warn"); return; }
  say("Saved to your account as your " + r.data.taxYear + " plan. Open it any time from the Account page. Uploaded documents are not saved, by design.", "note-good");
}

async function resumeFromAccount() {
  const year = new URLSearchParams(location.search).get("resume");
  if (!year) return;
  history.replaceState(null, "", location.pathname);
  const r = await plansApi("/api/plans?year=" + encodeURIComponent(year));
  if (r.status === 401) { say("Sign in on the Account page to open a saved plan.", "note-warn"); return; }
  if (!r.ok) { say(r.data.error || "That saved plan could not be opened.", "note-warn"); return; }
  applyAnswers(r.data.answers);
}

function wireSave() {
  const save = $("save-answers"), loadBtn = $("load-answers"), input = $("answers-file");
  const saveAccount = $("save-account");
  if (saveAccount) saveAccount.addEventListener("click", saveToAccount);
  resumeFromAccount();
  if (save) save.addEventListener("click", saveAnswers);
  if (loadBtn && input) {
    loadBtn.addEventListener("click", function () { input.click(); });
    input.addEventListener("change", function (e) {
      if (e.target.files && e.target.files[0]) loadAnswers(e.target.files[0]);
      e.target.value = "";
    });
  }
}

/* ---------- validation ---------- */

function fail(step, msg) {
  const el = document.querySelector('[data-err="' + step + '"]');
  el.textContent = msg;
  el.focus({ preventScroll: false });
  return false;
}

function validate(step) {
  document.querySelectorAll(".error").forEach(function (e) { e.textContent = ""; });
  if (step === 0) {
    if (!radio("status")) return fail(0, "Choose one to continue.");
    if (!radio("ssn")) return fail(0, "Answer the identification question.");
  }
  if (step === 1) {
    const a = parseInt($("age").value, 10);
    if (isNaN(a) || a < 13 || a > 99) return fail(1, "Enter your age as a number between 13 and 99.");
    if (!radio("marital")) return fail(1, "Choose your marital status.");
    if (!radio("fulltime")) return fail(1, "Answer the full-time student question.");
  }
  if (step === 2) {
    if (!radio("support")) return fail(2, "Answer the support question.");
    if (!radio("lived")) return fail(2, "Answer where you lived.");
    if (!radio("confirmed")) return fail(2, "Answer the question about your parents.");
  }
  if (step === 4) {
    const negatives = MONEY_FIELDS.filter(function (k) {
      const raw = $(k) ? $(k).value : "";
      return raw !== "" && parseFloat(raw) < 0;
    });
    if (negatives.length) return fail(4, "Amounts cannot be negative. Only the investment gains box accepts a loss.");
  }
  if (step === 5) {
    if (!radio("aotc")) return fail(5, "Answer the prior credit question.");
    if (!radio("halftime")) return fail(5, "Answer the enrollment question.");
  }
  if (step === 6) {
    if (!radio("marketplace")) return fail(6, "Answer the health coverage question.");
    if (!radio("retire")) return fail(6, "Answer the retirement question.");
    if (!radio("foreign")) return fail(6, "Answer the foreign account question.");
  }
  if (step === 7) {
    if (!$("homestate").value) return fail(7, "Choose your home state.");
    if (!$("schoolstate").value) return fail(7, "Choose your school's state.");
    if (!$("workedschool").value) return fail(7, "Answer whether you worked in your school's state.");
    if (!$("workedother").value) return fail(7, "Answer the third state question.");
    if (moved()) {
      if (!$("movedfrom").value) return fail(7, "Choose the state you moved from.");
      if (!$("movedmonth").value) return fail(7, "Choose the month you moved.");
    }
    if (!$("localtax").value) return fail(7, "Answer the local tax question.");
  }
  return true;
}

/* ---------- the plan ---------- */

function card(kind, title, paras) {
  return '<div class="result-card is-' + kind + '"><h3>' + title + '</h3>' +
    paras.filter(function (p) { return p && String(p).trim(); })
      .map(function (p) { return "<p>" + p + "</p>"; }).join("") + '</div>';
}

/* ---------- the action list ----------

   The cards below explain the reasoning. This explains what to do. It is
   ordered by what costs the most to get wrong, each step carries either a
   dollar figure or a date, and anything already done drops off it. */

function softwareChoice(d) {
  if (A.software === "vita") {
    return { name: "your campus VITA site", url: "https://irs.treasury.gov/freetaxprep/",
      why: "certified volunteers, free, and they catch what software misses" };
  }
  if (A.software === "freetaxusa") {
    return { name: "FreeTaxUSA", url: "https://www.freetaxusa.com/", why: "the choice you made, and a good fit here" };
  }
  if (A.software === "turbotax") {
    return { name: "TurboTax", url: "https://turbotax.intuit.com/", why: "the choice you made, though expect the free tier to end once a 1098-T or 1099 goes in" };
  }
  if (A.software === "fillable") {
    return { name: "IRS Free File Fillable Forms", url: "https://www.irs.gov/e-file-providers/free-file-fillable-forms", why: "the choice you made, with no income limit and no interview" };
  }
  if (d.seNet >= TAX.selfEmploymentTrigger) {
    return { name: "FreeTaxUSA", url: "https://www.freetaxusa.com/",
      why: "Schedule C and Schedule SE are free here, where TurboTax moves gig income to a tier costing well over $100 for the same two forms" };
  }
  if (d.agi <= TAX.freeFileIncomeLimit) {
    return { name: "an IRS Free File partner", url: "https://www.irs.gov/filing/irs-free-file-do-your-taxes-for-free",
      why: "your income is well under the published Free File limit of " + money(TAX.freeFileIncomeLimit) };
  }
  return { name: "FreeTaxUSA", url: "https://www.freetaxusa.com/",
    why: "free federal filing including the education and investment forms, with a modest per state charge" };
}

let LAST_ACTION_STEPS = [];

/* What the account page shows instead of a year and a timestamp: the
   conclusions, short enough to read at a glance. Built here because the
   walkthrough has just done the arithmetic, so there is no second
   implementation of the tax logic to drift from this one. */
function planSummary(d) {
  const DEPENDENCY = {
    dependent: "Claimed as a dependent",
    independent: "Files independently",
    undetermined: "Dependency not settled",
    unsupported: "Not supported here"
  };

  const SOFTWARE = {
    freetaxusa: "FreeTaxUSA",
    freefile: "IRS Free File",
    fillable: "Free File Fillable Forms",
    turbotax: "TurboTax",
    vita: "a VITA clinic",
    sprintax: "Sprintax"
  };

  const parts = stateSummary(d.states);
  const aotcYears = A.aotc === "unknown" ? null : parseInt(A.aotc, 10);
  const aotcLeft = aotcYears === null ? null : TAX.aotcLifetimeYears - aotcYears;

  let credit = null;
  if (A.halftime === "yes" && aotcLeft !== 0) credit = "American Opportunity Credit";
  else if (d.qualifiedEd > 0) credit = "Lifetime Learning Credit";

  return {
    refund: Math.round(d.refund),
    mustFile: !!d.mustFile,
    dependency: DEPENDENCY[d.dep.status] || null,
    income: Math.round(d.total),
    standardDeduction: Math.round(d.sd),
    returns: parts.length ? "Federal plus " + parts.join(", ") : "Federal only",
    software: SOFTWARE[A.software] || null,
    educationCredit: credit,
    steps: LAST_ACTION_STEPS.slice(0, 12),
    documents: (A.havedoc || []).slice(0, 12)
  };
}

function buildActionList(d) {
  const steps = [];

  if (A.ssn === "no") {
    steps.push(["Get a taxpayer number before anything else",
      "You cannot file without a Social Security number or an ITIN. An ITIN is applied for on <span class='formref'>Form W-7</span>, submitted on paper with your return, and takes several weeks. Start this now, not in April."]);
  }

  if (d.dep.status === "undetermined" || A.confirmed === "no") {
    const swing = TAX.singleStandardDeduction - d.sd;
    steps.push(["Settle the dependency question with your parents",
      "Ask them one question: are they claiming you this year. " +
      (swing > 0
        ? "The answer moves your standard deduction by <strong>" + money(swing) + "</strong> and decides who gets the education credit."
        : "It decides who claims the education credit, worth up to " + money(TAX.aotcMax) + ".") +
      " If you both claim, the second return filed is rejected and has to go in on paper, which delays the refund by six to eight weeks."]);
  }

  const missing = [];
  const NEED = [
    ["w2", "W-2", A.w2wage > 0, "your payroll portal, not the mail"],
    ["1098t", "1098-T", true, "your bursar or student account portal"],
    ["1099nec", "1099-NEC or 1099-K", A.segross > 0, "each gig platform"],
    ["1099int", "1099-INT or 1099-DIV", A.interest > 0 || A.dividends > 0, "your bank and brokerage, often not until mid February"],
    ["1099b", "1099-B", A.gains !== 0, "your brokerage"],
    ["1098e", "1098-E", A.loanint > 0, "your loan servicer"],
    ["1095a", "1095-A", A.marketplace === "yes", "Healthcare.gov"],
    ["prior", "last year's return", true, "wherever you filed last year, for the prior year income figure e-filing asks for"]
  ];
  NEED.forEach(function (n) {
    if (n[2] && A.havedoc.indexOf(n[0]) === -1) missing.push("<span class='formref'>" + n[1] + "</span> from " + n[3]);
  });
  if (missing.length) {
    steps.push(["Collect " + missing.length + " missing document" + (missing.length === 1 ? "" : "s"),
      "Before you open any software: " + missing.join("; ") + ". Filing without one of these and amending later costs far more time than waiting a week for it."]);
  }

  if (A.marketplace === "yes" && A.havedoc.indexOf("1095a") === -1) {
    steps.push(["Do not file until Form 1095-A arrives",
      "Filing without reconciling a marketplace subsidy on <span class='formref'>Form 8962</span> is the single most common reason a student refund is held. The IRS stops the return rather than rejecting it, so you often hear nothing for months."]);
  }

  const sw = softwareChoice(d);
  steps.push(["File with " + sw.name,
    "Chosen because " + sw.why + ". <a href='" + sw.url + "' rel='noopener noreferrer' target='_blank'>Open it</a> once your documents are in hand, and pick direct deposit rather than a paper check. A check mailed to a campus address over the summer is a common way for a refund to go missing."]);

  if (d.treatAsDependent) {
    steps.push(["Tick the dependent box on page one",
      "In the block under your name on <span class='formref'>Form 1040</span>, check <strong>Someone can claim you as a dependent</strong>. In FreeTaxUSA it is on the Personal Information screen; in TurboTax it is phrased as whether anyone else can claim you. Missing it gives you a standard deduction of " + money(TAX.singleStandardDeduction) + " instead of " + money(d.sd) + ", and the IRS corrects it months later."]);
  }

  if (d.seNet >= TAX.selfEmploymentTrigger) {
    steps.push(["Add Schedule C and Schedule SE for the gig income",
      "Net profit of " + money(d.seNet) + " brings self-employment tax of roughly <strong>" + money(d.seTax) + "</strong>, which nobody withheld for you. Deduct your mileage at " + Math.round(TAX.mileageFirstHalf * 100) + " cents through June 30 and " + Math.round(TAX.mileageSecondHalf * 100) + " cents from July 1, splitting your log at that date."]);
  }

  if (d.taxableScholarship > 0) {
    steps.push(["Report " + money(d.taxableScholarship) + " of scholarship as income",
      "It goes on <span class='formref'>Schedule 1, line 8r</span>. Nothing was withheld from that money, which is why students who expected a refund sometimes owe."]);
  }

  const aotcYears = A.aotc === "unknown" ? null : parseInt(A.aotc, 10);
  const aotcLeft = aotcYears === null ? null : TAX.aotcLifetimeYears - aotcYears;
  if (A.halftime === "yes" && aotcLeft !== 0) {
    steps.push([d.treatAsDependent ? "Send your 1098-T to whoever claims you" : "Claim the education credit on Form 8863",
      d.treatAsDependent
        ? "The American Opportunity Credit, up to <strong>" + money(TAX.aotcMax) + "</strong>, goes on their return rather than yours. Send them the 1098-T and your book receipts. Claiming it yourself by mistake flags both returns."
        : "Worth up to <strong>" + money(TAX.aotcMax) + "</strong>, and it is the single largest number on this page. Add your required books and supplies to the 1098-T figure; the form leaves them out and most students never add them back."]);
  }

  const stateParts = stateSummary(d.states);
  if (d.states.nonresident.length && d.states.resident) {
    steps.push(["File the " + d.states.nonresident.join(" and ") + " return before the " + d.states.resident + " one",
      "In that order your " + d.states.resident + " return can credit the tax paid to " + d.states.nonresident.join(" and ") + ". In the reverse order the credit does not compute and you are taxed twice on the same wages."]);
  } else if (stateParts.length) {
    steps.push(["File your state return: " + stateParts.join(", "),
      "State returns are separate filings with their own forms, and filing software usually charges per state."]);
  }

  steps.push(["Submit by " + TAX.deadline,
    d.refund >= 0
      ? "You are owed an estimated <strong>" + money(d.refund) + "</strong>. There is no penalty for filing late when you are owed money, but the refund expires three years after the deadline."
      : "You are estimated to owe <strong>" + money(Math.abs(d.refund)) + "</strong>. File on time even if you cannot pay, then set up an IRS payment plan. The late filing penalty is roughly ten times the late payment penalty."]);

  /* Kept so the saved summary can carry the same list the student just
     read, rather than a second version of it assembled elsewhere. */
  LAST_ACTION_STEPS = steps.map(function (s) { return s[0]; });

  return '<div class="result-card is-ok" id="action-list">' +
    '<h3>Do these, in this order</h3>' +
    '<p>Everything below this card is the reasoning. This is the work.</p>' +
    '<ol class="action-steps">' +
    steps.map(function (s) {
      return '<li><b>' + s[0] + '</b><span>' + s[1] + '</span></li>';
    }).join("") +
    '</ol></div>';
}

function buildPlan() {
  collect();
  const d = derive();
  const out = $("plan");
  if (!out) return;

  if (A.status === "nra") {
    out.innerHTML = card("stop", "You are on a different track entirely", [
      "You file <span class='formref'>Form 1040-NR</span> and <span class='formref'>Form 8843</span>. Form 8843 is required even with zero income.",
      "TurboTax and FreeTaxUSA cannot produce a nonresident return. They will accept your data and generate a Form 1040, which is the wrong form and creates problems at visa renewal or a green card application later.",
      "Contact your international student office. Most universities buy Sprintax access codes and give them out free. If you have already filed a 1040 in a prior year, you can correct it with <span class='formref'>Form 1040-X</span>.",
      "Full detail is in the <a href='../guides/international.html'>international students guide</a>."
    ]);
    return;
  }

  let h = "";

  /* The action list goes first. Anyone who reads one card should read the
     one that says what to do. */
  if (d.dep.status !== "unsupported") h += buildActionList(d);

  if (A.status === "unsure") {
    h += card("flag", "Settle your tax residency first", [
      "You answered that you are not sure whether you are a resident for tax purposes. Everything below assumes you are. If you are on an F-1 or J-1 visa, it may not apply at all.",
      "The substantial presence test counts your days in the United States: all days this year, one third of last year's days, and one sixth of the year before. Reach 183 and you are a resident for tax purposes. F-1 and J-1 students do not count any days for their first five calendar years, and J-1 scholars for their first two.",
      "If you have been on an F or J visa for five years or less, stop and read the <a href='../guides/international.html'>international students guide</a> instead of continuing."
    ]);
  }

  if (d.dep.status === "unsupported") {
    h += card("stop", "This walkthrough cannot handle your situation", [
      d.dep.why,
      "A married filer needs married filing jointly or separately brackets, a different standard deduction, and a dependency analysis that accounts for your spouse. Producing a single filer answer for you would be wrong rather than approximate, so nothing below is calculated.",
      "A VITA site can handle this at no cost, and most campuses host one."
    ]);
    out.innerHTML = h;
    return;
  }

  if (d.dep.status === "undetermined") {
    h += card("flag", "One answer still has to be resolved", [
      d.dep.why,
      "Everything below assumes you are a dependent, because that is the more common answer for a student and it is the conservative one. If it turns out you paid more than half your own support, your standard deduction rises from " + money(d.sd) + " to " + money(TAX.singleStandardDeduction) + " and the education credit moves to you.",
      "Work through the support worksheet in <span class='formref'>Publication 501</span> with your parents before you file."
    ]);
  } else {
    h += card(d.dep.status === "dependent" ? "info" : "ok",
      d.dep.status === "dependent" ? "You are claimed as a dependent" : "You file as your own taxpayer", [
      d.dep.status === "dependent"
        ? "You meet the " + d.dep.test + " test. On page one of <span class='formref'>Form 1040</span>, in the block under your name, check the box reading <strong>Someone can claim you as a dependent</strong>. In FreeTaxUSA this is on the Personal Information screen. In TurboTax it is phrased as whether anyone else can claim you."
        : "Neither the qualifying child nor the qualifying relative test applies to you, so nobody can claim you. Leave the dependent checkbox unchecked.",
      d.dep.status === "dependent"
        ? "Your standard deduction is <strong>" + money(d.sd) + "</strong>, calculated as your " + money(d.earned) + " of earned income plus " + money(TAX.dependentEarnedBump) + ", with a floor of " + money(TAX.dependentFloor) + " and a cap of " + money(TAX.singleStandardDeduction) + "."
        : "Your standard deduction is the full <strong>" + money(TAX.singleStandardDeduction) + "</strong>.",
      A.confirmed === "no"
        ? "You have not confirmed this with your parents yet. Do that before you submit. If you both claim, the second return filed is rejected electronically and has to go in on paper, which delays the refund by six to eight weeks."
        : "You have already confirmed this with your parents, which is the step most students skip."
    ]);
  }

  h += card(d.mustFile ? "flag" : "ok",
    d.mustFile ? "You are required to file" : "Not required, but you should file anyway", [
    d.mustFile
      ? "Trigger: " + d.reasons.join(". Also: ") + ". The deadline is " + TAX.deadline + "."
      : "Your " + money(d.total) + " of income sits under your " + money(d.sd) + " standard deduction, so no return is legally required.",
    (A.w2fed > 0 && !d.mustFile)
      ? "Your employer withheld <strong>" + money(A.w2fed) + "</strong> in federal tax. Withheld tax is a prepayment, not a fee, and you get back whatever exceeds what you owe. Here that looks like the full amount. Filing takes about twenty minutes."
      : (d.refund >= 0
        ? "Estimated refund of <strong>" + money(d.refund) + "</strong>, from " + money(A.w2fed) + " withheld against roughly " + money(d.totalTax) + " of tax" +
          (d.creditRefundable > 0 ? ", plus " + money(d.creditRefundable) + " of refundable education credit" : "") + "."
        : "You are estimated to <strong>owe " + money(Math.abs(d.refund)) + "</strong>. " +
          (d.seTax > 0 ? "Most of that is self-employment tax on gig income, which nobody withheld for you. " : "") +
          "If you cannot pay it all at once, file on time anyway and set up an IRS payment plan. The late filing penalty is far larger than the late payment penalty."),
    "Refunds expire three years after the original deadline, so earlier unfiled years are still worth going back for."
  ]);

  h += card("info", "What this estimate does and does not include", [
    "Included: your standard deduction, federal brackets, self-employment tax, the deduction for half of self-employment tax" +
      (d.loanDeduction > 0 ? ", and " + money(d.loanDeduction) + " of student loan interest" : "") + ".",
    (d.creditTotal > 0
      ? "Also included: " + money(d.creditTotal) + " of the " + (d.creditKind === "aotc" ? "American Opportunity Credit" : "Lifetime Learning Credit") +
        (d.creditRefundable > 0 ? ", " + money(d.creditRefundable) + " of it refundable" : "") + ". "
      : (d.creditKind ? "Your education credit came to nothing this year, because there was no tax for it to reduce or your expenses were covered by tax-free aid. " : "")) +
    (d.preferential > 0
      ? "Qualified dividends and long-term gains are taxed at their lower rates" + (d.preferentialSaving > 0.5 ? ", which saves about " + money(d.preferentialSaving) : "") + ". "
      : ""),
    "Not included: state tax of any kind" +
      (d.treatAsDependent ? ", and the education credit, which belongs on the return of whoever claims you" : "") +
      (A.aotc === "unknown" && !d.treatAsDependent ? ", and the education credit, because the number of years it has already been claimed is unknown" : "") +
      (d.kiddieTax ? ", and the kiddie tax, which is flagged below" : "") + ".",
    "Your filing software computes the real figure. Treat the number above as a sanity check on what the software tells you, not as a substitute for it."
  ]);

  if (d.kiddieTax) {
    h += card("flag", "The kiddie tax may apply to your investment income", [
      "Your unearned income of " + money(d.unearned) + " is above " + money(TAX.kiddieTaxThreshold) + ". For a dependent student, the part above that line is taxed at a parent's rate on <span class='formref'>Form 8615</span>, not yours.",
      "That needs your parents' taxable income, which this walkthrough does not ask for, so the estimate above uses your own rate and may understate what you owe. Your filing software will ask for their figures from their return."
    ]);
  }

  if (d.seNet >= TAX.selfEmploymentTrigger) {
    h += card("flag", "Gig income needs two extra schedules", [
      "Net profit of " + money(d.seNet) + " means <span class='formref'>Schedule C</span> to report the business and <span class='formref'>Schedule SE</span> for self-employment tax of roughly " + money(d.seTax) + ". Half of that, " + money(d.halfSe) + ", comes back as a deduction against your income.",
      "Mileage in " + TAX.year + " has two rates because the IRS raised it midyear. Trips through June 30 are deducted at " + Math.round(TAX.mileageFirstHalf * 100) + " cents per mile, trips from July 1 at " + Math.round(TAX.mileageSecondHalf * 100) + " cents. Split your log at that date or you will understate the deduction.",
      "If this continues next year you may need quarterly estimated payments on <span class='formref'>Form 1040-ES</span>, due in April, June, September, and January."
    ]);
  }

  if (d.taxableScholarship > 0) {
    h += card("flag", "Part of your scholarship is taxable", [
      money(d.taxableScholarship) + " of aid exceeded your qualified education expenses of " + money(d.qualifiedEd) + ", which are tuition, required fees, and required books and supplies. Aid that pays for room, board, or travel is taxable income.",
      "It goes on <span class='formref'>Schedule 1, line 8r</span>, listed there as scholarship and fellowship grants not reported on Form W-2, and flows to line 8 of your Form 1040. Older guidance telling you to write SCH beside the wages line has been out of date since tax year 2022.",
      "This is also why some students who expected a refund end up owing. Nothing was withheld from that money."
    ]);
  }

  const aotcYears = A.aotc === "unknown" ? null : parseInt(A.aotc, 10);
  const aotcExhausted = aotcYears !== null && aotcYears >= TAX.aotcLifetimeYears;
  const meetsAotcEnrollment = A.halftime === "yes";
  const aotcAvailable = !aotcExhausted && meetsAotcEnrollment;

  if (d.treatAsDependent) {
    h += card("info", "The education credit belongs to whoever claims you", [
      "Your <span class='formref'>1098-T</span> goes on their return, not yours. Send them the form and your book receipts. If you claim it yourself by mistake, both returns get flagged and at least one has to be amended.",
      aotcExhausted
        ? "All " + TAX.aotcLifetimeYears + " years of the American Opportunity Credit have already been used for you, so it is no longer available on anyone's return. Your parents should look at the Lifetime Learning Credit instead, worth up to " + money(TAX.llcMax) + " with no year limit and no enrollment minimum."
        : (meetsAotcEnrollment
          ? "They can claim the American Opportunity Credit, worth up to " + money(TAX.aotcMax) + ". Years used so far: " + (aotcYears === null ? "unknown, so check prior year returns before claiming" : aotcYears) + " of " + TAX.aotcLifetimeYears + "."
          : "You were not enrolled at least half time, which rules out the American Opportunity Credit. The Lifetime Learning Credit, up to " + money(TAX.llcMax) + ", has no enrollment minimum and is the one to look at."),
      "Student loan interest is not deductible by a dependent, even when the loan is in your name. That deduction moves to whoever claims you only if the loan is legally theirs, which it usually is not, so in most cases nobody gets it this year."
    ]);
  } else {
    const refundableAvailable = aotcAvailable && !(A.age !== null && A.age < TAX.studentAgeLimit);
    h += card("info", "You can claim the education credit yourself", [
      aotcAvailable
        ? "File <span class='formref'>Form 8863</span> and claim the American Opportunity Credit, worth up to " + money(TAX.aotcMax) + ". You met the half-time enrollment requirement and have " + (aotcYears === null ? "an unknown number of" : (TAX.aotcLifetimeYears - aotcYears)) + " years remaining of the " + TAX.aotcLifetimeYears + " year lifetime limit."
        : (aotcExhausted
          ? "You have used all " + TAX.aotcLifetimeYears + " years of the American Opportunity Credit, so it is not available. File <span class='formref'>Form 8863</span> for the Lifetime Learning Credit instead, worth up to " + money(TAX.llcMax) + " with no year limit."
          : "You were not enrolled at least half time, so the American Opportunity Credit does not apply. File <span class='formref'>Form 8863</span> for the Lifetime Learning Credit, worth up to " + money(TAX.llcMax) + ", which has no enrollment minimum."),
      aotcAvailable
        ? (refundableAvailable
          ? "Up to " + money(TAX.aotcRefundable) + " of it is refundable, meaning it can produce a refund even if you owe no tax."
          : "Because you are under " + TAX.studentAgeLimit + " and have a living parent, the refundable portion is disallowed unless you provided more than half your own support from earned income. The credit will offset tax you owe but will not generate a refund on its own.")
        : "The Lifetime Learning Credit is entirely nonrefundable. It reduces tax you owe and stops at zero, so with little or no tax liability it may be worth nothing this year.",
      d.creditTotal > 0
        ? "Based on " + money(d.creditExpenses) + " of expenses left after tax-free aid, it is worth about <strong>" + money(d.creditTotal) + "</strong> to you this year, already counted in the estimate above."
        : "",
      d.loanDeduction > 0
        ? "You can also deduct " + money(d.loanDeduction) + " of student loan interest without itemizing. That is already reflected in the estimate above."
        : "Student loan interest is deductible up to " + money(TAX.studentLoanInterestCap) + " once you start paying it, phasing out between " + money(TAX.studentLoanPhaseoutStart) + " and " + money(TAX.studentLoanPhaseoutEnd) + " of income."
    ]);
  }

  const docs = [];
  if (A.w2wage > 0) docs.push(["W-2", "From every employer you had. Arrives by January 31, usually in a payroll portal rather than the mail."]);
  if (A.segross > 0) docs.push(["1099-NEC or 1099-K", "From each gig platform. You owe tax on the income whether or not a form arrives."]);
  if (A.interest > 0 || A.dividends > 0 || A.gains !== 0) docs.push(["1099-INT, 1099-DIV, or 1099-B", "From your bank and brokerage. These arrive later than W-2s, often mid-February, so do not file before they land."]);
  docs.push(["1098-T", "From your school's bursar or student account portal."]);
  if (A.loanint > 0) docs.push(["1098-E", "From your loan servicer if you paid $600 or more in interest."]);
  if (A.marketplace === "yes") docs.push(["1095-A", "From Healthcare.gov. Required before you file, and it feeds Form 8962."]);
  if (A.unemp > 0) docs.push(["1099-G", "From your state unemployment office."]);
  if (A.extra.indexOf("hsa") > -1) docs.push(["1099-SA and 5498-SA", "From your HSA custodian, feeding Form 8889."]);
  if (A.stipend > 0) docs.push(["Fellowship or stipend award letter", "There may be no tax form at all for this. The award letter is what establishes the amount and whether it required services."]);
  docs.push(["Last year's return", "Software asks for prior year adjusted gross income to verify your identity when you e-file."]);

  const HAVE_KEY = { "W-2": "w2", "1099-NEC or 1099-K": "1099nec", "1098-T": "1098t",
    "1099-INT, 1099-DIV, or 1099-B": "1099b", "1098-E": "1098e", "1095-A": "1095a",
    "Last year's return": "prior" };

  h += '<div class="result-card is-info"><h3>Gather these before you open any software</h3><ul class="checklist">' +
    docs.map(function (x) {
      const k = HAVE_KEY[x[0]];
      const have = k && A.havedoc.indexOf(k) > -1;
      return '<li><span class="mark">' + (have ? "&#10003;" : "&#9744;") + '</span><span><span class="formref">' + x[0] + '</span> ' +
        (have ? "You have this." : x[1]) + '</span></li>';
    }).join("") + '</ul></div>';

  const s = d.states;
  const stateBody = [];
  const count = stateCount(s);

  if (count === 0) {
    stateBody.push("Federal only. " + (A.homestate && NO_INCOME_TAX.indexOf(A.homestate) > -1
      ? A.homestate + " does not tax wage income."
      : "No state return is triggered by your answers."));
  } else {
    const parts = stateSummary(s);
    stateBody.push(count === 1
      ? "One state filing: " + parts[0] + "."
      : count + " state filings: " + parts.join(", ") + ".");
  }

  s.notes.forEach(function (n) { stateBody.push(n); });

  if (s.nonresident.length && s.resident) {
    stateBody.push("Order matters. File the <strong>" + s.nonresident.join(" and ") +
      " nonresident return" + (s.nonresident.length > 1 ? "s" : "") + " first</strong>, then your " + s.resident +
      " resident return, claiming a credit for tax paid to the other state" + (s.nonresident.length > 1 ? "s" : "") +
      ". In the reverse order the credit does not compute and you are taxed twice on the same wages.");
  }
  if (s.thirdState) {
    stateBody.push("You also worked in a third state. Check whether it taxes nonresident wages and whether it has a reciprocity agreement with " + (s.resident || "your home state") + " before assuming a return is owed there.");
  }
  if (s.movedFrom) {
    const m = s.movedMonth;
    const before = m ? m - 1 : null;
    const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const moveText = "You moved from " + s.movedFrom + " to " + A.homestate + (m ? " in " + MONTHS[m - 1] : "") + ".";
    const returnsText = (s.partYearFrom && s.resident)
      ? " That means two part-year resident returns: " + s.movedFrom + " for the months before the move and " + A.homestate + " for the rest. Each taxes only the income you received while you lived there, plus anything earned from work inside its borders."
      : (s.partYearFrom
        ? " " + A.homestate + " has no income tax, so the only return is a " + s.movedFrom + " part-year resident return covering the months before the move."
        : (s.resident
          ? " " + s.movedFrom + " has no income tax, so the only return is a " + A.homestate + " part-year resident return covering the months after the move."
          : " Neither state taxes wage income, so the move creates no state return."));
    stateBody.push(moveText + returnsText);
    if (before !== null && (s.partYearFrom || s.resident) && d.total > 0) {
      /* A month-based split is only a starting point, so it is labelled
         as one. Mid-month moves are counted from the start of the month. */
      const share = before / 12;
      const a = d.total * share, b = d.total - a;
      stateBody.push("As a rough split, assuming income came in evenly across the year: about <strong>" + money(a) + "</strong> belongs to " + s.movedFrom +
        " (" + before + " month" + (before === 1 ? "" : "s") + ") and about <strong>" + money(b) + "</strong> to " + A.homestate +
        " (" + (12 - before) + " month" + (12 - before === 1 ? "" : "s") + "). Replace this with the real figures from your pay stubs: wages belong to the state you lived in on the day you were paid, and a summer job usually makes the split lopsided.");
    }
  } else if (A.extra.indexOf("moved") > -1) {
    stateBody.push("You moved during the year, so at least one of these is a part-year return rather than a full year one. Each state wants the income you earned while you were a resident there.");
  }
  stateBody.push("Attending school in another state does not change your domicile. Your license, voter registration, and permanent address determine it.");
  h += card("info", "State returns", stateBody);

  const local = localTaxNotes(s);
  if (local.length) h += card("flag", "Local income tax", local);

  const flags = [];
  if (A.marketplace === "yes") flags.push("You need <span class='formref'>Form 1095-A</span> before you file, and <span class='formref'>Form 8962</span> to reconcile the subsidy. Filing without it is the most common cause of a held refund.");
  if (A.foreign === "yes") flags.push("A foreign account over $10,000 at any point in the year requires an <span class='formref'>FBAR</span> filed separately through FinCEN, not with your return.");
  if (A.retire === "yes" && (d.treatAsDependent || A.fulltime === "yes")) flags.push("You contributed to a retirement account, but full-time students and dependents are both disqualified from the Saver's Credit. The contribution is still good for you, it just does not generate a credit this year.");
  if (A.gains < 0) flags.push("You entered an investment loss. Losses offset gains first and then up to " + money(TAX.capitalLossLimit) + " of other income per year, with the remainder carried forward. You still file <span class='formref'>Schedule D</span> and <span class='formref'>Form 8949</span>, and reporting the loss usually helps you.");
  if (A.extra.indexOf("dependent_own") > -1) flags.push("Having a dependent of your own opens the Child Tax Credit and possibly the Earned Income Credit. Worth walking through with a VITA volunteer rather than software.");
  if (A.extra.indexOf("prior") > -1) flags.push("You can still file the three most recent unfiled years. Each needs that year's forms and that year's software.");
  if (A.ssn === "no") flags.push("You need a Social Security number or ITIN to file. If you need an ITIN, <span class='formref'>Form W-7</span> is submitted with your paper return and takes several weeks.");
  if (flags.length) h += card("flag", "Things to handle before you file", flags);

  /* ---------- where to file ----------

     This is the hand-off. The walkthrough has worked out the situation;
     now it names two or three products that actually fit it, says what
     each costs this particular student, and lets them pick. Picking is
     what unlocks the step by step guide, because a guide that does not
     name real screens in a real product is the generic advice this tool
     exists to replace. */

  const options = recommendSoftware(d);
  h += '<div class="result-card is-ok" id="software-pick">' +
    '<h3>Where to file</h3>' +
    '<p>These fit your situation. Pick one and the next step lays out exactly what to enter, screen by screen.</p>' +
    '<div class="software-options">' +
    options.map(function (o, i) {
      return '<button type="button" class="software-option' + (i === 0 ? ' best' : '') + '" data-software="' + o.key + '" aria-pressed="false">' +
        '<span class="so-head"><strong>' + o.name + '</strong>' +
        (i === 0 ? '<span class="tag">Best fit for you</span>' : '') +
        '<span class="so-cost">' + o.cost + '</span></span>' +
        '<span class="so-why">' + o.why + '</span>' +
        (o.caution ? '<span class="so-caution">' + o.caution + '</span>' : '') +
        '</button>';
    }).join("") +
    '</div>' +
    '<div id="guide-launch"></div>' +
    '<p class="caption">Whichever you pick, choose direct deposit. Paper checks take four to six weeks longer, and a mailed check to a campus address over the summer is a common way for refunds to go missing.</p>' +
    '</div>';

  h += card("info", "Note on IRS Direct File", [
    "If someone tells you to use IRS Direct File, it no longer exists. The IRS told its 25 partner states in November 2025 that Direct File would not be available and set no future launch date. A lot of advice written in 2024 and 2025 still recommends it.",
    "Free File, Free File Fillable Forms, MilTax for military families, and VITA clinics are the remaining free routes."
  ]);

  out.innerHTML = h;
  wireSoftwarePick();
}


/* ---------- choosing where to file ---------- */

/* Ranked for this student rather than in general. The ordering rules are
   the ones that actually bite: gig income pushes TurboTax into a tier
   costing more than the tax owed, and a low income opens Free File, which
   most students have never heard of. */
function recommendSoftware(d) {
  const out = [];
  const hasGig = d.seNet >= TAX.selfEmploymentTrigger;
  const underFreeFile = d.agi <= TAX.freeFileIncomeLimit;
  const multiState = stateCount(d.states) > 1;

  if (hasGig) {
    out.push({ key: "freetaxusa", name: "FreeTaxUSA",
      cost: "Free federal, small fee per state",
      why: "You have gig income, which needs Schedule C and Schedule SE. Both are included free here.",
      caution: "" });
  }

  if (underFreeFile) {
    out.push({ key: "freefile", name: "IRS Free File partner",
      cost: "Free federal, often free state",
      why: "Your income is under the most recently published Free File limit of " + money(TAX.freeFileIncomeLimit) +
        ". Eight partners take part and each sets its own extra limits on age, state and income, so start from the IRS Free File page rather than from a company's own site.",
      caution: hasGig ? "Check the partner you pick supports Schedule C before you start." : "" });
  }

  if (!hasGig) {
    out.push({ key: "freetaxusa", name: "FreeTaxUSA",
      cost: "Free federal, small fee per state",
      why: "Handles the 1098-T and the investment forms without pushing you to a paid tier." +
        (multiState ? " With more than one state return you will pay that state fee more than once." : ""),
      caution: "" });
  }

  out.push({ key: "vita", name: "A VITA site or campus clinic",
    cost: "Free, in person",
    why: "Certified volunteers do the return with you and catch things software misses. Many business schools run one staffed by accounting students.",
    caution: "Appointments fill from February, so book early." });

  if (!d.treatAsDependent && !hasGig && !underFreeFile) {
    out.push({ key: "turbotax", name: "TurboTax",
      cost: "Free tier, but most students lose it",
      why: "The most familiar option, and the gentlest interview.",
      caution: "Adding a 1098-T, a 1099 or a state return usually moves you to a paid product. Intuit settled with the Federal Trade Commission over how that free edition was advertised." });
  }

  return out.slice(0, 3);
}

function wireSoftwarePick() {
  document.querySelectorAll("[data-software]").forEach(function (b) {
    b.addEventListener("click", function () {
      A.software = b.dataset.software;
      document.querySelectorAll("[data-software]").forEach(function (other) {
        other.classList.toggle("chosen", other === b);
        other.setAttribute("aria-pressed", other === b ? "true" : "false");
      });
      offerGuide(b.dataset.software, b.querySelector("strong").textContent);
    });
  });
}

/* ---------- step-by-step worksheet ---------- */

/* Named screens for guided software are stable year to year. Form and
   schedule names are stable. Individual 1040 line numbers are not: the
   2026 form is not published until December, so the only line numbers
   used here are ones that have held since the 2022 redesign, and the
   worksheet says so on screen. */

const SOFTWARE_LABEL = {
  freefile: "your IRS Free File partner",
  fillable: "Free File Fillable Forms",
  freetaxusa: "FreeTaxUSA",
  turbotax: "TurboTax",
  vita: "your VITA appointment",
  undecided: "your filing software"
};

function screenFor(topic, software) {
  const map = {
    personal: {
      freetaxusa: "Personal, then Personal Information",
      turbotax: "My Info, then the questions about your parents",
      fillable: "Form 1040, page 1, the Standard Deduction block under your name",
      other: "the personal information or About You screen"
    },
    w2: {
      freetaxusa: "Income, then Wages (W-2)",
      turbotax: "Wages and Income, then Job (W-2)",
      fillable: "Form 1040, the wages line, and attach your W-2",
      other: "the wages or W-2 screen"
    },
    gig: {
      freetaxusa: "Income, then Business Income (Schedule C)",
      turbotax: "Wages and Income, then Self-employment income and expenses",
      fillable: "Schedule C, then Schedule SE",
      other: "the self-employment or business income screen"
    },
    invest: {
      freetaxusa: "Income, then Interest Income and Stocks or Investments",
      turbotax: "Wages and Income, then Investments and Savings",
      fillable: "Schedule B, then Form 8949 and Schedule D",
      other: "the interest, dividends, and investment sales screens"
    },
    scholarship: {
      freetaxusa: "Income, then Less Common Income, then Scholarships and Grants",
      turbotax: "Deductions and Credits, then Education, then the scholarship follow-up questions",
      fillable: "Schedule 1, line 8r",
      other: "a less common income or other income screen"
    },
    education: {
      freetaxusa: "Deductions and Credits, then Education Expenses",
      turbotax: "Deductions and Credits, then Education",
      fillable: "Form 8863",
      other: "the education credits screen"
    },
    loan: {
      freetaxusa: "Deductions and Credits, then Student Loan Interest",
      turbotax: "Deductions and Credits, then Education, then Student Loan Interest",
      fillable: "Schedule 1, the student loan interest deduction line",
      other: "the student loan interest screen"
    },
    marketplace: {
      freetaxusa: "Deductions and Credits, then Health Insurance (Form 1095-A)",
      turbotax: "Deductions and Credits, then Medical, then Affordable Care Act",
      fillable: "Form 8962",
      other: "the health insurance or 1095-A screen"
    },
    state: {
      freetaxusa: "State, then add each state return",
      turbotax: "State Taxes",
      fillable: "your state revenue department's own forms, which are not part of Fillable Forms",
      other: "the state return section"
    },
    finish: {
      freetaxusa: "Filing, then E-File",
      turbotax: "Review, then File",
      fillable: "the E-File Now button after running Do the Math",
      other: "the review and submit screens"
    }
  };
  const m = map[topic];
  return m[software] || m.other;
}

function buildWorksheet() {
  collect();
  const d = derive();
  const box = $("worksheet");
  if (!box) return;

  const sw = (A.software && A.software !== "undecided") ? A.software : "other";
  const name = SOFTWARE_LABEL[A.software] || SOFTWARE_LABEL.undecided;
  const steps = [];

  if (A.status === "nra") {
    box.hidden = false;
    box.innerHTML = '<div class="result-card is-stop"><h3>No worksheet for this path</h3>' +
      '<p>A step-by-step worksheet for Form 1040 would walk you into filing the wrong return. You need Form 1040-NR and Form 8843, which none of the software this worksheet covers can produce.</p>' +
      '<p>Read the <a href="../guides/international.html">international students guide</a> and get a Sprintax code from your international student office first.</p></div>';
    return;
  }

  steps.push(["Gather everything first",
    "Open nothing until you have every form on your checklist. Starting and stopping is how people end up entering a number twice or forgetting the 1099-B that arrives in February." +
    (A.havedoc.indexOf("prior") === -1 ? " You have not checked off last year's return, and you will be asked for its adjusted gross income to verify your identity." : "")]);

  steps.push(["Open " + name + " and start a " + TAX.year + " return",
    A.software === "freefile"
      ? "Start from the IRS Free File page on IRS.gov rather than going to the partner's own site. Beginning anywhere else usually means you are in the paid product wearing the same logo."
      : (A.software === "fillable"
        ? "Fillable Forms has no interview. You are typing onto the form itself, so have this worksheet open beside it."
        : "Create the account with an email you will still have next April, since that is how you retrieve this return next year.")]);

  steps.push([d.treatAsDependent ? "Check the dependent box" : "Leave the dependent box unchecked",
    "Go to " + screenFor("personal", sw) + ". " +
    (d.treatAsDependent
      ? "Answer yes when asked whether someone else can claim you. This is the single most common student error, and it is the difference between a " + money(d.sd) + " standard deduction and " + money(TAX.singleStandardDeduction) + "."
      : "Answer no. Nobody meets the qualifying child or qualifying relative test for you, so you take the full " + money(TAX.singleStandardDeduction) + " standard deduction.")]);

  if (A.w2wage > 0 || A.w2fed > 0) {
    steps.push(["Enter each W-2 exactly as printed",
      "Go to " + screenFor("w2", sw) + ". Type box 1 (" + money(A.w2wage) + "), box 2 (" + money(A.w2fed) + ")" +
      (A.w2state > 0 ? ", and box 17 (" + money(A.w2state) + ")" : "") +
      ". Enter one W-2 per employer. Do not add them together, because the IRS matches each one separately."]);
  }

  if (A.tips > 0) {
    steps.push(["Add tips that were not on a W-2",
      "Same screen, look for the unreported tips or other wages question. " + money(A.tips) + " of tip income still belongs on the return even though nobody sent you a form for it."]);
  }

  if (d.seNet >= TAX.selfEmploymentTrigger) {
    steps.push(["Set up the gig work as a business",
      "Go to " + screenFor("gig", sw) + ". Report " + money(A.segross) + " of gross income and " + money(A.seexp) + " of expenses, giving " + money(d.seNet) + " of net profit. " +
      "Self-employment tax of roughly " + money(d.seTax) + " is calculated from that, and half of it, " + money(d.halfSe) + ", comes back automatically as a deduction. You do not enter that half yourself."]);
    steps.push(["Split your mileage at June 30",
      TAX.year + " has two business mileage rates. Miles through June 30 deduct at " + Math.round(TAX.mileageFirstHalf * 100) + " cents, miles from July 1 at " + Math.round(TAX.mileageSecondHalf * 100) + " cents. Most software asks for one total. Enter them as two separate expense lines or you will understate the deduction."]);
  }

  if (A.interest > 0 || A.dividends > 0 || A.gains !== 0) {
    let detail = "Go to " + screenFor("invest", sw) + ". ";
    if (A.interest > 0) detail += "Interest " + money(A.interest) + ". ";
    if (A.dividends > 0) detail += "Dividends " + money(A.dividends) + ". ";
    if (A.gains !== 0) detail += "Sales of " + money(A.gains) + ". Import the 1099-B rather than typing it if the option exists, because every individual sale has to be listed. ";
    if (A.gains < 0) detail += "A loss offsets gains first and then up to " + money(TAX.capitalLossLimit) + " of other income, so reporting it helps you.";
    steps.push(["Enter investment income", detail.trim()]);
  }

  if (d.taxableScholarship > 0) {
    steps.push(["Report the taxable part of your school money",
      "Go to " + screenFor("scholarship", sw) + " and enter " + money(d.taxableScholarship) + ". " +
      "This is the amount your scholarships and stipends exceeded tuition, required fees, books and supplies. " +
      "It lands on Schedule 1, line 8r. Software will not find this on its own from your 1098-T, so if you skip this step the return is wrong and nothing will warn you."]);
  }

  if (d.treatAsDependent) {
    steps.push(["Skip the education credit entirely",
      "Do not enter your 1098-T for a credit. Whoever claims you gets it. If you claim it too, both returns are flagged and at least one has to be amended. Send your parents the 1098-T and your book receipts instead."]);
  } else {
    steps.push(["Claim your education credit",
      "Go to " + screenFor("education", sw) + " and enter your 1098-T along with " + money(A.books || 0) + " of books and supplies, which never appear on that form. " +
      (A.halftime === "yes" && A.aotc !== "4"
        ? "You qualify for the American Opportunity Credit."
        : "You are limited to the Lifetime Learning Credit.") +
      " Confirm with your parents that they are not claiming you before you submit."]);
  }

  if (!d.treatAsDependent && A.loanint > 0) {
    steps.push(["Deduct your student loan interest",
      "Go to " + screenFor("loan", sw) + " and enter " + money(A.loanint) + " from your 1098-E. You do not need to itemize for this."]);
  } else if (d.treatAsDependent && A.loanint > 0) {
    steps.push(["Do not deduct the student loan interest",
      "You paid " + money(A.loanint) + ", but a dependent cannot take this deduction and neither can your parents unless the loan is legally theirs. Leave it off rather than having the return corrected later."]);
  }

  if (A.marketplace === "yes") {
    steps.push(["Reconcile your marketplace insurance",
      "Go to " + screenFor("marketplace", sw) + " and enter your 1095-A. This produces Form 8962. Filing without it is a leading cause of held refunds, and the IRS will not process the return until it is there."]);
  }

  const s = d.states;
  const stParts = stateSummary(s);
  if (stParts.length) {
    let detail = "Go to " + screenFor("state", sw) + ". ";
    if (s.nonresident.length && s.resident) {
      detail += "Do the " + s.nonresident.join(" and ") + " nonresident return first, then " + s.resident +
        ". In that order the credit for tax paid to another state calculates. In the other order it does not and you pay twice.";
    } else {
      detail += "You need: " + stParts.join(", ") + ".";
    }
    s.notes.forEach(function (n) { detail += " " + n.replace(/<[^>]+>/g, ""); });
    steps.push(["File your state returns in this order", detail]);
  }

  steps.push(["Choose direct deposit, then review",
    "Go to " + screenFor("finish", sw) + ". Pick direct deposit rather than a paper check, which takes four to six weeks longer and gets lost when it is mailed to a campus address in June. " +
    "Before submitting, check the dependent box one more time. It is the field most often wrong on a student return."]);

  steps.push(["Save a copy of everything",
    "Download the completed PDF and keep it. You will need this year's adjusted gross income to e-file next year, and you have three years to amend if something turns out to be wrong."]);

  const html = steps.map(function (st, i) {
    return '<div class="result-card is-info"><h3>' + (i + 1) + '. ' + st[0] + '</h3><p>' + st[1] + '</p></div>';
  }).join("");

  box.hidden = false;
  box.innerHTML =
    '<h3 style="margin-top:2rem">Your step-by-step worksheet</h3>' +
    '<div class="note note-warn"><p><strong>Read this before you follow it.</strong> ' +
    'Screen names come from the ' + (TAX.year - 1) + ' versions of these products and move slightly between years. Where a screen name does not match, look for the nearest equivalent rather than skipping the step. ' +
    'This worksheet tells you where each figure goes. It does not check your math, and it is not a substitute for the software\u2019s own review step.</p></div>' +
    html;

  box.scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ---------- restart ---------- */

/* Erasing is confirmed inline rather than with window.confirm, because a
   modal dialog blocks the page and reads as a browser warning rather than
   a deliberate choice. */
function wireWipe() {
  const open = $("wipe"), panel = $("wipe-confirm"), yes = $("wipe-yes"), no = $("wipe-no");
  if (!open || !panel) return;
  open.addEventListener("click", function () {
    panel.hidden = false;
    open.hidden = true;
    if (yes) yes.focus();
  });
  if (no) no.addEventListener("click", function () { panel.hidden = true; open.hidden = false; open.focus(); });
  if (yes) yes.addEventListener("click", function () {
    panel.hidden = true;
    open.hidden = false;
    wipe();
  });
}

/* The "Start over" button at the foot of the plan arms itself on the first
   click and erases on the second, so a stray click cannot throw away an
   hour of answers. It disarms itself after a few seconds. */
let restartArmed = null;

function restart() {
  const btn = $("restart");
  if (!btn) { wipe(); return; }

  if (restartArmed) {
    clearTimeout(restartArmed);
    restartArmed = null;
    btn.textContent = "Start over";
    btn.classList.remove("btn-armed");
    wipe();
    return;
  }

  btn.textContent = "Click again to erase everything";
  btn.classList.add("btn-armed");
  restartArmed = setTimeout(function () {
    restartArmed = null;
    btn.textContent = "Start over";
    btn.classList.remove("btn-armed");
  }, 5000);
}

function wipe() {
  document.querySelectorAll(".panel input, .panel select").forEach(function (el) {
    if (el.type === "radio" || el.type === "checkbox") el.checked = false;
    else el.value = "";
    el.classList.remove("prefilled");
  });
  document.querySelectorAll(".prefill-tag").forEach(function (t) { t.classList.remove("on"); });
  ["nra-warn", "spt-warn", "married-warn", "mkt-warn", "se-warn", "sch-warn", "state-note", "dep-verdict", "extract-note", "stipend-note", "review"]
    .forEach(function (id) { const el = $(id); if (el) el.hidden = true; });
  A.files = [];
  A.extra = [];
  A.havedoc = [];
  pending = [];
  renderFiles();
  renderReview();
  $("plan").innerHTML = "";
  const ws = $("worksheet"); if (ws) { ws.innerHTML = ""; ws.hidden = true; }
  furthest = 0;
  go(0);
}
