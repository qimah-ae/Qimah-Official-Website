const byId = (id) => document.getElementById(id);
const all = (selector) => document.querySelectorAll(selector);

function selectButton(group, selected) {
  for (const button of group) {
    button.setAttribute("aria-pressed", String(button === selected));
  }
}

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let cancelArrival = () => {};

function navigateTo(section, focusTarget) {
  const heading = byId(section.getAttribute("aria-labelledby")) || section;
  const destination = section.id === "top" ? section : heading;
  const hash = `#${section.id}`;
  const direction = destination.getBoundingClientRect().top < 0 ? -1 : 1;
  cancelArrival();
  if (location.hash !== hash) history.pushState(null, "", hash);
  const focus = focusTarget || heading;
  if (!focus.matches("input, select, button, a")) focus.tabIndex = -1;
  focus.focus({ preventScroll: true });

  if (!reducedMotion.matches) {
    const controller = new AbortController();
    const arrive = () => {
      cancelArrival();
      const top = heading.getBoundingClientRect().top;
      if (top >= 0 && top < innerHeight * 0.7) {
        heading.animate?.(
          [
            {
              transform: `translateY(${direction * -9}px)`,
              textShadow: "0 0 28px #6bc8ffb0",
            },
            { transform: "none", textShadow: "0 0 0 transparent" },
          ],
          { duration: 340, easing: "cubic-bezier(.22,.65,.27,1)" },
        );
      }
    };
    const fallback = setTimeout(arrive, 850);
    cancelArrival = () => {
      clearTimeout(fallback);
      controller.abort();
    };
    document.addEventListener("scrollend", arrive, {
      once: true,
      signal: controller.signal,
    });
  }
  destination.scrollIntoView({
    behavior: reducedMotion.matches ? "instant" : "smooth",
    block: "start",
  });
}

const layoutButtons = all(".device-switch button");
const preview = byId("browser");
let frameMotion;
let outgoingPreview;

function stopPreviewMotion() {
  frameMotion?.cancel();
  outgoingPreview?.remove();
}

for (const button of layoutButtons) {
  button.addEventListener("click", () => {
    const nextLayout = button.dataset.layout;
    if (preview.dataset.layout === nextLayout) return;

    const before = preview.getBoundingClientRect();
    const beforeStyle = getComputedStyle(preview);
    const oldRadius = beforeStyle.borderRadius;
    const oldBorder = beforeStyle.borderWidth;
    const canAnimate = !reducedMotion.matches && preview.animate;
    stopPreviewMotion();

    if (canAnimate) {
      // Keep the previous composition visible while the new layout reflows.
      outgoingPreview = preview.cloneNode(true);
      outgoingPreview.removeAttribute("id");
      outgoingPreview
        .querySelectorAll("[id]")
        .forEach((node) => node.removeAttribute("id"));
      outgoingPreview.inert = true;
      outgoingPreview.setAttribute("aria-hidden", "true");
      outgoingPreview.classList.add("preview-outgoing");
      outgoingPreview.style.width = `${before.width}px`;
    }

    preview.dataset.layout = nextLayout;
    selectButton(layoutButtons, button);
    if (!canAnimate) return;

    const after = preview.getBoundingClientRect();
    const afterStyle = getComputedStyle(preview);
    const timing = { duration: 680, easing: "cubic-bezier(.45, 0, .2, 1)" };
    frameMotion = preview.animate(
      [
        {
          width: `${before.width}px`,
          height: `${before.height}px`,
          borderRadius: oldRadius,
          borderWidth: oldBorder,
        },
        {
          width: `${after.width}px`,
          height: `${after.height}px`,
          borderRadius: afterStyle.borderRadius,
          borderWidth: afterStyle.borderWidth,
        },
      ],
      timing,
    );
    preview.append(outgoingPreview);
    const snapshot = outgoingPreview;
    snapshot
      .animate(
        [
          { opacity: 1 },
          { opacity: 1, offset: 0.12 },
          { opacity: 0, offset: 0.8 },
          { opacity: 0 },
        ],
        timing,
      )
      .addEventListener("finish", () => snapshot.remove(), { once: true });
  });
}

window.addEventListener("resize", stopPreviewMotion);

for (const button of all("[data-page]")) {
  button.addEventListener("click", () => {
    stopPreviewMotion();
    const target = byId(`studio-${button.dataset.page}`);
    for (const page of all(".studio-page")) {
      page.hidden = page.inert = page !== target;
    }
    if (!reducedMotion.matches) {
      target.animate?.(
        [
          { opacity: 0.62, transform: "translateY(4px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 280, easing: "ease-out" },
      );
    }
    const heading = target.querySelector("h3");
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  });
}

const sample = {
  Customer: "Mariam Al Noor",
  Service: "Villa design",
  Message: "Could you quote for redesigning our villa living room in Dubai?",
};
for (const id of ["web-sample", "automation-sample"]) {
  const list = byId(id);
  for (const [label, value] of Object.entries(sample)) {
    const term = document.createElement("dt");
    const detail = document.createElement("dd");
    term.textContent = label;
    detail.textContent = value;
    list.append(term, detail);
  }
}

const tap = byId("tap");
const tapStage = tap.closest(".nfc-stage");
const phoneProfile = byId("phone-profile");
const idlePhone = byId("phone-idle");
const tapStatus = byId("nfc-status");
const resetTap = byId("reset-tap");
let revealCard;

reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) {
    stopPreviewMotion();
    revealCard?.();
    cancelArrival();
  }
});

tap.addEventListener("click", () => {
  if (tapStage.dataset.tapState !== "ready") return;

  tapStage.dataset.tapState = "reading";
  tap.setAttribute("aria-disabled", "true");
  tapStatus.textContent = "Reading the card…";

  const timer = setTimeout(() => revealCard?.(), 240);
  revealCard = () => {
    clearTimeout(timer);
    revealCard = null;
    idlePhone.inert = true;
    phoneProfile.inert = false;
    tapStage.dataset.tapState = "connected";
    tap.setAttribute("aria-expanded", "true");
    tapStatus.textContent = "Card read · Profile open";
    resetTap.disabled = false;
    if (document.activeElement === tap) {
      phoneProfile.querySelector("button").focus({ preventScroll: true });
    }
  };
  if (reducedMotion.matches) revealCard();
});

resetTap.addEventListener("click", () => {
  tapStage.dataset.tapState = "ready";
  idlePhone.inert = false;
  phoneProfile.inert = true;
  tap.setAttribute("aria-expanded", "false");
  tap.removeAttribute("aria-disabled");
  tapStatus.textContent = "Ready to tap";
  byId("phone-result").textContent = "";
  contactSaved = false;
  for (const button of profileActions)
    button.setAttribute("aria-pressed", "false");
  phoneProfile.querySelector('[data-profile="contact"]').textContent =
    "Save contact";
  tap.focus({ preventScroll: true });
  resetTap.disabled = true;
});

const profileActions = all("[data-profile]");
const profileResults = {
  services: "Villa design · Apartment styling · Design consultation",
  directions:
    "Sample route: Alserkal Avenue, 17th Street → courtyard → concept studio.",
};
let contactSaved = false;
for (const button of profileActions) {
  button.addEventListener("click", () => {
    selectButton(profileActions, button);
    const action = button.dataset.profile;
    if (action === "contact") {
      contactSaved = !contactSaved;
      button.textContent = contactSaved
        ? "Remove saved contact"
        : "Save contact";
      byId("phone-result").textContent = contactSaved
        ? "Saved in this demo as Dune & Grain · hello@duneandgrain.example"
        : "Removed from this demo’s contacts.";
      return;
    }
    byId("phone-result").textContent = profileResults[action];
  });
}

const leadSteps = [
  `Received: ${sample.Service} quote from ${sample.Customer}`,
  "Assigned to Layla, studio coordinator",
  "Task created: Layla to reply by the next business day",
];
const inboxItems = [...all("#inbox li")];
const waitingSteps = inboxItems.map((item) => item.textContent);
const inboxStatus = byId("inbox-status");
const send = byId("send");
const webSend = byId("web-send");
const replay = byId("replay");
let timer;

function startEnquiry() {
  clearTimeout(timer);
  for (const [index, item] of inboxItems.entries()) {
    item.textContent = waitingSteps[index];
    item.classList.remove("done");
  }
  send.disabled = true;
  webSend.disabled = true;
  replay.disabled = false;
  if (document.activeElement === send) replay.focus();
  inboxStatus.textContent = "Sending sample enquiry…";

  function advance(index) {
    const item = inboxItems[index];
    item.textContent = leadSteps[index];
    item.classList.add("done");
    inboxStatus.textContent = leadSteps[index];

    if (index + 1 < leadSteps.length) {
      timer = setTimeout(
        () => advance(index + 1),
        reducedMotion.matches ? 0 : 650,
      );
    } else {
      send.disabled = false;
      webSend.disabled = false;
    }
  }

  advance(0);
}

send.addEventListener("click", startEnquiry);
replay.addEventListener("click", startEnquiry);
webSend.addEventListener("click", () => {
  startEnquiry();
  navigateTo(byId("automation"));
});

const scenarios = [
  [
    "A WhatsApp enquiry arrives after hours, another comes through the website, and each waits for someone to remember to reply.",
    "Route both channels into a shared inbox, assign each enquiry to one owner, and flag any unanswered message after one business day.",
  ],
  [
    "The team copies client details from chat into a spreadsheet and then into a task board. The three records drift apart.",
    "Review which tools the team actually uses, choose one system for client records, and connect it to the task board for handoffs.",
  ],
  [
    "Customers find an old number in search and have to send a direct message to ask about hours, location, and services.",
    "Agree on one set of contact details, update the listings, and publish a mobile-friendly contact page with hours, directions, and a clear enquiry route.",
  ],
];
const scenarioButtons = all("[data-scenario]");
function showScenario(button) {
  selectButton(scenarioButtons, button);
  const [current, recommendation] = scenarios[Number(button.dataset.scenario)];
  byId("current-workflow").textContent = current;
  byId("recommended-workflow").textContent = recommendation;
}
for (const button of scenarioButtons) {
  button.addEventListener("click", () => {
    if (button.getAttribute("aria-pressed") === "true") return;
    showScenario(button);
    const comparison = byId("scenario-output");
    if (!reducedMotion.matches) {
      comparison.getAnimations?.().forEach((animation) => animation.cancel());
      comparison.animate?.([{ opacity: 0.6 }, { opacity: 1 }], {
        duration: 280,
        easing: "ease-out",
      });
    }
  });
}
showScenario(scenarioButtons[0]);

const processTabs = [...all(".process-steps [role='tab']")];

function openProcessStep(selected) {
  for (const tab of processTabs) {
    const active = tab === selected;
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
    byId(tab.getAttribute("aria-controls")).hidden = !active;
  }
}

for (const [index, tab] of processTabs.entries()) {
  tab.addEventListener("click", () => openProcessStep(tab));
  tab.addEventListener("keydown", (event) => {
    const destinations = {
      ArrowRight: (index + 1) % processTabs.length,
      ArrowLeft: (index - 1 + processTabs.length) % processTabs.length,
      Home: 0,
      End: processTabs.length - 1,
    };
    if (!Object.hasOwn(destinations, event.key)) return;
    event.preventDefault();
    const next = processTabs[destinations[event.key]];
    openProcessStep(next);
    next.focus();
  });
}

const serviceSelect = byId("service");
const contactStatus = byId("contact-status");
for (const link of all('a[href^="#"]:not(.skip)')) {
  link.addEventListener("click", (event) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const section = byId(link.hash.slice(1));
    if (!section) return;
    event.preventDefault();

    if (section.id === "contact" && link.hasAttribute("data-service")) {
      serviceSelect.value = link.dataset.service;
      contactStatus.textContent = "";
    }
    navigateTo(section, section.id === "contact" ? serviceSelect : null);
  });
}

const { whatsapp, phones } = window.qimahContact;
for (const phone of phones) {
  const link = document.createElement("a");
  link.href = `tel:${phone.number}`;
  link.textContent = phone.display;
  byId("phone-links").append(link);
}

byId("contact-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const service = form.get("service") || "General project enquiry";
  const message = [
    "Hello Qimah, I’d like to discuss a project.",
    `Service: ${service}`,
    `Name: ${form.get("name").trim()}`,
    `Email: ${form.get("email").trim()}`,
    `Project: ${form.get("project").trim()}`,
  ].join("\n");
  contactStatus.textContent = "Review and send your message in WhatsApp.";
  window.open(
    `https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`,
    "_blank",
    "noopener,noreferrer",
  );
});
