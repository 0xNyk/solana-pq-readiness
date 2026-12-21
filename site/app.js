(() => {
  const DATA = window.SCOREBOARD_DATA;
  if (!DATA || !Array.isArray(DATA.repos)) return;

  const $ = (s) => document.querySelector(s);
  const MINT = "#66efbf";
  const GOLD = "#efbc63";
  const ORANGE = "#ff986a";
  const RED = "#ff7979";

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function icon(d, n = 17) {
    return (
      '<svg aria-hidden="true" width="' +
      n +
      '" height="' +
      n +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
      d +
      '"/></svg>'
    );
  }

  // Hydrate header/hero metadata
  $("#edgenet-tag").textContent = "Edgenet " + DATA.edgenet_version;
  $("#date").innerHTML =
    icon("M4 5h16v16H4zM8 3v4m8-4v4M4 10h16", 16) +
    "<span>Audited " +
    esc(DATA.audit_date) +
    "</span>";
  $("#footer-meta").textContent =
    "Solana Edgenet " +
    DATA.edgenet_version +
    " · Static audit snapshot · " +
    DATA.audit_date;

  // Toolbar icons
  $(".search-box").insertAdjacentHTML(
    "afterbegin",
    icon("M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6", 16)
  );
  $("#export").insertAdjacentHTML(
    "afterbegin",
    icon("M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5", 16)
  );

  // Methodology dialog
  const CHECK_META = [
    { key: "off_curve", label: "Off-curve ML-DSA-44 PDA / ATA support" },
    { key: "wire_limit", label: "TxV2 8 KB wire cap (no hardcoded 1,232 B limit)" },
    { key: "crypto_assumptions", label: "Post-quantum signature abstraction" },
    { key: "txv2_config", label: "TxV2 header priority fee and CU config" },
    { key: "sdk_readiness", label: "Web3.js v4 / @solana/kit compatibility" },
  ];

  const dialog = $("#info");
  $("#methodology-list").innerHTML = CHECK_META.map(
    (c) => "<li>" + esc(c.label) + "</li>"
  ).join("");
  $("#methodology-btn").addEventListener("click", () => dialog.showModal());
  $("#close-info").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });

  // KPI strip
  const total = DATA.total_repos || DATA.repos.length;
  const gc = DATA.grade_counts || {};
  const readyCount = gc.READY || 0;
  const partialCount = gc.PARTIAL || 0;
  const atRiskCount = gc["AT RISK"] || 0;
  const brokenCount = gc.BROKEN || 0;
  const cs = DATA.check_stats || {};

  const bar = (v, c) => '<i style="width:' + v + "%;--c:" + c + '"></i>';
  const fmtPct = (v) => (Number.isInteger(v) ? String(v) : String(v)) + "%";

  const metrics = [
    {
      label: "Repositories audited",
      value: String(total),
      sub:
        readyCount +
        " ready · " +
        partialCount +
        " partial · " +
        (atRiskCount + brokenCount) +
        " at risk or broken",
      bars:
        bar((readyCount / total) * 100, MINT) +
        bar((partialCount / total) * 100, GOLD) +
        bar((atRiskCount / total) * 100, ORANGE) +
        bar((brokenCount / total) * 100, RED),
      icon: "M5 3h14v18H5a3 3 0 0 1 0-6h14M5 3v12M9 7h6",
    },
    {
      label: "Average score",
      value: DATA.avg_score + "<span> / 100</span>",
      sub: "5 checks x 20 points",
      bars: bar(DATA.avg_score, MINT),
      icon: "M3 18a10 10 0 1 1 18 0M12 14l5-6",
    },
    {
      label: "Off-curve ATA",
      value: fmtPct(cs.off_curve?.non_pass_pct ?? 33.3),
      sub:
        (cs.off_curve?.fail_count ?? 4) +
        " failed · " +
        (cs.off_curve?.partial_count ?? 6) +
        " partial",
      bars: bar(cs.off_curve?.non_pass_pct ?? 33.3, RED),
      icon: "M8 5a5 5 0 1 0 0 10M16 9a5 5 0 1 1 0 10M8 12h8",
    },
    {
      label: "1,232 B size cap",
      value: fmtPct(cs.wire_limit?.fail_pct ?? 28),
      sub: (cs.wire_limit?.fail_count ?? 9) + " hardcoded limits",
      bars: bar(cs.wire_limit?.fail_pct ?? 28, ORANGE),
      icon: "M3 6h18v12H3zM7 6v5m5-5v3m5-3v5",
    },
    {
      label: "Legacy CU budget",
      value: fmtPct(cs.txv2_config?.non_pass_pct ?? 46.7),
      sub:
        (cs.txv2_config?.fail_count ?? 13) +
        " failed · " +
        (cs.txv2_config?.partial_count ?? 1) +
        " partial",
      bars: bar(cs.txv2_config?.non_pass_pct ?? 46.7, GOLD),
      icon: "M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3",
    },
  ];

  $("#kpi-strip").innerHTML = metrics
    .map(
      (m) =>
        '<article><div class="flex">' +
        icon(m.icon, 16) +
        esc(m.label) +
        "</div><b>" +
        m.value +
        '</b><div class="bar ticks">' +
        m.bars +
        "</div><small>" +
        esc(m.sub) +
        "</small></article>"
    )
    .join("");

  // Self-hosted protocol/org logos in site/logos/<slug>.png
  const LOGO_FILES = {
      "LiteSVM/litesvm": "litesvm",
      "helius-labs/helius-sdk": "helius",
      "solana-program/token": "solana-program",
      "solana-program/token-2022": "solana-program",
      "solana-foundation/pay": "solana-foundation",
      "solana-foundation/surfpool": "solana-foundation",
      "solana-foundation/solana-web3.js": "solana-foundation",
      "rpcpool/yellowstone-grpc": "rpcpool",
      "solana-rpc/shipstern": "rpcpool",
      "anza-xyz/pinocchio": "anza",
      "anza-xyz/wallet-adapter": "anza",
      "anza-xyz/mollusk": "anza",
      "anza-xyz/wallet-standard": "anza",
      "anza-xyz/kit": "anza",
      "anza-xyz/solana-sdk": "anza",
      "anza-xyz/agave": "anza",
      "apfitzge/agave": "anza",
      "anza-xyz/agave-block-production": "anza",
      "solana-program/pq-key-registry": "solana-program",
      "LayerZero-Labs/LayerZero-v2": "layerzero",
      "sevenlabs-hq/carbon": "sevenlabs",
      "jup-ag/jupiter-quote-api-node": "jupiter",
      "jito-labs/jito-ts": "jito",
      "jito-foundation/stakenet": "jito",
      "metaplex-foundation/mpl-core": "metaplex",
      "metaplex-foundation/umi": "metaplex",
      "circlefin/solana-cctp-contracts": "circle",
      "igneous-labs/S": "sanctum",
      "tensor-foundation/marketplace": "tensor",
      "debridge-finance/debridge-solana-sdk": "debridge",
      "solana-mobile/mobile-wallet-adapter": "solana-mobile",
      "tkhq/sdk": "turnkey",
      "marinade-finance/marinade-ts-sdk": "marinade",
      "raydium-io/raydium-sdk-V2": "raydium",
      "solendprotocol/solana-program-library": "solend",
      "Ellipsis-Labs/phoenix-sdk": "ellipsis",
      "Kamino-Finance/klend-sdk": "kamino",
      "Kamino-Finance/kliquidity-sdk": "kamino",
      "LedgerHQ/app-solana": "ledger",
      "otter-sec/anchor": "anchor",
      "firedancer-io/firedancer": "firedancer",
      "switchboard-xyz/solana-sdk": "switchboard",
      "MeteoraAg/dlmm-sdk": "meteora",
      "openbook-dex/openbook-v2": "openbook",
      "magicblock-labs/ephemeral-rollups-sdk": "magicblock",
      "orca-so/whirlpools": "orca",
      "Lightprotocol/light-protocol": "light-protocol",
      "pyth-network/pyth-crosschain": "pyth",
      "Squads-Protocol/v4": "squads",
      "wormhole-foundation/wormhole-sdk-ts": "wormhole",
      "velocity-exchange/protocol-v2": "drift",
      "mrgnlabs/mrgn-ts": "marginfi",
      "codama-idl/codama": "codama",
      "gillsdk/gill": "gill",
      "regolith-labs/steel": "regolith",
      "solana-program/associated-token-account": "solana-program",
      "solana-program/stake": "solana-program",
      "metaplex-foundation/mpl-token-metadata": "metaplex",
      "metaplex-foundation/mpl-bubblegum": "metaplex",
      "Bonasa-Tech/manifest": "manifest",
      "Ellipsis-Labs/phoenix-v1": "ellipsis",
      "raydium-io/raydium-clmm": "raydium",
      "raydium-io/raydium-cp-swap": "raydium",
      "MeteoraAg/damm-v2-sdk": "meteora",
      "0dotxyz/marginfi-v2": "marginfi",
      "blockworks-foundation/mango-v4": "mango",
      "jito-foundation/restaking": "jito",
      "regolith-labs/ore": "regolith",
      "streamflow-finance/js-sdk": "streamflow",
      "solayer-labs/solayer-cli": "solayer",
      "mayan-finance/swap-sdk": "mayan",
      "solana-foundation/solana-attestation-service": "solana-foundation",
      "jito-foundation/jito-solana": "jito",
      "solana-foundation/kora": "solana-foundation",
      "helium/helium-program-library": "helium",
      "helius-labs/laserstream-sdk": "helius",
      "solflare-wallet/solflare-sdk": "solflare"
  };

  function getLogoFile(r) {
    const slug = LOGO_FILES[r.repo];
    return slug ? "logos/" + slug + ".png" : null;
  }

  // Monogram/symbol fallback logos for all 77 repos
  const LOGOS = {
    "mrgnlabs/mrgn-ts": ["[m]", "#eee", "#171717"],
    "anza-xyz/agave": ["A", "#202d29", MINT],
    "apfitzge/agave": ["PQ", "#163029", MINT],
    "orca-so/whirlpools": ["O", "#ffdf69", "#121212"],
    "Lightprotocol/light-protocol": ["*", "#eee", "#151515"],
    "pyth-network/pyth-crosschain": ["P", "#302841", "#dcc3ff"],
    "Squads-Protocol/v4": ["S", "#292929", "#ffffff"],
    "wormhole-foundation/wormhole-sdk-ts": ["W", "#eee", "#111111"],
    "MeteoraAg/dlmm-sdk": ["M", "#452530", "#ff9485"],
    "solana-program/token-2022": ["22", "#212121", MINT],
    "solana-program/token": ["T", "#1a2b25", MINT],
    "magicblock-labs/ephemeral-rollups-sdk": ["MB", "#372450", "#dabaff"],
    "otter-sec/anchor": ["An", "#203041", "#99caff"],
    "solana-foundation/solana-web3.js": ["W3", "#212121", MINT],
    "anza-xyz/kit": ["K", "#1b2c27", MINT],
    "helius-labs/helius-sdk": ["H", "#3c2119", "#ff8a5b"],
    "solana-foundation/pay": ["$", "#1c2c26", MINT],
    "rpcpool/yellowstone-grpc": ["YS", "#352e16", "#f3d26b"],
    "jup-ag/jupiter-quote-api-node": ["J", "#182f2a", "#7bf0c7"],
    "jito-labs/jito-ts": ["Ji", "#1e2e29", MINT],
    "jito-foundation/stakenet": ["SN", "#1e2e29", "#9ff4d6"],
    "anza-xyz/wallet-adapter": ["WA", "#24242c", "#d8d8e6"],
    "solana-mobile/mobile-wallet-adapter": ["SM", "#1e2c2a", MINT],
    "marinade-finance/marinade-ts-sdk": ["Ma", "#172d33", "#7cd4ec"],
    "raydium-io/raydium-sdk-V2": ["R", "#252145", "#b8a6ff"],
    "metaplex-foundation/umi": ["U", "#2b2135", "#e2b8ff"],
    "anza-xyz/wallet-standard": ["WS", "#232328", "#d4d4dc"],
    "Ellipsis-Labs/phoenix-sdk": ["Ph", "#3c231a", "#ff9e75"],
    "Kamino-Finance/klend-sdk": ["K", "#1b2b3d", "#8cc5ff"],
    "switchboard-xyz/solana-sdk": ["SB", "#202e3a", "#8fd3ff"],
    "firedancer-io/firedancer": ["FD", "#3d1e19", "#ff8466"],
    "anza-xyz/pinocchio": ["Pi", "#1e2e29", MINT],
    "anza-xyz/solana-sdk": ["SD", "#1d2c27", "#8cf5d0"],
    "LiteSVM/litesvm": ["LS", "#1a3028", MINT],
    "anza-xyz/mollusk": ["Mo", "#29223b", "#d1b3ff"],
    "solana-rpc/shipstern": ["VX", "#352e16", "#f3d26b"],
    "LedgerHQ/app-solana": ["Lg", "#27272c", "#f2f2f5"],
    "tkhq/sdk": ["TK", "#222536", "#a8c0ff"],
    "solana-foundation/surfpool": ["SP", "#162d33", "#73e0f5"],
    "velocity-exchange/protocol-v2": ["Dr", "#3b1c26", "#ff8ca8"],
    "openbook-dex/openbook-v2": ["OB", "#1e2a38", "#8bc4ff"],
    "Kamino-Finance/kliquidity-sdk": ["KL", "#1b2b3d", "#8cc5ff"],
    "tensor-foundation/marketplace": ["Tn", "#28282c", "#ffffff"],
    "igneous-labs/S": ["Sa", "#1a2d27", "#7ef2c8"],
    "solendprotocol/solana-program-library": ["Sv", "#232a36", "#9ec5ff"],
    "LayerZero-Labs/LayerZero-v2": ["LZ", "#262626", "#f0f0f0"],
    "circlefin/solana-cctp-contracts": ["CC", "#162f2b", "#7bf0c7"],
    "debridge-finance/debridge-solana-sdk": ["dB", "#2b2240", "#c9b3ff"],
    "metaplex-foundation/mpl-core": ["MC", "#2b2135", "#e2b8ff"],
    "sevenlabs-hq/carbon": ["Cb", "#252528", "#dcdce2"],
  };

  function getLogo(r) {
    if (LOGOS[r.repo]) return LOGOS[r.repo];
    const initials = r.name
      .split(/s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase();
    return [initials || "?", "#242424", "#eeeeee"];
  }

  // States and badges
  const STATES = {
    PASS: { label: "Pass", color: MINT, path: "M5 12l5 5 9-10" },
    PARTIAL: { label: "Partial", color: GOLD, path: "M5 12h14" },
    FAIL: { label: "Fail", color: RED, path: "M6 6l12 12M6 18 18 6" },
  };

  function badge(status) {
    const st = STATES[status] || STATES.FAIL;
    return (
      '<span class="state" role="img" aria-label="' +
      st.label +
      '" title="' +
      st.label +
      '" style="--c:' +
      st.color +
      '">' +
      icon(st.path, 15) +
      "</span>"
    );
  }

  // Legend badges
  const legend = $("#legend");
  ["PASS", "PARTIAL", "FAIL"].forEach((k) => {
    legend.insertAdjacentHTML(
      "beforeend",
      '<div class="flex">' + badge(k) + STATES[k].label + "</div>"
    );
  });

  // Categories
  const categorySelect = $("#category");
  const categories = [...new Set(DATA.repos.map((r) => r.category))];
  categories.forEach((c) => categorySelect.add(new Option(c, c)));

  function scoreInfo(score) {
    if (score === 0) return { label: "Broken", color: RED };
    if (score < 50) return { label: "At risk", color: ORANGE };
    if (score < 80) return { label: "Partial", color: GOLD };
    return { label: "Ready", color: MINT };
  }

  let visible = [];

  function renderDetails(r) {
    const commitUrl = r.url + "/commit/" + r.head_sha;
    const stars = typeof r.stars === "number" ? r.stars.toLocaleString("en-US") : "0";
    const files = typeof r.files_scanned === "number" ? r.files_scanned.toLocaleString("en-US") : "0";

    const checksHtml = CHECK_META.map((cm) => {
      const c = r.checks[cm.key];
      const evHtml =
        c.evidence && c.evidence.length
          ? '<div class="evidence-list">' +
            c.evidence
              .map(
                (ev) =>
                  '<div class="evidence-item"><a class="evidence-link" href="' +
                  esc(ev.url) +
                  '" target="_blank" rel="noopener noreferrer">' +
                  esc(ev.file) +
                  ":" +
                  esc(ev.line) +
                  "</a>" +
                  (ev.snippet
                    ? '<pre class="evidence-snippet">' + esc(ev.snippet) + "</pre>"
                    : "") +
                  "</div>"
              )
              .join("") +
            "</div>"
          : "";

      const fixHtml =
        c.fix && c.status !== "PASS"
          ? '<div class="check-fix"><strong>Fix:</strong> ' + esc(c.fix) + "</div>"
          : "";

      return (
        '<div class="check">' +
        '<div class="flex check-head">' +
        badge(c.status) +
        "<span>" +
        esc(cm.label) +
        "</span>" +
        '<span class="check-pts">' +
        c.points +
        "/20</span>" +
        "</div>" +
        '<div class="check-summary">' +
        esc(c.summary) +
        "</div>" +
        fixHtml +
        evHtml +
        "</div>"
      );
    }).join("");

    return (
      '<div class="details">' +
      '<div class="flex details-meta">' +
      "<span>" +
      esc(r.category) +
      "</span>" +
      "<span>·</span>" +
      "<span>" +
      esc(r.language) +
      "</span>" +
      "<span>·</span>" +
      "<span>" +
      stars +
      " stars</span>" +
      "<span>·</span>" +
      "<span>" +
      files +
      " files scanned</span>" +
      '<a class="mono" href="' +
      esc(commitUrl) +
      '" target="_blank" rel="noopener noreferrer">@' +
      esc(r.short_sha) +
      "</a>" +
      '<div class="meta-actions">' +
      '<a href="' +
      esc(r.url) +
      '" target="_blank" rel="noopener noreferrer">View on GitHub</a>' +
      '<a href="https://github.com/0xNyk/solana-pq-readiness" target="_blank" rel="noopener noreferrer">Submit Fix</a>' +
      "</div>" +
      "</div>" +
      checksHtml +
      "</div>"
    );
  }

  function render() {
    const q = $("#search-input").value.trim().toLowerCase();
    const cat = categorySelect.value;
    const sortVal = $("#sort").value;

    visible = DATA.repos
      .filter((r) => {
        if (cat && r.category !== cat) return false;
        if (!q) return true;
        return (
          r.name.toLowerCase().includes(q) ||
          r.repo.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          r.language.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortVal === "name") return a.name.localeCompare(b.name);
        if (sortVal === "high") return b.score - a.score || a.name.localeCompare(b.name);
        return a.score - b.score || a.name.localeCompare(b.name);
      });

    $("#repo-count").textContent = String(visible.length);
    $("#legend-summary").textContent =
      "Showing " + visible.length + " of " + total + " audited repositories";

    if (!visible.length) {
      $("#rows").innerHTML =
        '<div class="details">No matching repositories. Try a different name or category.</div>';
      return;
    }

    $("#rows").innerHTML = visible
      .map((r, i) => {
        const [glyph, bg, fg] = getLogo(r);
        const logoSrc = getLogoFile(r);
        const si = scoreInfo(r.score);
        const checksCells = CHECK_META.map((cm) => badge(r.checks[cm.key].status)).join("");
        const logoHtml = logoSrc
          ? '<span class="logo has-img" style="--bg:' +
            bg +
            ";--fg:" +
            fg +
            '"><img src="' +
            esc(logoSrc) +
            '" alt="' +
            esc(r.name) +
            ' logo" width="30" height="30" loading="lazy" decoding="async" onerror="this.parentElement.classList.remove(\'has-img\');this.remove();" /><span class="logo-fallback" aria-hidden="true">' +
            esc(glyph) +
            "</span></span>"
          : '<span class="logo" style="--bg:' +
            bg +
            ";--fg:" +
            fg +
            '">' +
            esc(glyph) +
            "</span>";
        return (
          '<button type="button" class="grid row" data-idx="' +
          i +
          '" aria-expanded="false">' +
          '<span class="identity">' +
          logoHtml +
          "<span>" +
          esc(r.name) +
          "<small>" +
          esc(r.repo) +
          "</small></span>" +
          "</span>" +
          checksCells +
          "<span>" +
          '<span class="score" style="--c:' +
          si.color +
          '"><em>' +
          r.score +
          "<span>/100</span></em>" +
          si.label +
          "</span>" +
          '<span class="bar track">' +
          bar(r.score, si.color) +
          "</span>" +
          "</span>" +
          '<span class="chev">' +
          icon("M6 9l6 6 6-6", 16) +
          "</span>" +
          "</button>"
        );
      })
      .join("");
  }

  $("#rows").addEventListener("click", (e) => {
    const btn = e.target.closest("button.row");
    if (!btn) return;
    const isOpen = btn.getAttribute("aria-expanded") === "true";
    btn.setAttribute("aria-expanded", String(!isOpen));
    if (isOpen) {
      if (btn.nextElementSibling && btn.nextElementSibling.classList.contains("details")) {
        btn.nextElementSibling.remove();
      }
      return;
    }
    const idx = Number(btn.getAttribute("data-idx"));
    const repo = visible[idx];
    if (!repo) return;
    btn.insertAdjacentHTML("afterend", renderDetails(repo));
  });

  $("#search-input").addEventListener("input", render);
  categorySelect.addEventListener("change", render);
  $("#sort").addEventListener("change", render);

  // CSV export
  $("#export").addEventListener("click", () => {
    const header = [
      "Protocol",
      "Repository",
      "Category",
      "Commit SHA",
      ...CHECK_META.map((c) => c.label),
      "Score",
      "Grade",
    ];
    const csvRows = [
      header,
      ...visible.map((r) => [
        r.name,
        r.repo,
        r.category,
        r.head_sha,
        ...CHECK_META.map((c) => r.checks[c.key].status),
        r.score,
        r.grade,
      ]),
    ]
      .map((row) => row.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(","))
      .join("\n");

    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csvRows], { type: "text/csv;charset=utf-8" }));
    a.download = "solana-pq-readiness.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  // Hero mint-dot parametric wave
  function drawWave() {
    const el = $("#hero-wave");
    if (!el) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (!w || !h) return;
    el.width = w * 2;
    el.height = h * 2;
    const ctx = el.getContext("2d");
    ctx.scale(2, 2);
    ctx.fillStyle = MINT;
    for (let j = 0; j < 35; j++) {
      for (let x = 0; x < w; x += 5) {
        const t = x / w;
        const u = j / 34;
        const y =
          h *
          (0.55 +
            0.18 * Math.sin(t * 7 - 1 + u * 2.7) +
            0.33 * (u - 0.5) +
            0.095 * Math.cos(t * 13 + 2 * u));
        ctx.globalAlpha =
          Math.max(0, Math.min(1, (t - 0.09) * 2.1, (1 - t) * 9)) *
          (0.15 + 0.8 * Math.pow(Math.sin(j * 0.13 + 2 * t), 2));
        ctx.beginPath();
        ctx.arc(x, y, 0.95, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }


  // PQ TxV2 Size & Breakage Simulator
  (function initSimulator() {
    const root = $("#simulator");
    if (!root) return;

    const PRESETS = {
      transfer: {
        pqSigners: 1,
        edSigners: 0,
        accounts: 2,
        luts: 0,
        ix: 1,
        data: 12,
        cu: 200000,
        fee: 5000,
        pkMode: "hash",
      },
      jupiter: {
        pqSigners: 1,
        edSigners: 0,
        accounts: 14,
        luts: 2,
        ix: 4,
        data: 260,
        cu: 400000,
        fee: 25000,
        pkMode: "hash",
      },
      multisig: {
        pqSigners: 2,
        edSigners: 0,
        accounts: 6,
        luts: 1,
        ix: 2,
        data: 180,
        cu: 300000,
        fee: 10000,
        pkMode: "hash",
      },
      hybrid: {
        pqSigners: 1,
        edSigners: 1,
        accounts: 8,
        luts: 1,
        ix: 3,
        data: 160,
        cu: 250000,
        fee: 15000,
        pkMode: "hash",
      },
    };

    const LEGACY_CAP = 1232;
    const FD_MTU = 4096;
    const TXV2_CAP = 8192;

    const wireFailRepos = DATA.repos.filter(
      (r) => r.checks && r.checks.wire_limit && r.checks.wire_limit.status === "FAIL"
    );
    const wireFailNames = wireFailRepos
      .slice()
      .sort((a, b) => a.score - b.score)
      .slice(0, 4)
      .map((r) => r.name);

    const els = {
      pqSigners: $("#sim-pq-signers"),
      edSigners: $("#sim-ed-signers"),
      accounts: $("#sim-accounts"),
      luts: $("#sim-luts"),
      ix: $("#sim-ix"),
      data: $("#sim-data"),
      cu: $("#sim-cu"),
      fee: $("#sim-fee"),
      valPq: $("#val-pq-signers"),
      valEd: $("#val-ed-signers"),
      valAccts: $("#val-accounts"),
      valLuts: $("#val-luts"),
      valIx: $("#val-ix"),
      valData: $("#val-data"),
      totalBytes: $("#sim-total-bytes"),
      statusPill: $("#sim-status-pill"),
      gaugeFill: $("#sim-gauge-fill"),
      thLegacy: $("#th-legacy"),
      thFd: $("#th-fd"),
      thTxv2: $("#th-txv2"),
      impact: $("#sim-impact"),
      breakdown: $("#sim-breakdown"),
      snippet: $("#sim-snippet"),
      copyBtn: $("#sim-copy-btn"),
    };

    let pkMode = "hash";
    const presetBtns = Array.from(root.querySelectorAll(".sim-preset"));
    const segBtns = Array.from(root.querySelectorAll(".sim-seg-btn"));

    function fmt(n) {
      return Number(n).toLocaleString("en-US");
    }

    function clearPresetHighlight() {
      presetBtns.forEach((b) => b.classList.remove("is-active"));
    }

    function setPkMode(mode) {
      pkMode = mode === "inline" ? "inline" : "hash";
      segBtns.forEach((b) => {
        b.classList.toggle("is-active", b.dataset.pkMode === pkMode);
      });
    }

    function applyPreset(key) {
      const p = PRESETS[key];
      if (!p) return;
      els.pqSigners.value = String(p.pqSigners);
      els.edSigners.value = String(p.edSigners);
      els.accounts.value = String(p.accounts);
      els.luts.value = String(p.luts);
      els.ix.value = String(p.ix);
      els.data.value = String(p.data);
      els.cu.value = String(p.cu);
      els.fee.value = String(p.fee);
      setPkMode(p.pkMode);
      presetBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.preset === key));
      update();
    }

    function update() {
      const pqSigners = parseInt(els.pqSigners.value, 10) || 0;
      const edSigners = parseInt(els.edSigners.value, 10) || 0;
      const accounts = parseInt(els.accounts.value, 10) || 1;
      const luts = parseInt(els.luts.value, 10) || 0;
      const ix = parseInt(els.ix.value, 10) || 1;
      const data = parseInt(els.data.value, 10) || 0;
      const cu = Math.max(0, parseInt(els.cu.value, 10) || 200000);
      const fee = Math.max(0, parseInt(els.fee.value, 10) || 0);

      els.valPq.textContent = String(pqSigners);
      els.valEd.textContent = String(edSigners);
      els.valAccts.textContent = String(accounts);
      els.valLuts.textContent = String(luts);
      els.valIx.textContent = String(ix);
      els.valData.textContent = fmt(data) + " B";

      // Wire byte math (Edgenet 5.0.0-alpha.2 / SIMD-0759)
      const headerBytes = 48 + 32; // TxV2 header + config mask (48 B) + recent blockhash (32 B)
      const pqSigBytes = pqSigners * 2420;
      const pqKeyBytes = pkMode === "inline" ? pqSigners * 1312 : 0;
      const edSigBytes = edSigners * 64;
      const accountBytes = accounts * 32;
      const lutBytes = luts * 38; // ~34 B LUT header + 4 indexed account bytes
      const ixBytes = ix * 4 + data;

      const totalBytes =
        headerBytes + pqSigBytes + pqKeyBytes + edSigBytes + accountBytes + lutBytes + ixBytes;

      els.totalBytes.textContent = fmt(totalBytes) + " B";

      // Gauge & thresholds
      const pct = Math.min(100, (totalBytes / TXV2_CAP) * 100);
      let pillText = "Fits Legacy + TxV2";
      let pillClass = "is-mint";
      let fillColor = MINT;

      if (totalBytes > TXV2_CAP) {
        pillText = "Exceeds 8,192 B TxV2 Cap";
        pillClass = "is-red";
        fillColor = RED;
      } else if (totalBytes > FD_MTU) {
        pillText = "Exceeds Firedancer 4 KB MTU";
        pillClass = "is-orange";
        fillColor = ORANGE;
      } else if (totalBytes > LEGACY_CAP) {
        pillText = "Exceeds 1,232 B Legacy Cap";
        pillClass = "is-gold";
        fillColor = GOLD;
      }

      els.statusPill.textContent = pillText;
      els.statusPill.className = "sim-status-pill " + pillClass;
      els.gaugeFill.style.width = pct.toFixed(2) + "%";
      els.gaugeFill.style.background = fillColor;

      els.thLegacy.className =
        "sim-th " + (totalBytes > LEGACY_CAP ? "is-exceeded" : "is-ok");
      els.thFd.className =
        "sim-th " +
        (totalBytes > FD_MTU ? "is-exceeded" : totalBytes > LEGACY_CAP ? "is-warn" : "is-ok");
      els.thTxv2.className =
        "sim-th " + (totalBytes > TXV2_CAP ? "is-exceeded" : "is-ok");

      // Dynamic impact note using live SCOREBOARD_DATA counts
      const failCount = wireFailRepos.length;
      const sampleList = wireFailNames.join(", ");
      let impactHtml = "";
      if (totalBytes <= LEGACY_CAP) {
        impactHtml =
          "<strong>0 of " +
          total +
          " audited repos</strong> reject this wire size. All " +
          failCount +
          " repos with hardcoded 1,232 B checks still pass when payloads stay under 1,232 B.";
      } else if (totalBytes <= FD_MTU) {
        impactHtml =
          "<strong>Breaks " +
          failCount +
          " of " +
          total +
          " audited repos</strong> that hardcode the 1,232 B packet cap (including " +
          esc(sampleList) +
          "). Fits Firedancer's 4,096 B FD_TXN_MTU and Edgenet TxV2.";
      } else if (totalBytes <= TXV2_CAP) {
        impactHtml =
          "<strong>Breaks " +
          failCount +
          " of " +
          total +
          " audited repos</strong> with hardcoded 1,232 B caps and exceeds Firedancer's current 4,096 B FD_TXN_MTU. Requires Edgenet TxV2 8 KB transport.";
      } else {
        impactHtml =
          "<strong>Exceeds Edgenet 5.0.0-alpha.2's 8,192 B TxV2 ceiling</strong> by " +
          fmt(totalBytes - TXV2_CAP) +
          " B. Reduce ML-DSA-44 signers, use 32 B address hashes, move accounts into LUTs, or split the flow.";
      }
      els.impact.innerHTML = impactHtml;

      // Wire breakdown chips
      const parts = [
        { label: "Header + blockhash", val: fmt(headerBytes) + " B" },
        {
          label: pkMode === "inline" ? "ML-DSA-44 sigs + keys" : "ML-DSA-44 sigs",
          val: fmt(pqSigBytes + pqKeyBytes) + " B",
        },
        { label: "Ed25519 sigs", val: fmt(edSigBytes) + " B" },
        { label: "Static accounts", val: fmt(accountBytes) + " B" },
        { label: "LUT lookups", val: fmt(lutBytes) + " B" },
        { label: "Ix headers + data", val: fmt(ixBytes) + " B" },
      ];
      els.breakdown.innerHTML = parts
        .map(
          (p) =>
            '<div class="sim-chip"><span>' +
            esc(p.label) +
            "</span><b>" +
            esc(p.val) +
            "</b></div>"
        )
        .join("");

      // Copy-paste TxV2 header config snippet
      const snippetText = [
        "// Wire: " + fmt(totalBytes) + " B / 8,192 B TxV2 (" + pqSigners + " ML-DSA-44, " + edSigners + " Ed25519)",
        "// TxV2 header config mask (replaces ComputeBudgetProgram ix)",
        "import {",
        "  createTransactionMessage,",
        "  pipe,",
        "  setTransactionMessageFeePayer,",
        '} from "@solana/kit";',
        "",
        "const txV2Message = pipe(",
        "  createTransactionMessage({ version: 2 }),",
        "  (m) => setTransactionMessageFeePayer(feePayerAddress, m),",
        "  (m) => ({",
        "    ...m,",
        "    configMask: {",
        "      computeUnitLimit: " + cu + ",",
        "      priorityFeeMicroLamports: " + fee + "n,",
        "      maxWireBytes: 8192,",
        "    },",
        "  })",
        ");",
      ].join("\n");
      els.snippet.textContent = snippetText;
    }

    presetBtns.forEach((btn) => {
      btn.addEventListener("click", () => applyPreset(btn.dataset.preset));
    });

    segBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        clearPresetHighlight();
        setPkMode(btn.dataset.pkMode);
        update();
      });
    });

    [
      els.pqSigners,
      els.edSigners,
      els.accounts,
      els.luts,
      els.ix,
      els.data,
      els.cu,
      els.fee,
    ].forEach((input) => {
      input.addEventListener("input", () => {
        clearPresetHighlight();
        update();
      });
    });

    els.copyBtn.addEventListener("click", async () => {
      const text = els.snippet.textContent || "";
      try {
        await navigator.clipboard.writeText(text);
      } catch (_) {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      els.copyBtn.textContent = "Copied";
      els.copyBtn.classList.add("is-copied");
      setTimeout(() => {
        els.copyBtn.textContent = "Copy";
        els.copyBtn.classList.remove("is-copied");
      }, 1600);
    });

    applyPreset("transfer");
  })();

  window.addEventListener("resize", drawWave);
  render();
  drawWave();

  // =========================================================================
  // Open Ecosystem PQ PRs Feed
  // =========================================================================
  (function initOpenPrsFeed() {
    const listEl = $("#pr-feed-list");
    const countEl = $("#pr-count");
    const quickCountEl = $("#quick-pr-count");
    const summaryEl = $("#pr-summary");
    const updatedEl = $("#pr-updated");
    const filtersEl = $("#pr-scope-filters");
    if (!listEl) return;

    const allPrs = Array.isArray(DATA.open_prs) ? DATA.open_prs : [];
    let activeScope = "all";

    if (quickCountEl) quickCountEl.textContent = String(allPrs.length);
    if (updatedEl && DATA.open_prs_updated_at) {
      updatedEl.textContent = "Verified " + DATA.open_prs_updated_at + " via GitHub API";
    }

    if (filtersEl) {
      const scopeCounts = {};
      allPrs.forEach((p) => {
        scopeCounts[p.scope] = (scopeCounts[p.scope] || 0) + 1;
      });
      filtersEl.querySelectorAll("[data-count-for]").forEach((badge) => {
        const key = badge.getAttribute("data-count-for");
        badge.textContent = String(key === "all" ? allPrs.length : (scopeCounts[key] || 0));
      });
    }

    function renderPrs() {
      const filtered =
        activeScope === "all"
          ? allPrs
          : allPrs.filter((p) => p.scope === activeScope);

      if (countEl) countEl.textContent = String(filtered.length);
      if (summaryEl) {
        summaryEl.textContent =
          "Showing " +
          filtered.length +
          " of " +
          allPrs.length +
          " open pull requests" +
          (activeScope === "all" ? "" : " in " + activeScope);
      }

      if (!filtered.length) {
        listEl.innerHTML = '<div class="empty">No open pull requests in this category.</div>';
        return;
      }

      listEl.innerHTML = filtered
        .map((p) => {
          const isDraft = p.status === "DRAFT";
          const statusCls = isDraft ? "pr-status is-draft" : "pr-status is-open";
          const statusLabel = isDraft ? "DRAFT" : "OPEN";
          return (
            '<a class="pr-row" href="' +
            esc(p.url) +
            '" target="_blank" rel="noopener noreferrer">' +
            '<div class="pr-row-main">' +
            '<div class="pr-row-top">' +
            '<span class="' +
            statusCls +
            '">' +
            statusLabel +
            "</span>" +
            '<span class="pr-repo">' +
            esc(p.repo) +
            "#" +
            esc(String(p.number)) +
            "</span>" +
            '<span class="pr-scope">' +
            esc(p.scope) +
            "</span>" +
            "</div>" +
            '<div class="pr-title">' +
            esc(p.title) +
            "</div>" +
            "</div>" +
            '<div class="pr-row-right">' +
            '<div class="pr-row-meta">' +
            '<span class="pr-author">@' +
            esc(p.author) +
            "</span>" +
            '<span class="pr-date">' +
            esc(p.updated_at) +
            "</span>" +
            "</div>" +
            '<span class="pr-ext-arrow" aria-hidden="true">&#8599;</span>' +
            "</div>" +
            "</a>"
          );
        })
        .join("");
    }

    if (filtersEl) {
      filtersEl.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-pr-scope]");
        if (!btn) return;
        activeScope = btn.getAttribute("data-pr-scope") || "all";
        filtersEl.querySelectorAll("button[data-pr-scope]").forEach((b) => {
          b.classList.toggle("is-active", b === btn);
        });
        renderPrs();
      });
    }

    renderPrs();
  })();

  (function initMainnetExposureFilters() {
    const filtersEl = document.getElementById("exposure-filters");
    const tableEl = document.getElementById("exposure-programs-table");
    if (!filtersEl || !tableEl) return;
    const rows = Array.from(tableEl.querySelectorAll("tbody tr[data-exp-class]"));
    filtersEl.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-exp-filter]");
      if (!btn) return;
      const mode = btn.getAttribute("data-exp-filter") || "ALL";
      filtersEl.querySelectorAll("button[data-exp-filter]").forEach((b) => {
        b.classList.toggle("is-active", b === btn);
      });
      rows.forEach((tr) => {
        const cls = tr.getAttribute("data-exp-class");
        tr.hidden = mode !== "ALL" && cls !== mode;
      });
    });
  })();
})();
