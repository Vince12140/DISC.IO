(() => {
  "use strict";

  const STORAGE_KEY = "discio_free_profile_v1";
  const AUDIT_KEY = "discio_free_audit_v1";
  const state = {
    route: "home",
    profile: null,
    questions: [],
    answers: {},
    index: 0
  };

  const styleMeta = {
    D: {
      name: "Drive",
      primaryLabel: "The Initiator",
      strengths: [
        "You may communicate with directness and urgency.",
        "You may help groups move from discussion to action.",
        "You may prefer clear goals and visible progress."
      ],
      stress: [
        "Slow decisions may feel frustrating.",
        "Too much process without movement may drain energy.",
        "Indirect communication may create impatience."
      ],
      growth: [
        "Pause long enough for quieter people to contribute.",
        "Ask one clarifying question before pushing for action.",
        "Separate speed from effectiveness when the situation is sensitive."
      ],
      others: [
        "Be direct, concise, and specific.",
        "Explain the goal, deadline, and decision needed.",
        "Avoid vague feedback or unnecessary delay."
      ]
    },
    I: {
      name: "Influence",
      primaryLabel: "The Connector",
      strengths: [
        "You may create energy, optimism, and social momentum.",
        "You may communicate through stories, enthusiasm, and connection.",
        "You may help people feel included and engaged."
      ],
      stress: [
        "Cold or overly rigid communication may feel discouraging.",
        "Isolation may reduce motivation.",
        "Negative group energy may affect focus."
      ],
      growth: [
        "Write down key details before moving to the next idea.",
        "Balance enthusiasm with follow-through.",
        "Give space for people who process quietly."
      ],
      others: [
        "Start with warmth and connection.",
        "Use examples, stories, and visible encouragement.",
        "Confirm next steps in writing."
      ]
    },
    S: {
      name: "Steadiness",
      primaryLabel: "The Stabilizer",
      strengths: [
        "You may bring patience, calm, and consistency.",
        "You may protect trust and reduce unnecessary tension.",
        "You may support people through change."
      ],
      stress: [
        "Sudden change may feel disruptive.",
        "High-pressure conflict may feel draining.",
        "Unclear expectations may create concern."
      ],
      growth: [
        "State your preference sooner instead of waiting.",
        "Practice saying no when too much is being added.",
        "Use small action steps when change is unavoidable."
      ],
      others: [
        "Use a calm tone and give time to adjust.",
        "Explain why change is happening.",
        "Show consistency and follow through."
      ]
    },
    C: {
      name: "Clarity",
      primaryLabel: "The Analyst",
      strengths: [
        "You may bring accuracy, structure, and careful thinking.",
        "You may identify risks before they become problems.",
        "You may prefer quality standards and clear information."
      ],
      stress: [
        "Vague directions may create friction.",
        "Rushed decisions may feel risky.",
        "Emotional pressure without facts may be difficult."
      ],
      growth: [
        "Share useful conclusions before every detail is perfect.",
        "Ask which details matter most for the decision.",
        "Allow room for experimentation when risk is low."
      ],
      others: [
        "Provide facts, requirements, and expectations.",
        "Allow time for review.",
        "Avoid pressuring for instant agreement without details."
      ]
    }
  };

  const blendLabels = {
    DI: "Drive–Influence: The Persuader",
    DC: "Drive–Clarity: The Strategist",
    DS: "Drive–Steadiness: The Protector",
    ID: "Influence–Drive: The Promoter",
    IS: "Influence–Steadiness: The Encourager",
    IC: "Influence–Clarity: The Presenter",
    SD: "Steadiness–Drive: The Practical Helper",
    SI: "Steadiness–Influence: The Supportive Connector",
    SC: "Steadiness–Clarity: The Coordinator",
    CD: "Clarity–Drive: The Precision Driver",
    CI: "Clarity–Influence: The Technical Communicator",
    CS: "Clarity–Steadiness: The Careful Supporter"
  };

  const $ = (id) => document.getElementById(id);
  const query = (selector) => document.querySelector(selector);
  const queryAll = (selector) => [...document.querySelectorAll(selector)];

  function logAudit(action, data = {}) {
    const log = JSON.parse(localStorage.getItem(AUDIT_KEY) || "[]");
    log.push({ at: new Date().toISOString(), action, data });
    localStorage.setItem(AUDIT_KEY, JSON.stringify(log.slice(-100)));
  }

  function getAgeMode(age) {
    if (!Number.isFinite(age)) return null;
    if (age >= 7 && age <= 12) return "child";
    if (age >= 13 && age <= 17) return "teen";
    if (age >= 18 && age <= 64) return "adult";
    if (age >= 65 && age <= 75) return "senior";
    return null;
  }

  function modeLabel(mode) {
    return {
      child: "Child Mode",
      teen: "Teen Mode",
      adult: "Adult Mode",
      senior: "Senior Mode"
    }[mode] || "Unknown Mode";
  }

  function setRoute(route) {
    state.route = route || "home";
    queryAll(".view").forEach(view => view.classList.toggle("active", view.id === state.route));
    queryAll("[data-route]").forEach(link => link.classList.toggle("active", link.dataset.route === state.route));
    window.location.hash = state.route;
    if (state.route === "results") renderResults();
    if (state.route === "coach") renderCoach();
    if (state.route === "assessment") initializeAssessmentView();
    query(".nav-links")?.classList.remove("open");
    query(".nav-toggle")?.setAttribute("aria-expanded", "false");
  }

  function setupRouting() {
    document.addEventListener("click", (event) => {
      const link = event.target.closest("[data-route]");
      if (!link) return;
      event.preventDefault();
      setRoute(link.dataset.route);
    });

    window.addEventListener("hashchange", () => {
      const route = location.hash.replace("#", "") || "home";
      if ($(route)) setRoute(route);
    });

    const initial = location.hash.replace("#", "") || "home";
    setRoute($(initial) ? initial : "home");
  }

  function setupNav() {
    const toggle = query(".nav-toggle");
    const links = query(".nav-links");
    if (!toggle || !links) return;
    toggle.addEventListener("click", () => {
      const open = links.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
  }

  function saveWorkingProfile(profile) {
    state.profile = profile;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  }

  function loadStoredProfile() {
    try {
      state.profile = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    } catch {
      state.profile = null;
    }
  }

  function setupStartForm() {
    const ageInput = $("age");
    const preview = $("modePreview");
    const adultConsent = $("adultConsent");
    const minorConsent = $("minorConsent");

    function updatePreview() {
      const age = Number(ageInput.value);
      const mode = getAgeMode(age);
      adultConsent.classList.add("hidden");
      minorConsent.classList.add("hidden");

      if (!mode) {
        preview.textContent = "Enter an age from 7 to 75.";
        return;
      }

      preview.textContent = `${modeLabel(mode)} selected. Scoring is the same model; wording and scenarios are age-adapted.`;
      if (age >= 18) adultConsent.classList.remove("hidden");
      if (age < 18) minorConsent.classList.remove("hidden");
    }

    ageInput.addEventListener("input", updatePreview);

    $("profileForm").addEventListener("submit", (event) => {
      event.preventDefault();

      const age = Number($("age").value);
      const mode = getAgeMode(age);
      const displayName = $("displayName").value.trim() || "DISC.IO User";
      const gender = $("gender").value;

      if (!mode) {
        alert("Please enter an age from 7 to 75.");
        return;
      }

      if (age >= 18 && !$("adultConsentCheck").checked) {
        alert("Please confirm consent before continuing.");
        return;
      }

      if (age < 18) {
        if (!$("guardianName").value.trim()) {
          alert("Parent/guardian name is required for users under 18.");
          return;
        }
        if (!$("guardianConsentCheck").checked || !$("childAssentCheck").checked) {
          alert("Parent/guardian consent and child/teen assent are required.");
          return;
        }
      }

      const profile = {
        id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
        createdAt: new Date().toISOString(),
        displayName,
        age,
        mode,
        gender,
        guardianName: age < 18 ? $("guardianName").value.trim() : "",
        answers: {},
        result: null
      };

      saveWorkingProfile(profile);
      logAudit("profile_started", { mode, age });
      setRoute("assessment");
    });

    updatePreview();
  }

  function initializeAssessmentView() {
    loadStoredProfile();

    if (!state.profile || !state.profile.mode) {
      $("assessmentLocked").classList.remove("hidden");
      $("assessmentApp").classList.add("hidden");
      return;
    }

    $("assessmentLocked").classList.add("hidden");
    $("assessmentApp").classList.remove("hidden");
    state.questions = window.DISCIO_QUESTIONS[state.profile.mode] || [];
    state.answers = state.profile.answers || {};
    state.index = Math.min(Object.keys(state.answers).length, state.questions.length - 1);
    $("assessmentTitle").textContent = `${modeLabel(state.profile.mode)} Assessment`;
    renderQuestion();
  }

  function setupAssessment() {
    $("resetAssessment").addEventListener("click", () => {
      if (!state.profile) return;
      if (!confirm("Reset assessment answers?")) return;
      state.profile.answers = {};
      state.profile.result = null;
      saveWorkingProfile(state.profile);
      state.answers = {};
      state.index = 0;
      logAudit("assessment_reset");
      renderQuestion();
    });

    $("backQuestion").addEventListener("click", () => {
      if (state.index > 0) {
        state.index -= 1;
        renderQuestion();
      }
    });

    $("questionForm").addEventListener("submit", (event) => {
      event.preventDefault();
      const q = state.questions[state.index];
      const selected = query(`input[name="answer_${q.id}"]:checked`);
      if (!selected) {
        alert("Select one answer to continue.");
        return;
      }

      state.answers[q.id] = Number(selected.value);
      state.profile.answers = state.answers;
      saveWorkingProfile(state.profile);

      if (state.index < state.questions.length - 1) {
        state.index += 1;
        renderQuestion();
      } else {
        const result = scoreProfile(state.questions, state.answers, state.profile);
        state.profile.result = result;
        saveWorkingProfile(state.profile);
        logAudit("assessment_completed", { primary: result.primary, secondary: result.secondary, confidence: result.confidence });
        setRoute("results");
      }
    });
  }

  function renderQuestion() {
    const q = state.questions[state.index];
    if (!q) return;

    const answeredCount = Object.keys(state.answers).length;
    const progress = Math.round((answeredCount / state.questions.length) * 100);
    $("questionCounter").textContent = `Question ${state.index + 1} of ${state.questions.length}`;
    $("progressPercent").textContent = `${progress}%`;
    $("progressBar").style.width = `${progress}%`;
    $("questionCategory").textContent = q.category.replace(/-/g, " ");
    $("questionText").textContent = q.text;

    const options = $("answerOptions");
    options.innerHTML = "";
    const selectedIndex = state.answers[q.id];

    q.options.forEach((option, index) => {
      const label = document.createElement("label");
      label.className = "answer-option";
      const input = document.createElement("input");
      input.type = "radio";
      input.name = `answer_${q.id}`;
      input.value = String(index);
      input.checked = selectedIndex === index;
      const span = document.createElement("span");
      span.textContent = option.text;
      label.append(input, span);
      options.append(label);
    });

    $("backQuestion").disabled = state.index === 0;
    $("nextQuestion").textContent = state.index === state.questions.length - 1 ? "Generate Results" : "Next";
  }

  function scoreProfile(questions, answers, profile) {
    const raw = { D: 0, I: 0, S: 0, C: 0 };
    let maxPerStyle = 0;
    let answered = 0;
    const categoryScores = {};

    questions.forEach((q) => {
      const answerIndex = answers[q.id];
      if (typeof answerIndex !== "number") return;
      const option = q.options[answerIndex];
      if (!option) return;
      answered += 1;
      maxPerStyle += 3;
      Object.keys(raw).forEach(k => {
        raw[k] += Number(option.weights[k] || 0);
      });
      categoryScores[q.category] ||= { D: 0, I: 0, S: 0, C: 0, n: 0 };
      Object.keys(raw).forEach(k => {
        categoryScores[q.category][k] += Number(option.weights[k] || 0);
      });
      categoryScores[q.category].n += 1;
    });

    const normalized = {};
    Object.keys(raw).forEach(k => {
      normalized[k] = maxPerStyle ? Math.round((raw[k] / maxPerStyle) * 100) : 0;
    });

    const ranked = Object.entries(normalized).sort((a, b) => b[1] - a[1]);
    const primary = ranked[0][0];
    const secondary = ranked[1][0];
    const topGap = ranked[0][1] - ranked[1][1];
    const responseCompleteness = answered / questions.length;
    const spread = ranked[0][1] - ranked[3][1];
    const confidence = Math.max(35, Math.min(99, Math.round((responseCompleteness * 70) + (Math.min(spread, 45) / 45 * 20) + (Math.min(topGap, 20) / 20 * 9))));

    return {
      profileId: profile.id,
      completedAt: new Date().toISOString(),
      mode: profile.mode,
      age: profile.age,
      raw,
      normalized,
      primary,
      secondary,
      blendKey: `${primary}${secondary}`,
      confidence,
      lowConfidence: topGap < 8 || confidence < 70,
      answered,
      totalQuestions: questions.length
    };
  }

  function renderResults() {
    loadStoredProfile();
    const result = state.profile?.result;
    if (!result) {
      $("noResults").classList.remove("hidden");
      $("resultsApp").classList.add("hidden");
      return;
    }

    $("noResults").classList.add("hidden");
    $("resultsApp").classList.remove("hidden");

    const primary = styleMeta[result.primary];
    const secondary = styleMeta[result.secondary];
    const blend = blendLabels[result.blendKey] || `${primary.name}–${secondary.name} Blend`;

    $("resultMode").textContent = modeLabel(result.mode);
    $("blendName").textContent = blend;
    $("resultSummaryText").textContent = summaryText(result, primary, secondary);

    setScore("D", result.normalized.D);
    setScore("I", result.normalized.I);
    setScore("S", result.normalized.S);
    setScore("C", result.normalized.C);

    fillList("strengthList", [...primary.strengths, `Your secondary ${secondary.name} pattern may add ${secondary.name.toLowerCase()} qualities to your style.`]);
    fillList("stressList", primary.stress);
    fillList("growthList", primary.growth);
    fillList("othersList", primary.others);

    $("confidenceText").textContent = result.lowConfidence
      ? `Confidence is ${result.confidence}/100. Your top scores are close, so this profile should be read as a starting point. Retaking later or adding adaptive follow-up questions would improve confidence.`
      : `Confidence is ${result.confidence}/100. Your responses show a reasonably clear primary and secondary pattern. Do not over-read this as fixed identity; behavior changes by context.`;
  }

  function summaryText(result, primary, secondary) {
    const ageTone = {
      child: "Your answers suggest",
      teen: "Your responses suggest",
      adult: "Your responses suggest",
      senior: "Your responses suggest"
    }[result.mode] || "Your responses suggest";

    return `${ageTone} a primary ${primary.name} pattern with secondary ${secondary.name}. You may prefer ${primary.name.toLowerCase()}-oriented situations first, while also showing ${secondary.name.toLowerCase()} as a supporting pattern.`;
  }

  function setScore(key, value) {
    $(`score${key}`).textContent = String(value);
    $(`bar${key}`).style.width = `${value}%`;
  }

  function fillList(id, items) {
    const list = $(id);
    list.innerHTML = "";
    items.forEach(item => {
      const li = document.createElement("li");
      li.textContent = item;
      list.append(li);
    });
  }

  function setupResultsActions() {
    $("exportResults").addEventListener("click", () => {
      loadStoredProfile();
      if (!state.profile?.result) {
        alert("No result to export.");
        return;
      }
      const payload = {
        exportedAt: new Date().toISOString(),
        profile: state.profile,
        auditLog: JSON.parse(localStorage.getItem(AUDIT_KEY) || "[]")
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `discio-result-${Date.now()}.json`;
      link.click();
      URL.revokeObjectURL(url);
      logAudit("result_exported");
    });

    $("deleteResults").addEventListener("click", () => {
      if (!confirm("Delete local DISC.IO data from this browser?")) return;
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(AUDIT_KEY);
      state.profile = null;
      state.answers = {};
      state.index = 0;
      renderResults();
      alert("Local data deleted.");
    });
  }

  function renderCoach() {
    loadStoredProfile();
    if (!state.profile?.result) {
      $("coachLocked").classList.remove("hidden");
      $("coachApp").classList.add("hidden");
      return;
    }
    $("coachLocked").classList.add("hidden");
    $("coachApp").classList.remove("hidden");
  }

  function setupCoach() {
    $("runCoach").addEventListener("click", () => {
      loadStoredProfile();
      const result = state.profile?.result;
      if (!result) return;

      const topic = $("coachTopic").value;
      const context = $("coachContext").value.trim();
      const primary = styleMeta[result.primary];
      const secondary = styleMeta[result.secondary];
      const output = buildCoachResponse(topic, context, result, primary, secondary);

      $("coachOutput").classList.remove("hidden");
      $("coachOutput").innerHTML = output;
      logAudit("coach_generated", { topic });
    });
  }

  function buildCoachResponse(topic, context, result, primary, secondary) {
    const modeIntro = result.mode === "child"
      ? "Here is a friendly way to think about it:"
      : result.mode === "teen"
        ? "Here is a practical way to handle it:"
        : "Recommended approach:";

    const topicAdvice = {
      communication: [
        `Lead with your ${primary.name} strength, but add one ${secondary.name} behavior so the message lands better.`,
        "Use clear intent, one main point, and a respectful close.",
        "Ask the other person what they need before deciding the next step."
      ],
      conflict: [
        "Pause before reacting. Name the problem without labeling the person.",
        "Use facts, feelings, and next steps as separate parts of the conversation.",
        "Aim for a repairable outcome rather than a win/lose result."
      ],
      motivation: [
        `Your ${primary.name} pattern may respond best when the goal fits that style.`,
        "Break the task into one visible next action.",
        "Use feedback that is specific, fair, and connected to progress."
      ],
      learning: [
        "Use examples that match the person's age and situation.",
        "Keep the instruction clear, then check understanding.",
        "Use a short follow-up question to confirm what support is needed."
      ],
      teamwork: [
        "Clarify roles before work begins.",
        "Balance speed, social connection, steadiness, and accuracy.",
        "Do one check-in before the deadline so issues do not pile up."
      ]
    }[topic];

    const contextLine = context
      ? `<p><strong>Your context:</strong> ${escapeHtml(context)}</p>`
      : "<p><strong>Your context:</strong> No extra context provided.</p>";

    return `
      <h2>${modeIntro}</h2>
      ${contextLine}
      <p>Your latest profile suggests <strong>${primary.name}</strong> with secondary <strong>${secondary.name}</strong>.</p>
      <ul>${topicAdvice.map(item => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
      <p><strong>Use this wording:</strong> “Here is what I’m trying to accomplish, here is what I need from you, and I want to make sure this works for both of us.”</p>
      <p class="disclaimer">This is coaching guidance, not a diagnosis or proof of fixed personality.</p>
    `;
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  document.addEventListener("DOMContentLoaded", () => {
    loadStoredProfile();
    setupNav();
    setupRouting();
    setupStartForm();
    setupAssessment();
    setupResultsActions();
    setupCoach();
  });
})();
