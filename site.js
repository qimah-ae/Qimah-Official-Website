const byId = (id) => document.getElementById(id);
const all = (selector) => document.querySelectorAll(selector);

function selectButton(group, selected) {
  for (const button of group) {
    button.setAttribute("aria-pressed", String(button === selected));
  }
}

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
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
    for (const page of all(".studio-page")) page.hidden = page !== target;
    const heading = target.querySelector("h3");
    heading.tabIndex = -1;
    heading.focus();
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
const card = tapStage.querySelector(".nfc-card");
const reader = tapStage.querySelector(".reader");
const phoneProfile = byId("phone-profile");
const idlePhone = byId("phone-idle");
const tapStatus = byId("nfc-status");
let cardMotion;
let cardReturn;

reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) {
    stopPreviewMotion();
    cardMotion?.finish();
    cardReturn?.cancel();
  }
});

tap.addEventListener("click", async () => {
  if (tapStage.dataset.tapState === "reading") return;

  const firstTap = phoneProfile.inert;
  tapStage.dataset.tapState = "reading";
  tap.setAttribute("aria-disabled", "true");
  tapStatus.textContent = firstTap
    ? "Reading the card…"
    : "Reading the card again…";

  if (!reducedMotion.matches && card.animate) {
    const startTransform = getComputedStyle(card).transform;
    cardReturn?.cancel();
    const from = card.getBoundingClientRect();
    const to = (
      firstTap ? reader : phoneProfile.querySelector(".phone-cover")
    ).getBoundingClientRect();
    // Aim at the edge of the reader so the phone remains visible at contact.
    const x = to.left + to.width * 0.14 - (from.left + from.width / 2);
    const y = to.top + to.height * 0.45 - (from.top + from.height / 2);
    const contactTransform = `translate(${x}px, ${y}px) rotate(7deg) scale(.76)`;
    cardMotion = card.animate(
      [
        { transform: startTransform, filter: "brightness(1)" },
        { transform: contactTransform, filter: "brightness(1.28)" },
      ],
      { duration: 520, easing: "cubic-bezier(.4, 0, .24, 1)", fill: "both" },
    );
    await cardMotion.finished;
    cardMotion.cancel();
    cardMotion = null;
    if (!reducedMotion.matches) {
      cardReturn = card.animate(
        [
          { transform: contactTransform, filter: "brightness(1.28)" },
          {
            transform: getComputedStyle(card).transform,
            filter: "brightness(1)",
          },
        ],
        { duration: 560, easing: "cubic-bezier(.32, 0, .24, 1)" },
      );
    }
  }

  idlePhone.inert = true;
  phoneProfile.inert = false;
  tapStage.dataset.tapState = "connected";
  tap.setAttribute("aria-expanded", "true");
  tap.removeAttribute("aria-disabled");
  byId("tap-label").textContent = "Tap again";
  tapStatus.textContent = "Card read · Profile open";
  if (firstTap && document.activeElement === tap) {
    phoneProfile.querySelector("button").focus();
  }
});

const profileActions = all("[data-profile]");
const profileResults = {
  services: "Villa design · Apartment styling · Design consultation",
  directions:
    "Sample route: Enter Alserkal Avenue from 17th Street, then follow the courtyard signs to the concept studio.",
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
  location.hash = "automation";
  inboxStatus.tabIndex = -1;
  inboxStatus.focus({ preventScroll: true });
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
  button.addEventListener("click", () => showScenario(button));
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
for (const link of all("a[href='#contact']")) {
  link.addEventListener("click", () => {
    if (link.hasAttribute("data-service")) {
      serviceSelect.value = link.dataset.service;
      contactStatus.textContent = "";
    }
    serviceSelect.focus({ preventScroll: true });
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
