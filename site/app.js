(function () {
  var CHECK_META = [
    { key: "off_curve", short: "Off-Curve ATA", title: "1. Off-Curve ML-DSA-44 PDA / ATA Readiness" },
    { key: "wire_limit", short: "8 KB Wire Cap", title: "2. TxV2 8 KB Wire Cap Readiness" },
    { key: "crypto_assumptions", short: "PQ Crypto", title: "3. Ed25519 vs Post-Quantum Crypto Coupling" },
    { key: "txv2_config", short: "TxV2 Config", title: "4. ComputeBudget vs TxV2 Header Config" },
    { key: "sdk_readiness", short: "SDK / Kit", title: "5. Web3.js v4 / Kit / ML-DSA Readiness" }
  ];

  var state = {
    data: null,
    category: "ALL",
    search: "",
    sort: "score_asc",
    expanded: new Set(["mrgnlabs/mrgn-ts"])
  };

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function gradeColor(grade) {
    if (grade === "READY") return "#14F195";
    if (grade === "PARTIAL") return "#F59E0B";
    if (grade === "AT RISK") return "#FB923C";
    return "#FF6B4A";
  }

  function gradeClass(grade) {
    return "grade-" + grade.replace(/\s+/g, "-");
  }

  function renderKpis(data) {
    var cs = data.check_stats;
    var el = document.getElementById("kpi-grid");
    var atRiskTotal = data.grade_counts["AT RISK"] + data.grade_counts.BROKEN;
    var cards = [
      {
        label: "Repos Audited",
        value: String(data.total_repos),
        cls: "",
        sub: data.grade_counts.READY + " READY · " + data.grade_counts.PARTIAL + " PARTIAL · " + atRiskTotal + " AT RISK/BROKEN"
      },
      {
        label: "Ecosystem Avg Score",
        value: data.avg_score + "/100",
        cls: data.avg_score >= 80 ? "pass" : data.avg_score >= 50 ? "partial" : "fail",
        sub: "5 objective checks x 20 pts each"
      },
      {
        label: "Off-Curve ATA Issues",
        value: cs.off_curve.non_pass_pct + "%",
        cls: cs.off_curve.non_pass_pct > 25 ? "fail" : "partial",
        sub: cs.off_curve.fail_count + " FAIL + " + cs.off_curve.partial_count + " PARTIAL of " + data.total_repos
      },
      {
        label: "Hardcode 1,232 B Cap",
        value: cs.wire_limit.fail_pct + "%",
        cls: "fail",
        sub: cs.wire_limit.fail_count + " repos cap tx size at 1,232 B"
      },
      {
        label: "Legacy ComputeBudget",
        value: cs.txv2_config.non_pass_pct + "%",
        cls: "fail",
        sub: cs.txv2_config.fail_count + " FAIL + " + cs.txv2_config.partial_count + " PARTIAL (0 fee on TxV2)"
      }
    ];
    el.innerHTML = cards.map(function (c) {
      return '<div class="kpi-card">' +
        '<div class="kpi-label">' + esc(c.label) + '</div>' +
        '<div class="kpi-value ' + c.cls + '">' + esc(c.value) + '</div>' +
        '<div class="kpi-sub">' + esc(c.sub) + '</div>' +
        '</div>';
    }).join("");
  }

  function renderCategories(data) {
    var seen = {};
    var cats = ["ALL"];
    data.repos.forEach(function (r) {
      if (!seen[r.category]) {
        seen[r.category] = true;
        cats.push(r.category);
      }
    });
    var el = document.getElementById("filter-pills");
    el.innerHTML = cats.map(function (c) {
      var count = c === "ALL" ? data.repos.length : data.repos.filter(function (r) { return r.category === c; }).length;
      var active = state.category === c ? "active" : "";
      var label = c === "ALL" ? "All Categories" : c;
      return '<button class="pill-btn ' + active + '" data-cat="' + esc(c) + '">' + esc(label) + ' (' + count + ')</button>';
    }).join("");
    el.querySelectorAll("button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.category = btn.getAttribute("data-cat");
        renderCategories(state.data);
        renderTable();
      });
    });
  }

  function getFilteredRepos() {
    var list = state.data.repos.slice();
    if (state.category !== "ALL") {
      list = list.filter(function (r) { return r.category === state.category; });
    }
    if (state.search.trim()) {
      var q = state.search.trim().toLowerCase();
      list = list.filter(function (r) {
        return r.name.toLowerCase().indexOf(q) !== -1 ||
          r.repo.toLowerCase().indexOf(q) !== -1 ||
          r.category.toLowerCase().indexOf(q) !== -1;
      });
    }
    list.sort(function (a, b) {
      if (state.sort === "score_asc") return (a.score - b.score) || (b.stars - a.stars);
      if (state.sort === "score_desc") return (b.score - a.score) || (b.stars - a.stars);
      if (state.sort === "stars_desc") return (b.stars - a.stars) || (b.score - a.score);
      return a.name.localeCompare(b.name);
    });
    return list;
  }

  function renderDetailHtml(repo) {
    var cards = CHECK_META.map(function (cm) {
      var chk = repo.checks[cm.key];
      var evHtml;
      if (chk.evidence && chk.evidence.length) {
        evHtml = '<div class="evidence-list">' + chk.evidence.map(function (ev) {
          return '<div class="evidence-item">' +
            '<a class="evidence-link" href="' + esc(ev.url) + '" target="_blank" rel="noopener noreferrer">' + esc(ev.file) + ':' + ev.line + '</a>' +
            '<div class="evidence-code">' + esc(ev.snippet) + '</div>' +
            '</div>';
        }).join("") + '</div>';
      } else {
        evHtml = '<div class="kpi-sub">No blocking pattern detected in ' + repo.files_scanned + ' scanned source files.</div>';
      }
      var fixHtml = chk.fix ? '<div class="detail-fix"><strong>Fix:</strong> ' + esc(chk.fix) + '</div>' : "";
      return '<div class="detail-card">' +
        '<div class="detail-card-head">' +
          '<span class="detail-check-title">' + esc(cm.title) + '</span>' +
          '<span class="status-pill status-' + chk.status + '">' + chk.status + ' (' + chk.points + '/20)</span>' +
        '</div>' +
        '<div class="detail-summary">' + esc(chk.summary) + '</div>' +
        fixHtml + evHtml +
        '</div>';
    }).join("");
    return '<div class="detail-grid">' + cards + '</div>';
  }

  function renderTable() {
    var tbody = document.getElementById("scoreboard-body");
    var repos = getFilteredRepos();
    if (!repos.length) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:32px;color:#9CA3AF;">No matching repositories found.</td></tr>';
      return;
    }

    var rows = [];
    repos.forEach(function (r, idx) {
      var isExp = state.expanded.has(r.repo);
      var checkCells = CHECK_META.map(function (cm) {
        var st = r.checks[cm.key].status;
        return '<td class="check-cell"><span class="status-pill status-' + st + '">' + st + '</span></td>';
      }).join("");

      rows.push(
        '<tr class="repo-row ' + (isExp ? "expanded" : "") + '" data-repo="' + esc(r.repo) + '">' +
          '<td class="rank-cell">' + (idx + 1) + '</td>' +
          '<td>' +
            '<div class="proto-name">' +
              '<span class="expand-caret">&#9654;</span>' +
              '<span>' + esc(r.name) + '</span>' +
            '</div>' +
            '<div class="proto-meta">' +
              '<a href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">' + esc(r.repo) + '</a>' +
              '<span>@' + esc(r.short_sha) + '</span>' +
              '<span>&#9733; ' + r.stars.toLocaleString() + '</span>' +
              '<span class="cat-tag">' + esc(r.category) + '</span>' +
            '</div>' +
          '</td>' +
          checkCells +
          '<td class="score-cell">' +
            '<div class="score-top">' +
              '<span class="score-num">' + r.score + '<span style="color:#6B7280;font-weight:500;font-size:12px">/100</span></span>' +
              '<span class="grade-badge ' + gradeClass(r.grade) + '">' + esc(r.grade) + '</span>' +
            '</div>' +
            '<div class="score-bar">' +
              '<div class="score-bar-fill" style="width:' + Math.max(4, r.score) + '%;background:' + gradeColor(r.grade) + '"></div>' +
            '</div>' +
          '</td>' +
        '</tr>'
      );

      if (isExp) {
        rows.push('<tr class="detail-row"><td colspan="8">' + renderDetailHtml(r) + '</td></tr>');
      }
    });

    tbody.innerHTML = rows.join("");
    tbody.querySelectorAll("tr.repo-row").forEach(function (tr) {
      tr.addEventListener("click", function () {
        var repo = tr.getAttribute("data-repo");
        if (state.expanded.has(repo)) state.expanded.delete(repo);
        else state.expanded.add(repo);
        renderTable();
      });
    });
  }

  function init(data) {
    state.data = data;
    document.getElementById("audit-date-pill").textContent = "Audited " + data.audit_date;
    document.getElementById("edgenet-pill").textContent = "Edgenet " + data.edgenet_version;
    renderKpis(data);
    renderCategories(data);
    renderTable();

    document.getElementById("search-input").addEventListener("input", function (e) {
      state.search = e.target.value;
      renderTable();
    });
    document.getElementById("sort-select").addEventListener("change", function (e) {
      state.sort = e.target.value;
      renderTable();
    });
  }

  if (window.SCOREBOARD_DATA) {
    init(window.SCOREBOARD_DATA);
  } else {
    fetch("../data/scoreboard.json")
      .then(function (r) { return r.json(); })
      .then(init)
      .catch(function (err) {
        document.getElementById("scoreboard-body").innerHTML =
          '<tr><td colspan="8" style="padding:24px;color:#FF6B4A;">Failed to load scoreboard data: ' + esc(err) + '</td></tr>';
      });
  }
})();
