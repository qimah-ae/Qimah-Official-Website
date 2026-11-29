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
  if (!focus.matches("input, select, button, a, summary")) focus.tabIndex = -1;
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

const enquiries = {
  quote: {
    sample: {
      Customer: "Mariam Al Noor",
      Service: "Villa design",
      Message:
        "Could you quote for redesigning our villa living room in Dubai?",
    },
    inbox: "Website form · Villa design quote from Mariam Al Noor",
    owner: "Layla · Studio coordinator handles new design projects.",
    task: "Tomorrow, 10:00 AM · Ask for the room dimensions and arrange a consultation.",
  },
  booking: {
    sample: {
      Customer: "Omar Hassan",
      Source: "WhatsApp",
      Message: "Can I book an apartment styling consultation this Friday?",
    },
    inbox: "WhatsApp · Appointment request from Omar Hassan",
    owner: "Sara · The booking coordinator checks the studio calendar.",
    task: "Today, 3:00 PM · Offer two consultation times and confirm the slot.",
  },
  urgent: {
    sample: {
      Customer: "Noor Khalid",
      Source: "Email",
      Message:
        "We haven’t received the revised quote and need it before tomorrow’s approval meeting.",
    },
    inbox: "Email · Existing customer needs a revised quote urgently",
    owner: "Amal · The account lead can find and approve the revision.",
    task: "Within one hour · Send the revised quote and confirm receipt.",
  },
};

function renderSample(list, sample) {
  list.replaceChildren();
  for (const [label, value] of Object.entries(sample)) {
    const term = document.createElement("dt");
    const detail = document.createElement("dd");
    term.textContent = label;
    detail.textContent = value;
    list.append(term, detail);
  }
}
renderSample(byId("web-sample"), enquiries.quote.sample);

const tap = byId("tap");
const tapStage = tap.closest(".nfc-stage");
const phoneProfile = byId("phone-profile");
const idlePhone = byId("phone-idle");
const tapStatus = byId("nfc-status");
const resetTap = byId("reset-tap");
const card = tapStage.querySelector(".nfc-card");
const cardProfiles = {
  business: {
    initials: "D&G",
    name: "Dune & Grain",
    subtitle: "Interiors studio · Dubai",
    services: "Villa design · Apartment styling · Design consultation",
    directions: "Alserkal Avenue, Dubai · Concept studio",
    email: "hello@duneandgrain.example",
    cardSubtitle: "Business Card",
  },
  executive: {
    initials: "LA",
    name: "Layla Al Mansoori",
    subtitle: "CEO · Dune & Grain",
    services: "Leadership profile · Studio partnerships · Speaking enquiries",
    directions: "Dubai · Meetings by appointment",
    email: "layla@duneandgrain.example",
    cardSubtitle: "CEO Card",
  },
  qimah: {
    initials: "Q",
    name: "Qimah",
    subtitle: "Digital Solutions · UAE",
    services: "Websites · NFC solutions · Lead automation · Consulting",
    directions: "UAE · Meetings by appointment",
    email: "",
    cardSubtitle: "Qimah Card",
  },
};
const profileActions = all("[data-profile]");
let cardPreset = "business";
let revealCard;
let cardTimer;
let cardMotion;

reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) {
    stopPreviewMotion();
    cardMotion?.cancel();
    revealCard?.();
    cancelArrival();
  }
});

tap.addEventListener("click", () => {
  if (tapStage.dataset.tapState !== "ready") return;

  tapStage.dataset.tapState = "reading";
  tap.setAttribute("aria-disabled", "true");
  tapStatus.textContent = "Reading the card…";

  if (!reducedMotion.matches && card.animate) {
    const from = card.getBoundingClientRect();
    const phone = tapStage.querySelector(".phone").getBoundingClientRect();
    const x = phone.left + phone.width * 0.16 - (from.left + from.width / 2);
    const y = phone.top + phone.height * 0.26 - (from.top + from.height / 2);
    cardMotion = card.animate(
      [
        { transform: "rotate(-7deg)" },
        {
          transform: `translate(${x}px,${y}px) rotate(5deg) scale(.72)`,
          offset: 0.5,
        },
        { transform: "rotate(-7deg)" },
      ],
      { duration: 640, easing: "cubic-bezier(.32,0,.28,1)" },
    );
  }
  cardTimer = setTimeout(() => revealCard?.(), 320);
  revealCard = () => {
    clearTimeout(cardTimer);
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

function resetCard() {
  clearTimeout(cardTimer);
  revealCard = null;
  cardMotion?.cancel();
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
  resetTap.disabled = true;
}

resetTap.addEventListener("click", () => {
  resetCard();
  tap.focus({ preventScroll: true });
});

for (const setting of ["preset", "tone", "finish"]) {
  const buttons = all(`[data-card-${setting}]`);
  for (const button of buttons) {
    button.addEventListener("click", () => {
      if (button.getAttribute("aria-pressed") === "true") return;
      resetCard();
      selectButton(buttons, button);
      const value = button.getAttribute(`data-card-${setting}`);
      card.dataset[setting] = value;
      if (setting !== "preset") return;
      cardPreset = value;
      phoneProfile.dataset.preset = value;
      const { initials, name, subtitle, cardSubtitle } = cardProfiles[value];
      byId("card-initials").textContent = initials;
      byId("card-initials").hidden = value === "qimah";
      byId("card-logo").hidden = value !== "qimah";
      byId("card-name").textContent = byId("profile-name").textContent = name;
      byId("profile-subtitle").textContent = subtitle;
      byId("card-subtitle").textContent = cardSubtitle;
    });
  }
}
let contactSaved = false;
for (const button of profileActions) {
  button.addEventListener("click", () => {
    selectButton(profileActions, button);
    const action = button.dataset.profile;
    const { name, services, directions, email } = cardProfiles[cardPreset];
    if (action === "contact") {
      contactSaved = !contactSaved;
      button.textContent = contactSaved
        ? "Remove saved contact"
        : "Save contact";
      byId("phone-result").textContent = contactSaved
        ? `Saved in this demo as ${name}${email ? ` · ${email}` : ""}`
        : "Removed from this demo’s contacts.";
      return;
    }
    byId("phone-result").textContent =
      action === "services" ? services : `Sample route: ${directions}.`;
  });
}

const inboxItems = [...all("#inbox li")];
const inboxStatus = byId("inbox-status");
const send = byId("send");
const nextLead = byId("advance-lead");
const webSend = byId("web-send");
const replay = byId("replay");
const leadButtons = all("[data-lead]");
const waitingSteps = inboxItems.map(
  (item) => item.querySelector("span").textContent,
);
let selectedLead = "quote";
let leadStep = -1;

function chooseLead(key) {
  selectedLead = key;
  selectButton(
    leadButtons,
    [...leadButtons].find((button) => button.dataset.lead === key),
  );
  renderSample(byId("automation-sample"), enquiries[key].sample);
  leadStep = -1;
  inboxStatus.textContent =
    "Start a sample to see how the right person gets the next task.";
  nextLead.disabled = true;
  replay.disabled = true;
  for (const [index, item] of inboxItems.entries()) {
    item.querySelector("span").textContent = waitingSteps[index];
    item.classList.remove("done");
    item.removeAttribute("aria-current");
  }
}

function advanceLead() {
  const { inbox, owner, task } = enquiries[selectedLead];
  const stages = [inbox, owner, task];
  leadStep += 1;
  const item = inboxItems[leadStep];
  item.querySelector("span").textContent = stages[leadStep];
  item.classList.add("done");
  for (const [index, entry] of inboxItems.entries()) {
    if (index === leadStep) entry.setAttribute("aria-current", "step");
    else entry.removeAttribute("aria-current");
  }
  inboxStatus.textContent = [
    "Message captured. Next, choose its owner.",
    "Owner assigned. Next, schedule the follow-up.",
    "Follow-up scheduled. Your team knows who replies and by when.",
  ][leadStep];
  nextLead.disabled = leadStep === stages.length - 1;
  if (nextLead.disabled && document.activeElement === nextLead) replay.focus();
  replay.disabled = false;
}

function startLead(key) {
  chooseLead(key);
  advanceLead();
}

chooseLead("quote");
for (const button of leadButtons) {
  button.addEventListener("click", () => chooseLead(button.dataset.lead));
}
send.addEventListener("click", () => startLead(selectedLead));
nextLead.addEventListener("click", advanceLead);
replay.addEventListener("click", () => {
  startLead(selectedLead);
  replay.focus();
});
webSend.addEventListener("click", () => {
  startLead("quote");
  navigateTo(byId("automation"));
});

const scenarios = [
  [
    "An installer sends quotes by email. Nobody tracks which customers opened a conversation or when to follow up, so jobs go cold.",
    "Create a simple quote pipeline with a named owner, a follow-up date, and a weekly list of open quotes.",
  ],
  [
    "Staff take appointments in WhatsApp and write them in separate calendars. Two customers can get the same slot, and missed visits go unnoticed.",
    "Use a shared calendar, set booking limits, and send reminders with a clear way to reschedule.",
  ],
  [
    "A shop sells items at the counter and through Instagram. Both teams promise the last unit because their stock counts disagree.",
    "Pick one inventory record, connect sales channels where practical, and flag low-stock items before accepting more orders.",
  ],
  [
    "A technician finishes a job but can’t close it until a manager finds the photos and signs off in a group chat.",
    "Give every job a checklist, a single place for photos, and an approval request that goes to the right person.",
  ],
  [
    "A salon changes locations, but old search listings still send customers to the previous address and phone number.",
    "Audit key listings, choose one source for opening hours and directions, and update the website and listings together.",
  ],
  [
    "A business pays for ads and gets calls, WhatsApp messages, and forms, but nobody knows which campaign led to a paying customer.",
    "Record the enquiry source, tie it to confirmed sales, and review cost per customer before moving the budget.",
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

const slides = [...all(".upcoming-slide")];
let slideIndex = 0;
function changeSlide(offset) {
  slideIndex = (slideIndex + offset + slides.length) % slides.length;
  for (const [index, slide] of slides.entries())
    slide.hidden = index !== slideIndex;
  const name = slides[slideIndex].querySelector(".eyebrow").textContent.trim();
  byId("slide-position").textContent =
    `${slideIndex + 1} / ${slides.length} · ${name}`;
}
byId("slide-prev").addEventListener("click", () => changeSlide(-1));
byId("slide-next").addEventListener("click", () => changeSlide(1));

const serviceSummary = byId("service-summary");
const serviceOptions = all('input[name="service"]');
function showService(option) {
  option.checked = true;
  byId("service-value").textContent = option.labels[0].textContent.trim();
}
for (const option of serviceOptions) {
  option.addEventListener("change", () => showService(option));
}
byId("service-picker").addEventListener("keydown", (event) => {
  if (event.key === "Escape" && byId("service-picker").open) {
    byId("service-picker").open = false;
    serviceSummary.focus();
  }
});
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
      const option = [...serviceOptions].find(
        (input) => input.value === link.dataset.service,
      );
      if (option) showService(option);
      byId("service-picker").open = false;
      contactStatus.textContent = "";
    }
    navigateTo(section, section.id === "contact" ? serviceSummary : null);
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
