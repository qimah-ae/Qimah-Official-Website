const byId = (id) => document.getElementById(id);
const all = (selector) => document.querySelectorAll(selector);

function selectButton(group, selected) {
  for (const button of group) {
    button.setAttribute("aria-pressed", String(button === selected));
  }
}

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

if (document.documentElement.classList.contains("site-entering")) {
  const lines = [
    "Elevating You To The Top",
    "Where Ambition Reaches The Summit",
    "Every Summit Starts With A First Step",
    "Great Ideas Deserve Higher Ground",
    "See Your Business From A Higher Perspective",
    "Only A Few Make It To The Qimah",
  ];
  let index = Math.floor(Math.random() * lines.length);
  try {
    const previous = sessionStorage.getItem("qimah-intro-line");
    if (previous !== null && lines[Number(previous)]) {
      index = (Number(previous) + 1) % lines.length;
    }
    sessionStorage.setItem("qimah-intro-line", String(index));
  } catch {
    // The introduction remains available without browser storage.
  }
  byId("intro-line").textContent = lines[index];
}

const scrollCurtain = document.querySelector(".scroll-curtain");

function updateScrollCurtain() {
  const remaining =
    document.documentElement.scrollHeight - innerHeight - scrollY;
  scrollCurtain.style.setProperty(
    "--curtain-strength",
    String(Math.max(0, Math.min(1, remaining / 240))),
  );
}

window.addEventListener("scroll", updateScrollCurtain, { passive: true });
window.addEventListener("resize", updateScrollCurtain);
if ("ResizeObserver" in window)
  new ResizeObserver(updateScrollCurtain).observe(document.body);
updateScrollCurtain();

const revealTargets = all(
  ".deck-title, .section-head, .section > .stage, .upcoming-showcase, .process, .contact-grid",
);

if ("IntersectionObserver" in window && Element.prototype.animate) {
  const initialized = new WeakSet();
  const reveals = new Map();
  let previousY = scrollY;
  let scrollDirection = 1;
  let lastScroll = -Infinity;

  window.addEventListener(
    "scroll",
    () => {
      const y = scrollY;
      if (y === previousY) return;
      scrollDirection = Math.sign(y - previousY);
      previousY = y;
      lastScroll = performance.now();
    },
    { passive: true },
  );

  const horizontalEntrances = { nfc: -1, consulting: 1, process: -1 };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting, boundingClientRect } of entries) {
        if (!initialized.has(target)) {
          initialized.add(target);
          continue;
        }
        if (!isIntersecting) {
          if (
            boundingClientRect.bottom <= 0 ||
            boundingClientRect.top >= innerHeight
          ) {
            reveals.get(target)?.cancel();
          }
          continue;
        }
        if (
          reveals.has(target) ||
          reducedMotion.matches ||
          performance.now() - lastScroll > 220 ||
          target.contains(document.activeElement)
        )
          continue;

        const section = target.closest("section");
        const side = horizontalEntrances[section?.id];
        const horizontalDistance = innerWidth <= 760 ? 15 : 34;
        const axis = side ? "X" : "Y";
        const distance = side
          ? side * scrollDirection * horizontalDistance
          : scrollDirection * 34;

        const animation = target.animate(
          [
            {
              opacity: 0.28,
              transform: `translate${axis}(${distance}px) scale(.982)`,
            },
            {
              offset: 0.78,
              opacity: 1,
              transform: `translate${axis}(${distance * -0.055}px)`,
            },
            { opacity: 1, transform: "none" },
          ],
          {
            duration: 540,
            easing: "cubic-bezier(.2,.74,.24,1)",
            id: "scroll-reveal",
          },
        );
        reveals.set(target, animation);
        const cleanup = () => {
          if (reveals.get(target) === animation) reveals.delete(target);
        };
        animation.addEventListener("finish", cleanup, { once: true });
        animation.addEventListener("cancel", cleanup, { once: true });
      }
    },
    { rootMargin: "-72px 0px -168px 0px" },
  );

  for (const target of revealTargets) {
    observer.observe(target);
    target.addEventListener("focusin", () => reveals.get(target)?.cancel());
  }

  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) {
      for (const animation of reveals.values()) animation.cancel();
    }
  });
}

const servicePanels = [...all("[data-deck-panel]")];
const deckButtons = all("[data-deck-step]");
const deckIndexLinks = all(".deck-index a");
const deckToolbar = byId("deck-toolbar");
let serviceIndex = 0;

function showServicePanel(id) {
  const index = servicePanels.findIndex((panel) => panel.id === id);
  if (index === -1) return false;
  serviceIndex = index;
  servicePanels.forEach((panel, position) => {
    panel.hidden = position !== index;
  });
  for (const link of deckIndexLinks) {
    if (link.hash === `#${id}`) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
  byId("deck-position").textContent =
    `${String(index + 1).padStart(2, "0")} / ${String(servicePanels.length).padStart(2, "0")}`;
  byId("deck-name").textContent = servicePanels[index].dataset.deckPanel;
  for (const button of deckButtons) {
    const next = index + Number(button.dataset.deckStep);
    button.disabled = next < 0 || next >= servicePanels.length;
  }
  return true;
}

function syncServiceHash() {
  const id = location.hash.slice(1);
  if (!showServicePanel(id) && (id === "services" || !id)) {
    showServicePanel(servicePanels[0].id);
  }
}

showServicePanel(servicePanels[0].id);
syncServiceHash();
deckToolbar.hidden = false;

window.addEventListener("hashchange", () => {
  const id = location.hash.slice(1);
  const wasHidden = byId(id)?.hidden;
  syncServiceHash();
  if (wasHidden && servicePanels.some((panel) => panel.id === id)) {
    byId(id).scrollIntoView({ block: "start" });
  }
});

for (const button of deckButtons) {
  button.addEventListener("click", () => {
    const offset = Number(button.dataset.deckStep);
    const panel = servicePanels[serviceIndex + offset];
    if (!panel) return;
    navigateTo(panel, button, offset);
  });
}

let cancelArrival = () => {};

function navigateTo(section, focusTarget, deckOffset) {
  const oldPanel = servicePanels[serviceIndex];
  const switched = showServicePanel(section.id) && oldPanel !== section;
  const heading = byId(section.getAttribute("aria-labelledby")) || section;
  const destination = switched
    ? byId("services-title")
    : section.id === "top"
      ? section
      : heading;
  const hash = `#${section.id}`;
  const direction = destination.getBoundingClientRect().top < 0 ? -1 : 1;
  cancelArrival();
  if (location.hash !== hash) history.pushState(null, "", hash);
  const focus = focusTarget?.disabled ? heading : focusTarget || heading;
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
  if (switched && !reducedMotion.matches) {
    section.animate?.(
      [
        { opacity: 0.38, transform: `translateX(${(deckOffset || 1) * 14}px)` },
        { opacity: 1, transform: "none" },
      ],
      { duration: 380, easing: "cubic-bezier(.2,.7,.25,1)" },
    );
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
    channel: "Website form",
    subject: "Villa Redesign Quote",
    owner: "Layla · Studio coordinator",
    due: "Tomorrow, 10:00 AM",
    task: "Ask for room dimensions and arrange a consultation.",
  },
  booking: {
    sample: {
      Customer: "Omar Hassan",
      Source: "WhatsApp",
      Message: "Can I book an apartment styling consultation this Friday?",
    },
    channel: "WhatsApp",
    subject: "Styling Consultation",
    owner: "Sara · Booking coordinator",
    due: "Today, 3:00 PM",
    task: "Offer two consultation times and confirm the slot.",
  },
  urgent: {
    sample: {
      Customer: "Noor Khalid",
      Source: "Email",
      Message:
        "We haven’t received the revised quote and need it before tomorrow’s approval meeting.",
    },
    channel: "Email",
    subject: "Urgent Quote Revision",
    owner: "Amal · Account lead",
    due: "Within One Hour",
    task: "Send the revised quote and confirm receipt.",
  },
  visit: {
    sample: {
      Customer: "Hessa Al Suwaidi",
      Message:
        "Can someone visit our new café in Jumeirah before we decide on a layout?",
    },
    channel: "Website form",
    subject: "Café Site Visit",
    owner: "Yousef · Site coordinator",
    due: "Tomorrow, 11:30 AM",
    task: "Confirm the location and book a site visit with the designer.",
  },
  change: {
    sample: {
      Customer: "Zainab Farooq",
      Message: "Could we move Thursday’s material review to next week?",
    },
    channel: "WhatsApp",
    subject: "Material Review Reschedule",
    owner: "Sara · Booking coordinator",
    due: "Today, 4:00 PM",
    task: "Release the previous slot and offer two new times.",
  },
  referral: {
    sample: {
      Customer: "Kareem Abbas",
      Message:
        "I’m referring a client who needs help furnishing two holiday apartments.",
    },
    channel: "Partner email",
    subject: "Two-Apartment Referral",
    owner: "Rania · Partnerships lead",
    due: "Next Business Day",
    task: "Thank the partner and request an introduction with the client’s consent.",
  },
  support: {
    sample: {
      Customer: "Reem Al Mazrouei",
      Message:
        "The new cabinet door isn’t closing properly. Can you take a look?",
    },
    channel: "Aftercare form",
    subject: "Cabinet Aftercare",
    owner: "Tariq · Aftercare coordinator",
    due: "Within Two Hours",
    task: "Ask for a photo and confirm who will inspect the cabinet.",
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
const inspectCard = byId("inspect-card");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");

function faceCard(back) {
  card.classList.toggle("card-reversed", back);
  inspectCard.setAttribute("aria-pressed", String(back));
}

inspectCard.addEventListener("click", () =>
  faceCard(!card.classList.contains("card-reversed")),
);
card.addEventListener("pointermove", (event) => {
  if (
    !finePointer.matches ||
    reducedMotion.matches ||
    event.pointerType !== "mouse"
  )
    return;
  const { left, top, width, height } = card.getBoundingClientRect();
  const x = (event.clientX - left) / width;
  const y = (event.clientY - top) / height;
  card.style.setProperty("--card-pitch", `${(0.5 - y) * 13}deg`);
  card.style.setProperty("--card-yaw", `${(x - 0.5) * 15}deg`);
  card.style.setProperty("--card-light", `${x * 100}% ${y * 100}%`);
});
card.addEventListener("pointerleave", () => {
  for (const property of ["--card-pitch", "--card-yaw", "--card-light"]) {
    card.style.removeProperty(property);
  }
});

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

  faceCard(false);
  inspectCard.disabled = true;
  tapStage.dataset.tapState = "reading";
  tap.setAttribute("aria-disabled", "true");
  tapStatus.textContent = "Reading the card…";

  if (!reducedMotion.matches && card.animate) {
    const from = card.getBoundingClientRect();
    const phone = tapStage.querySelector(".phone").getBoundingClientRect();
    const x = phone.left + phone.width * 0.16 - (from.left + from.width / 2);
    const y = phone.top + phone.height * 0.26 - (from.top + from.height / 2);
    const resting = "rotate(-7deg)";
    const contact = `translate(${x}px,${y}px) rotate(5deg) rotateY(-24deg) scale(.75)`;
    cardMotion = card.animate(
      [
        { transform: resting, easing: "cubic-bezier(.35,.04,.25,1)" },
        { transform: contact, offset: 0.48 },
        {
          transform: contact,
          offset: 0.56,
          easing: "cubic-bezier(.3,.05,.21,1)",
        },
        { transform: resting },
      ],
      { duration: 780 },
    );
  }
  cardTimer = setTimeout(() => revealCard?.(), 405);
  revealCard = () => {
    clearTimeout(cardTimer);
    revealCard = null;
    idlePhone.inert = true;
    phoneProfile.inert = false;
    tapStage.dataset.tapState = "connected";
    tap.setAttribute("aria-expanded", "true");
    tapStatus.textContent = "Card read · Profile open";
    inspectCard.disabled = false;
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
  faceCard(false);
  inspectCard.disabled = false;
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

const leadDemo = byId("lead-demo");
const leadRecord = byId("lead-record");
const leadButtons = all("[data-lead]");
const leadProgress = [...all(".lead-progress li")];
const leadStatus = byId("inbox-status");
const replay = byId("replay");
let selectedLead = "quote";
let runningLead = null;
let leadTimers = [];

function clearLeadTimers() {
  leadTimers.forEach((timer) => clearTimeout(timer));
  leadTimers = [];
}

function chooseLead(key) {
  selectedLead = key;
  const { channel, sample } = enquiries[key];
  selectButton(
    leadButtons,
    [...leadButtons].find((button) => button.dataset.lead === key),
  );
  byId("lead-channel").textContent = channel;
  byId("lead-sender").textContent = sample.Customer;
  byId("lead-message").textContent = sample.Message;
}

function showLeadStep(step, enquiry) {
  const { channel, sample, subject, owner, due, task } = enquiry;
  leadDemo.dataset.step = String(step);
  byId("lead-count").textContent = "1 Enquiry";
  byId("lead-avatar").textContent = sample.Customer.split(" ")
    .slice(0, 2)
    .map((word) => word[0])
    .join("");
  byId("lead-subject").textContent = subject;
  byId("lead-detail").textContent = `${sample.Customer} · ${channel}`;
  byId("lead-owner").textContent = step >= 2 ? owner : "Assigning…";
  byId("lead-due").textContent = step === 3 ? due : "Pending";
  byId("lead-task").hidden = step !== 3;
  byId("lead-task").textContent = step === 3 ? task : "";
  for (const [index, item] of leadProgress.entries()) {
    item.classList.toggle("complete", index < step);
    if (index === step - 1) item.setAttribute("aria-current", "step");
    else item.removeAttribute("aria-current");
  }
  leadStatus.textContent =
    step === 3
      ? `${subject}. Assigned to ${owner}. Follow-up due ${due}. ${task}`
      : step === 2
        ? `Assigned to ${owner}.`
        : `Received ${subject} from ${sample.Customer}.`;
  if (step === 3) runningLead = null;
}

function sendLead(key) {
  clearLeadTimers();
  chooseLead(key);
  const enquiry = enquiries[key];
  runningLead = key;
  replay.disabled = false;
  replay.dataset.leadKey = key;
  if (reducedMotion.matches) {
    showLeadStep(3, enquiry);
    return;
  }
  showLeadStep(1, enquiry);
  leadRecord.getAnimations?.().forEach((animation) => animation.cancel());
  leadRecord.animate?.(
    [
      { transform: "translateY(7px)", opacity: 0.58 },
      { transform: "none", opacity: 1 },
    ],
    { duration: 280, easing: "ease-out" },
  );
  leadTimers = [
    setTimeout(() => showLeadStep(2, enquiry), 650),
    setTimeout(() => showLeadStep(3, enquiry), 1350),
  ];
}

for (const button of leadButtons) {
  button.addEventListener("click", () => chooseLead(button.dataset.lead));
}
byId("send").addEventListener("click", () => {
  sendLead(selectedLead);
  if (leadRecord.getBoundingClientRect().bottom > innerHeight) {
    byId("inbox-title").scrollIntoView({
      behavior: reducedMotion.matches ? "instant" : "smooth",
      block: "start",
    });
  }
});
replay.addEventListener("click", () => sendLead(replay.dataset.leadKey));
byId("web-send").addEventListener("click", () => {
  sendLead("quote");
  navigateTo(byId("automation"));
});
reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches && runningLead) {
    clearLeadTimers();
    leadRecord.getAnimations?.().forEach((animation) => animation.cancel());
    showLeadStep(3, enquiries[runningLead]);
  }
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
