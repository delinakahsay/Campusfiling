/* Campus Filing: the staff dashboard.

   Two audiences, one page. A university administrator sees their own
   institution. Tax operations sees every institution and a total.

   Which one you are is not decided here. This file asks the server who
   is signed in, and the server asks the database, which reads the role
   from the caller's profile row. The page then arranges what it was
   given. Nothing a browser can edit changes the answer: a student who
   opens this URL gets a refusal from the reporting function, not an
   empty table they might mistake for a working page.

   The numbers are counts. There is no request this page can make that
   returns a student's answers. */

(function () {
  var $ = function (id) { return document.getElementById(id); };

  var ROLE_LABEL = {
    university_admin: "University administrator",
    tax_operations: "Tax content manager"
  };

  function say(message, kind) {
    var n = $("dash-status");
    n.textContent = message;
    n.className = "note" + (kind ? " " + kind : "");
    n.hidden = false;
  }

  function show(id) { $(id).hidden = false; }

  function num(n) { return Number(n || 0).toLocaleString("en-US"); }

  function when(iso) {
    if (!iso) return "No activity yet";
    var d = new Date(iso);
    if (isNaN(d)) return "No activity yet";
    return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  }

  function render(user, rows) {
    $("dash-role").textContent = ROLE_LABEL[user.role] || "Dashboard";

    if (user.role === "tax_operations") {
      $("dash-title").textContent = "Campus Filing usage";
      $("dash-sub").textContent =
        rows.length === 1
          ? "Across one institution."
          : "Across " + rows.length + " institutions.";
    } else {
      $("dash-title").textContent = user.institution || "Your institution";
      $("dash-sub").textContent = "How your students are using Campus Filing.";
    }

    var totals = rows.reduce(function (a, r) {
      a.students += r.students; a.plans += r.plans; a.docs += r.documentsRead;
      a.enrolled += r.enrollment || 0;
      return a;
    }, { students: 0, plans: 0, docs: 0, enrolled: 0 });

    function pct(n, d) { return d ? (100 * n / d).toFixed(1) + "%" : "n/a"; }

    /* The two roles are asking different questions. A university wants
       to know whether the subscription is reaching its students, which
       the business case states as coverage against enrollment. The tax
       content manager is keeping the product correct, so the useful
       figure is how much work is going through it. */
    var tiles = user.role === "university_admin"
      ? [
          [pct(totals.plans, totals.enrolled), "Coverage of enrollment"],
          [num(totals.students) + " of " + num(totals.enrolled), "Students with an account"],
          [num(totals.plans), "Filing plans completed"],
          [pct(totals.plans, totals.students), "Plan completion rate"]
        ]
      : [
          [num(totals.students), "Students with an account"],
          [num(totals.plans), "Filing plans saved"],
          [num(totals.docs), "Documents read"],
          [pct(totals.plans, totals.enrolled), "Coverage of enrollment"]
        ];

    var box = $("dash-totals");
    box.textContent = "";
    tiles.forEach(function (t) {
      var d = document.createElement("div");
      d.className = "stat";
      var v = document.createElement("div"); v.className = "value"; v.textContent = t[0];
      var l = document.createElement("div"); l.className = "label"; l.textContent = t[1];
      d.appendChild(v); d.appendChild(l);
      box.appendChild(d);
    });
    show("dash-totals");

    /* One institution needs no table: the three figures above already
       say everything the table would repeat. */
    if (rows.length > 1) {
      var body = $("dash-rows");
      body.textContent = "";
      rows.forEach(function (r) {
        var tr = document.createElement("tr");
        [
          [r.institution, ""],
          [num(r.students), "num"],
          [num(r.plans), "num"],
          [num(r.documentsRead), "num"],
          [when(r.lastActivity), ""]
        ].forEach(function (cell) {
          var td = document.createElement("td");
          td.textContent = cell[0];
          if (cell[1]) td.className = cell[1];
          tr.appendChild(td);
        });
        body.appendChild(tr);
      });
      show("dash-table-wrap");
    }

    show("dash-privacy");

    if (!totals.students) {
      say("No student accounts yet. Figures appear here as students sign up and save plans.", "");
    }
  }

  /* ---------- the tax year view ----------

     Every figure the product calculates with, both supported years side
     by side, with the ones that moved marked. That is the shape the job
     actually takes: each season someone checks this list against the
     IRS release, and what matters is which numbers changed. */

  var MONEY = "money", RATE = "rate", PLAIN = "plain", TEXT = "text", BOOL = "bool",
      PERMILE = "permile";

  var FIELDS = [
    ["Filing", [
      ["deadline", "Filing deadline", TEXT],
      ["seasonOpens", "Season opens", TEXT],
      ["filedIn", "Filed during", PLAIN]
    ]],
    ["Standard deduction and dependency", [
      ["singleStandardDeduction", "Single standard deduction", MONEY],
      ["dependentFloor", "Dependent standard deduction floor", MONEY],
      ["dependentEarnedBump", "Added to earned income for a dependent", MONEY],
      ["unearnedFilingTrigger", "Unearned income filing trigger", MONEY],
      ["qualifyingRelativeIncomeTest", "Qualifying relative income test", MONEY],
      ["qualifyingChildAge", "Qualifying child age limit", PLAIN],
      ["studentAgeLimit", "Student age limit", PLAIN]
    ]],
    ["Education", [
      ["aotcMax", "American Opportunity credit, maximum", MONEY],
      ["aotcRefundable", "American Opportunity refundable portion", MONEY],
      ["aotcLifetimeYears", "American Opportunity, years allowed", PLAIN],
      ["llcMax", "Lifetime Learning credit, maximum", MONEY],
      ["educationPhaseoutStart", "Education credit phase-out starts", MONEY],
      ["educationPhaseoutEnd", "Education credit phase-out ends", MONEY],
      ["studentLoanInterestCap", "Student loan interest deduction cap", MONEY],
      ["studentLoanPhaseoutStart", "Loan interest phase-out starts", MONEY],
      ["studentLoanPhaseoutEnd", "Loan interest phase-out ends", MONEY]
    ]],
    ["Self-employment", [
      ["selfEmploymentTrigger", "Self-employment filing trigger", MONEY],
      ["selfEmploymentRate", "Self-employment tax rate", RATE],
      ["selfEmploymentBase", "Share of net earnings that is taxed", RATE],
      ["selfEmploymentDeductionShare", "Deductible share of the tax", RATE]
    ]],
    ["Other figures", [
      ["capitalLossLimit", "Capital loss deduction limit", MONEY],
      ["capitalGainsZeroTop", "0% rate on gains and qualified dividends, up to", MONEY],
      ["capitalGainsFifteenTop", "15% rate on gains and qualified dividends, up to", MONEY],
      ["kiddieTaxThreshold", "Kiddie tax unearned income threshold", MONEY],
      ["mileageFirstHalf", "Mileage rate, first half", PERMILE],
      ["mileageSecondHalf", "Mileage rate, second half", PERMILE]
    ]],
    ["Free filing routes", [
      ["freeFileIncomeLimit", "Free File income limit", MONEY],
      ["freeFileLimitAppliesToYear", "That limit applies to", PLAIN],
      ["freeFilePartnerCount", "Free File partners", PLAIN],
      ["freeFileExtendedThrough", "Free File extended through", PLAIN],
      ["directFileAvailable", "Direct File available", BOOL]
    ]]
  ];

  function fmt(v, how) {
    if (v === null || v === undefined) return "not set";
    if (typeof v === "number" && !isFinite(v)) return "no limit";
    if (how === MONEY) return "$" + Number(v).toLocaleString("en-US");
    if (how === RATE) return (Number(v) * 100).toFixed(2).replace(/\.00$/, "") + "%";
    /* Dollars per mile, not a percentage. 0.725 is 72.5 cents a mile,
       and showing it as 72.5% would be a different number entirely. */
    if (how === PERMILE) return "$" + Number(v).toFixed(3) + " a mile";
    if (how === BOOL) return v ? "Yes" : "No";
    return String(v);
  }

  /* The top bracket has no ceiling. It is stored as Infinity, which
     JSON and toLocaleString both render as a symbol rather than a
     sentence. */
  function edge(v) {
    if (v === undefined) return "not set";
    if (v === null || (typeof v === "number" && !isFinite(v))) return "no limit";
    return "$" + Number(v).toLocaleString("en-US");
  }

  function cell(tr, text, cls) {
    var td = document.createElement("td");
    td.textContent = text;
    if (cls) td.className = cls;
    tr.appendChild(td);
    return td;
  }

  /* Mirrors the allowlist in the database function. The server decides;
     this only decides which cells grow an edit control. */
  var EDITABLE_FIGURES = [
    "singleStandardDeduction", "dependentFloor", "dependentEarnedBump",
    "unearnedFilingTrigger", "qualifyingRelativeIncomeTest",
    "selfEmploymentTrigger", "aotcMax", "aotcRefundable", "llcMax",
    "studentLoanInterestCap", "studentLoanPhaseoutStart",
    "studentLoanPhaseoutEnd", "capitalLossLimit", "freeFileIncomeLimit",
    "mileageFirstHalf", "mileageSecondHalf"
  ];

  function saveFigure(year, key, value) {
    return fetch("/api/content", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ figure: { year: year, name: key, value: value } })
    }).then(function (r) {
      return r.json().then(function (d) { return { ok: r.ok, data: d }; });
    });
  }

  /* Click the value, type the new one, save. The cell shows the figure
     again the moment the database accepts it, and TAX_YEARS is updated
     in place so the Changed column and every data-tax span agree. */
  function editableCell(tr, year, key, how, canEdit, saved) {
    var td = cell(tr, fmt(TAX_YEARS[year][key], how), "num");
    if (saved && saved[year + ":" + key]) {
      var meta = saved[year + ":" + key];
      td.title = "Saved by " + (meta.updatedBy || "staff") +
        (meta.updatedAt ? " on " + new Date(meta.updatedAt).toLocaleDateString("en-US") : "");
    }
    if (!canEdit) return;

    var pen = document.createElement("button");
    pen.type = "button";
    pen.className = "figure-pen";
    pen.textContent = "Edit";
    pen.setAttribute("aria-label", "Edit this figure for " + year);
    pen.addEventListener("click", function () {
      var input = document.createElement("input");
      input.type = "number";
      input.className = "figure-input";
      input.step = how === PERMILE ? "0.001" : "1";
      input.min = "0";
      input.value = String(TAX_YEARS[year][key]);
      var ok = document.createElement("button");
      ok.type = "button"; ok.className = "btn btn-green btn-sm"; ok.textContent = "Save";
      var no = document.createElement("button");
      no.type = "button"; no.className = "btn btn-ghost btn-sm"; no.textContent = "Cancel";
      td.textContent = "";
      td.appendChild(input); td.appendChild(ok); td.appendChild(no);
      input.focus();

      function restore() {
        td.textContent = fmt(TAX_YEARS[year][key], how);
        td.appendChild(pen);
      }
      no.addEventListener("click", restore);
      ok.addEventListener("click", async function () {
        var v = parseFloat(input.value);
        if (!isFinite(v) || v < 0) { input.focus(); return; }
        ok.disabled = true;
        var r = await saveFigure(year, key, v);
        ok.disabled = false;
        if (!r.ok) {
          say((r.data && r.data.error) || "That change could not be saved.", "note-stop");
          restore();
          return;
        }
        TAX_YEARS[year][key] = v;
        if (typeof fillTaxSpans === "function") fillTaxSpans();
        say("Saved. " + year + " " + key + " is now " + fmt(v, how) +
          ", live across the site.", "note-good");
        restore();
      });
    });
    td.appendChild(pen);
  }

  function renderTaxYear(canEdit, saved) {
    if (typeof TAX_YEARS === "undefined") return false;
    var years = Object.keys(TAX_YEARS).map(Number).sort();
    if (years.length < 2) return false;
    var a = TAX_YEARS[years[0]], b = TAX_YEARS[years[1]];
    var body = $("taxyear-rows");
    body.textContent = "";

    FIELDS.forEach(function (group) {
      var head = document.createElement("tr");
      var th = document.createElement("th");
      th.setAttribute("colspan", "4");
      th.setAttribute("scope", "colgroup");
      th.textContent = group[0];
      head.appendChild(th);
      body.appendChild(head);

      group[1].forEach(function (f) {
        var key = f[0], label = f[1], how = f[2];
        var tr = document.createElement("tr");
        cell(tr, label);
        var can = canEdit && EDITABLE_FIGURES.indexOf(key) > -1;
        editableCell(tr, years[0], key, how, can, saved);
        editableCell(tr, years[1], key, how, can, saved);
        cell(tr, a[key] === b[key] ? "" : "Changed");
        body.appendChild(tr);
      });
    });

    /* Brackets are a list rather than a figure, so they get their own
       rows at the bottom instead of being flattened into a count. */
    var bh = document.createElement("tr");
    var bth = document.createElement("th");
    bth.setAttribute("colspan", "4");
    bth.setAttribute("scope", "colgroup");
    bth.textContent = "Ordinary income brackets, single filer";
    bh.appendChild(bth);
    body.appendChild(bh);

    (b.brackets || []).forEach(function (br, i) {
      var prev = (a.brackets || [])[i] || {};
      var tr = document.createElement("tr");
      cell(tr, (br.rate * 100).toFixed(0) + "% up to");
      cell(tr, edge(prev.upTo), "num");
      cell(tr, edge(br.upTo), "num");
      cell(tr, prev.upTo === br.upTo ? "" : "Changed");
      body.appendChild(tr);
    });

    return true;
  }

  /* ---------- seats and subscription ---------- */

  function money(n) {
    return "$" + Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 0 });
  }

  function day(iso) {
    if (!iso) return "not set";
    var d = new Date(iso + (String(iso).length === 10 ? "T12:00:00Z" : ""));
    return isNaN(d) ? "not set"
      : d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  }

  function detailRow(tbody, label, value) {
    var tr = document.createElement("tr");
    var th = document.createElement("th");
    th.setAttribute("scope", "row");
    th.textContent = label;
    var td = document.createElement("td");
    td.textContent = value;
    tr.appendChild(th); tr.appendChild(td);
    tbody.appendChild(tr);
  }

  function renderSubscription(inst) {
    var t = $("sub-detail");
    t.textContent = "";
    detailRow(t, "Institution", inst.institution);
    detailRow(t, "Term", day(inst.termStart) + " to " + day(inst.termEnd));
    detailRow(t, "Enrolled students", num(inst.enrollment));
    detailRow(t, "Seats licensed", num(inst.seats));
    detailRow(t, "Seats in use", num(inst.seatsUsed));
    detailRow(t, "Rate", inst.pricePerStudent === null ? "not set"
      : "$" + Number(inst.pricePerStudent).toFixed(2) + " per enrolled student, per year");
    if (inst.seats !== null && inst.pricePerStudent !== null) {
      detailRow(t, "Annual cost", money(inst.seats * inst.pricePerStudent));
    }
    show("panel-subscription");
  }

  async function setSeat(userId, suspend) {
    var r = await fetch("/api/institution", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userId: userId, suspend: suspend })
    });
    var data = await r.json();
    return { ok: r.ok, data: data };
  }

  function renderSeats(inst, students) {
    $("seats-intro").textContent = inst
      ? num(inst.seatsUsed) + " of " + num(inst.seats) + " seats in use. "
        + "Releasing a seat closes the filing tools for that student and keeps everything they saved."
      : "Releasing a seat closes the filing tools for that student and keeps everything they saved.";

    var body = $("seats-rows");
    body.textContent = "";
    students.forEach(function (s) {
      var tr = document.createElement("tr");
      cell(tr, s.email);
      cell(tr, day(s.joined));
      var state = cell(tr, s.suspended ? "Released" : "Active");
      if (s.suspended) state.className = "seat-off";

      var td = document.createElement("td");
      var button = document.createElement("button");
      button.type = "button";
      button.className = "btn btn-ghost btn-sm";
      button.textContent = s.suspended ? "Restore seat" : "Release seat";
      button.setAttribute("aria-label",
        (s.suspended ? "Restore the seat for " : "Release the seat for ") + s.email);
      button.addEventListener("click", async function () {
        button.disabled = true;
        var out = await setSeat(s.userId, !s.suspended);
        button.disabled = false;
        if (!out.ok) {
          say((out.data && out.data.error) || "That change could not be saved.", "note-stop");
          return;
        }
        s.suspended = out.data.suspended;
        state.textContent = s.suspended ? "Released" : "Active";
        state.className = s.suspended ? "seat-off" : "";
        button.textContent = s.suspended ? "Restore seat" : "Release seat";
        say(s.email + (s.suspended ? "'s seat is released." : "'s seat is restored."), "note-good");
      });
      td.appendChild(button);
      tr.appendChild(td);
      body.appendChild(tr);
    });

    $("seats-empty").hidden = students.length > 0;
    show("panel-seats");
  }

  async function institutionTab(user, which) {
    var res, data;
    try {
      res = await fetch("/api/institution", { credentials: "same-origin" });
      data = await res.json();
    } catch (e) {
      say("The subscription service did not respond. Try again in a moment.", "note-stop");
      return;
    }
    if (!res.ok) {
      say((data && data.error) || "That could not be loaded.", "note-stop");
      return;
    }

    var inst = (data.institutions || [])[0] || null;
    $("dash-role").textContent = ROLE_LABEL[user.role] || "Dashboard";

    if (which === "subscription") {
      $("dash-title").textContent = "Subscription";
      $("dash-sub").textContent = "What your institution licenses, and how much of it is in use.";
      if (!inst) { say("No subscription is on file for your institution.", "note-warn"); return; }
      renderSubscription(inst);
      return;
    }

    $("dash-title").textContent = "Student access";
    $("dash-sub").textContent = "Who holds a seat on your subscription.";
    renderSeats(inst, data.students || []);
  }

  async function start() {
    var user = null;
    try {
      user = await window.CF.session;
    } catch (e) {
      say("The account service did not respond. Try again in a moment.", "note-stop");
      return;
    }

    if (!user) {
      location.replace("account.html?next=" + encodeURIComponent("/dashboard.html"));
      return;
    }
    if (!window.CF.isStaff(user)) {
      say("This page is for Campus Filing staff. Your filing plans are on the account page.", "note-warn");
      return;
    }

    /* The tax year view is tax operations' own, and it needs no server
       call: the figures ship with the site. */
    var tab = new URLSearchParams(location.search).get("tab");

    if (tab === "seats" || tab === "subscription") {
      await institutionTab(user, tab);
      return;
    }

    if (tab === "taxyear") {
      if (user.role !== "tax_operations") {
        say("The tax year figures are for the tax content manager.", "note-warn");
        return;
      }

      /* Overrides first, so the table opens showing what is actually
         live rather than what shipped, and each edited cell can say who
         saved it. Applying twice is harmless, which is why this does not
         care whether content.js got there first. */
      var saved = {};
      if (window.CF && window.CF.content) {
        try {
          var published = await window.CF.content;
          if (window.CF.applyFigures) window.CF.applyFigures(published.figures || []);
          (published.figures || []).forEach(function (f) {
            saved[f.taxYear + ":" + f.figure] = f;
          });
        } catch (e) { /* the shipped figures still render */ }
      }

      $("dash-role").textContent = ROLE_LABEL[user.role];
      $("dash-title").textContent = "Tax year figures";
      $("dash-sub").textContent = "What the product calculates with. A saved change is live across the site immediately.";
      if (renderTaxYear(true, saved)) show("panel-taxyear");
      else say("The tax year figures could not be loaded.", "note-stop");
      return;
    }

    var res, data;
    try {
      res = await fetch("/api/usage", { credentials: "same-origin" });
      data = await res.json();
    } catch (e) {
      say("The reporting service did not respond. Try again in a moment.", "note-stop");
      return;
    }
    if (!res.ok) {
      say(data && data.error ? data.error : "That did not work. Try again in a moment.", "note-stop");
      return;
    }

    render(user, data.institutions || []);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
