const byId = (id) => document.getElementById(id);
const all = (selector) => document.querySelectorAll(selector);

function selectButton(group, selected) {
  for (const button of group) {
    button.setAttribute("aria-pressed", String(button === selected));
  }
}

const layoutButtons = all("[data-layout]:is(button)");
for (const button of layoutButtons) {
  button.addEventListener("click", () => {
    byId("browser").dataset.layout = button.dataset.layout;
    selectButton(layoutButtons, button);
  });
}

for (const button of all("[data-page]")) {
  button.addEventListener("click", () => {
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
tap.addEventListener("click", () => {
  byId("phone-idle").hidden = true;
  byId("phone-profile").hidden = false;
  tap.setAttribute("aria-expanded", "true");
  all("[data-profile]")[0].focus();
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
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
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
