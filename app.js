const todayKey = new Date().toISOString().slice(0, 10);
const storageKey = "fitfuelapp-state";

const defaults = {
  profile: {
    name: "Sporter",
    goal: "Spiermassa opbouwen",
    calorieGoal: 2600,
    proteinGoal: 165,
    waterGoal: 2500
  },
  water: { [todayKey]: 750 },
  meals: [
    { id: crypto.randomUUID(), date: todayKey, type: "Ontbijt", name: "Skyr, oats en blauwe bessen", calories: 520, protein: 42, carbs: 58, fat: 12 },
    { id: crypto.randomUUID(), date: todayKey, type: "Snack", name: "Proteine shake", calories: 160, protein: 28, carbs: 4, fat: 2 }
  ],
  workouts: [
    { id: crypto.randomUUID(), date: todayKey, workout: "Upper body", exercise: "Incline dumbbell press", sets: 4, reps: 10, weight: 28 }
  ]
};

let state = loadState();
let deferredInstallPrompt = null;
let scannerStream = null;
let scannerTimer = null;
let barcodeDetector = null;
let scannerBusy = false;
let html5Scanner = null;
let html5ScannerRunning = false;
let html5ScannerLibraryPromise = null;
let cameraScannerActive = false;

if (window.location.search) {
  window.history.replaceState({}, "", window.location.pathname);
}

const views = {
  dashboard: "Dashboard",
  food: "Voeding",
  training: "Training",
  gyms: "Gyms",
  macroMenu: "Macro menu",
  plan: "Plan",
  profile: "Profiel"
};

const planner = [
  {
    title: "Ochtend",
    items: ["500 ml water", "Eiwitrijk ontbijt", "10 minuten stappen"]
  },
  {
    title: "Pre-workout",
    items: ["60-90g koolhydraten", "Cafeine alleen als nodig", "Training noteren"]
  },
  {
    title: "Na training",
    items: ["30-45g eiwit", "Grote maaltijd binnen 2 uur", "Gewicht/reps bijwerken"]
  },
  {
    title: "Avond",
    items: ["Macro's afronden", "Waterdoel checken", "Slaapmoment plannen"]
  }
];

const standardMeals = [
  { type: "Ontbijt", name: "Skyr power bowl", calories: 520, protein: 44, carbs: 58, fat: 12, note: "Skyr, havermout, bessen" },
  { type: "Lunch", name: "Kip rijst mealprep", calories: 680, protein: 52, carbs: 82, fat: 14, note: "Kipfilet, rijst, groente" },
  { type: "Diner", name: "Zalm aardappel bord", calories: 740, protein: 46, carbs: 62, fat: 32, note: "Zalm, aardappel, salade" },
  { type: "Snack", name: "Proteine shake banaan", calories: 310, protein: 32, carbs: 38, fat: 4, note: "Whey, banaan, melk" },
  { type: "Lunch", name: "Tonijn wrap", calories: 560, protein: 43, carbs: 54, fat: 18, note: "Wrap, tonijn, avocado" },
  { type: "Snack", name: "Kwark noten honing", calories: 430, protein: 34, carbs: 30, fat: 18, note: "Kwark, noten, honing" }
];

const gymMatches = [
  {
    id: "strength",
    title: "Krachtgym",
    fits: ["strength", "beginner"],
    search: "krachtgym powerlifting bodybuilding",
    facilities: ["Squat racks", "Vrije gewichten", "Cable stations", "Leg press"],
    reason: "Past bij spiermassa, progressive overload en zware compound lifts."
  },
  {
    id: "commercial",
    title: "Allround fitness",
    fits: ["strength", "beginner"],
    search: "fitness gym dumbbells machines",
    facilities: ["Machines", "Dumbbells", "Cardio", "Ruime openingstijden"],
    reason: "Goed voor beginner full-body, push/pull/legs en flexibel trainen."
  },
  {
    id: "hyrox",
    title: "Hyrox / functional",
    fits: ["hyrox"],
    search: "hyrox functional training gym",
    facilities: ["Sled push", "SkiErg", "Rower", "Wall balls"],
    reason: "Past bij conditieblokken, intervals en kracht-uithoudingsvermogen."
  },
  {
    id: "crossfit",
    title: "CrossFit box",
    fits: ["hyrox", "strength"],
    search: "crossfit box functional fitness",
    facilities: ["Barbells", "Rigs", "Coaching", "WOD ruimte"],
    reason: "Sterk voor techniek, groepsdruk en functionele kracht."
  },
  {
    id: "pilates",
    title: "Pilates studio",
    fits: ["pilates", "beginner"],
    search: "reformer pilates studio",
    facilities: ["Reformer", "Core training", "Mobiliteit", "Begeleiding"],
    reason: "Past bij core, houding, blessurepreventie en actieve recovery."
  },
  {
    id: "boutique",
    title: "Small group training",
    fits: ["beginner", "hyrox", "pilates"],
    search: "small group personal training",
    facilities: ["Coaching", "Schema controle", "Kleine groepen", "Techniek"],
    reason: "Goed als je begeleiding wilt bij opbouw en uitvoering."
  }
];

const macroRecipes = [
  { type: "Lunch", name: "Kip rijst bowl", calories: 690, protein: 55, carbs: 82, fat: 14, detail: "Kipfilet, jasmijnrijst, broccoli, yoghurt-knoflooksaus" },
  { type: "Diner", name: "Lean beef pasta", calories: 760, protein: 52, carbs: 92, fat: 18, detail: "Mager rundergehakt, volkoren pasta, tomatensaus" },
  { type: "Ontbijt", name: "Oats met whey", calories: 580, protein: 46, carbs: 72, fat: 12, detail: "Havermout, whey, banaan, pindakaas light" },
  { type: "Diner", name: "Zalm aardappel salade", calories: 720, protein: 44, carbs: 56, fat: 32, detail: "Zalm, aardappelen, spinazie, citroen dressing" },
  { type: "Snack", name: "Kwark crunch", calories: 420, protein: 38, carbs: 42, fat: 8, detail: "Magere kwark, granola, bessen" },
  { type: "Lunch", name: "Tonijn avocado wrap", calories: 560, protein: 42, carbs: 50, fat: 20, detail: "Tonijn, wrap, avocado, sla, mais" }
];

const readyMeals = [
  { type: "Kant-en-klaar", name: "Maaltijdsalade kip", calories: 560, protein: 38, carbs: 48, fat: 22, detail: "Pak extra kipfilet als eiwit nog laag staat" },
  { type: "Kant-en-klaar", name: "Proteine pudding + banaan", calories: 310, protein: 24, carbs: 42, fat: 4, detail: "Snel na training of als late snack" },
  { type: "Kant-en-klaar", name: "Sushi zalm box", calories: 650, protein: 34, carbs: 92, fat: 16, detail: "Veel carbs, handig rond training" },
  { type: "Kant-en-klaar", name: "Poke bowl kip", calories: 720, protein: 45, carbs: 86, fat: 20, detail: "Vraag saus apart voor betere controle" },
  { type: "Kant-en-klaar", name: "Skyr + notenmix", calories: 430, protein: 35, carbs: 28, fat: 18, detail: "Compacte eiwitrijke optie" },
  { type: "Kant-en-klaar", name: "Magnetronrijst + tonijn", calories: 520, protein: 36, carbs: 78, fat: 5, detail: "Droge, makkelijke mealprep zonder koken" }
];

const elements = {
  pageTitle: document.querySelector("#pageTitle"),
  dateLabel: document.querySelector("#dateLabel"),
  caloriesOut: document.querySelector("#caloriesOut"),
  proteinOut: document.querySelector("#proteinOut"),
  waterOut: document.querySelector("#waterOut"),
  volumeOut: document.querySelector("#volumeOut"),
  calorieMeter: document.querySelector("#calorieMeter"),
  proteinMeter: document.querySelector("#proteinMeter"),
  waterMeter: document.querySelector("#waterMeter"),
  volumeMeter: document.querySelector("#volumeMeter"),
  calorieMeta: document.querySelector("#calorieMeta"),
  proteinMeta: document.querySelector("#proteinMeta"),
  waterMeta: document.querySelector("#waterMeta"),
  volumeMeta: document.querySelector("#volumeMeta"),
  scoreArc: document.querySelector("#scoreArc"),
  scoreValue: document.querySelector("#scoreValue"),
  todayMeals: document.querySelector("#todayMeals"),
  mealList: document.querySelector("#mealList"),
  workoutList: document.querySelector("#workoutList"),
  weekChart: document.querySelector("#weekChart"),
  plannerGrid: document.querySelector("#plannerGrid"),
  profileForm: document.querySelector("#profileForm"),
  installButton: document.querySelector("#installButton"),
  standardMealGrid: document.querySelector("#standardMealGrid"),
  gymLocationInput: document.querySelector("#gymLocationInput"),
  gymScheduleSelect: document.querySelector("#gymScheduleSelect"),
  gymGrid: document.querySelector("#gymGrid"),
  macroTargetGrid: document.querySelector("#macroTargetGrid"),
  recipeSuggestionRow: document.querySelector("#recipeSuggestionRow"),
  readyMealSuggestionRow: document.querySelector("#readyMealSuggestionRow"),
  mealForm: document.querySelector("#mealForm"),
  scannerBox: document.querySelector("#scannerBox"),
  html5Scanner: document.querySelector("#html5Scanner"),
  scannerVideo: document.querySelector("#scannerVideo"),
  scannerStatus: document.querySelector("#scannerStatus"),
  scannerResult: document.querySelector("#scannerResult"),
  barcodeInput: document.querySelector("#barcodeInput"),
  startScannerButton: document.querySelector("#startScannerButton")
};

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => showView(button.dataset.view));
});

document.querySelector("#quickMealForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  addMeal({
    type: "Snel",
    name: form.get("name"),
    calories: numberValue(form.get("calories")),
    protein: numberValue(form.get("protein")),
    carbs: 0,
    fat: 0
  });
  event.currentTarget.reset();
});

document.querySelector("#mealForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  addMeal({
    type: form.get("type"),
    name: form.get("name"),
    calories: numberValue(form.get("calories")),
    protein: numberValue(form.get("protein")),
    carbs: numberValue(form.get("carbs")),
    fat: numberValue(form.get("fat")),
    barcode: form.get("barcode") || ""
  });
  event.currentTarget.reset();
});

document.querySelector("#workoutForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  state.workouts.unshift({
    id: crypto.randomUUID(),
    date: todayKey,
    workout: form.get("workout"),
    exercise: form.get("exercise"),
    sets: numberValue(form.get("sets")),
    reps: numberValue(form.get("reps")),
    weight: numberValue(form.get("weight"))
  });
  persist();
  render();
  event.currentTarget.reset();
});

elements.profileForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  state.profile = {
    name: form.get("name"),
    goal: form.get("goal"),
    calorieGoal: numberValue(form.get("calorieGoal")),
    proteinGoal: numberValue(form.get("proteinGoal")),
    waterGoal: numberValue(form.get("waterGoal"))
  };
  persist();
  render();
});

document.querySelector("#clearMealsButton").addEventListener("click", () => {
  state.meals = state.meals.filter((meal) => meal.date !== todayKey);
  persist();
  render();
});

document.querySelector("#clearWorkoutsButton").addEventListener("click", () => {
  state.workouts = state.workouts.filter((workout) => workout.date !== todayKey);
  persist();
  render();
});

document.querySelector("#resetDayButton").addEventListener("click", () => {
  state.meals = state.meals.filter((meal) => meal.date !== todayKey);
  state.workouts = state.workouts.filter((workout) => workout.date !== todayKey);
  state.water[todayKey] = 0;
  persist();
  render();
});

document.querySelectorAll("[data-water]").forEach((button) => {
  button.addEventListener("click", () => {
    state.water[todayKey] = Math.max(0, getWater() + Number(button.dataset.water));
    persist();
    render();
  });
});

document.querySelector("#startScannerButton").addEventListener("click", toggleScanner);
document.querySelector("#lookupBarcodeButton").addEventListener("click", () => {
  lookupBarcode(elements.barcodeInput.value.trim());
});

elements.barcodeInput.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  lookupBarcode(elements.barcodeInput.value.trim());
});

document.querySelector("#renderGymSearchButton").addEventListener("click", renderGymFinder);

document.addEventListener("click", (event) => {
  const standardMealButton = event.target.closest("[data-standard-meal]");
  if (standardMealButton) {
    const meal = standardMeals[Number(standardMealButton.dataset.standardMeal)];
    if (meal) addMeal({ ...meal });
    return;
  }

  const fillStandardMealButton = event.target.closest("[data-fill-standard-meal]");
  if (fillStandardMealButton) {
    const meal = standardMeals[Number(fillStandardMealButton.dataset.fillStandardMeal)];
    if (meal) fillMealForm(meal);
    return;
  }

  const saveScannedMealButton = event.target.closest("[data-save-scanned-meal]");
  if (saveScannedMealButton) {
    const meal = parseScannedMeal(saveScannedMealButton.dataset.saveScannedMeal);
    if (meal) addMeal(meal);
    return;
  }

  const fillScannedMealButton = event.target.closest("[data-fill-scanned-meal]");
  if (fillScannedMealButton) {
    const meal = parseScannedMeal(fillScannedMealButton.dataset.fillScannedMeal);
    if (meal) fillMealForm(meal);
    return;
  }

  const deleteButton = event.target.closest("[data-delete]");
  if (!deleteButton) return;
  const [type, id] = deleteButton.dataset.delete.split(":");
  state[type] = state[type].filter((item) => item.id !== id);
  persist();
  render();
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  elements.installButton.hidden = false;
});

elements.installButton.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  elements.installButton.hidden = true;
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

renderPlanner();
renderStandardMeals();
renderGymFinder();
renderProfile();
render();

function addMeal(meal) {
  state.meals.unshift({ id: crypto.randomUUID(), date: todayKey, ...meal });
  persist();
  render();
}

function showView(viewId) {
  document.querySelectorAll(".view").forEach((view) => view.classList.toggle("active", view.id === viewId));
  document.querySelectorAll("[data-view]").forEach((button) => {
    const active = button.dataset.view === viewId;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  elements.pageTitle.textContent = views[viewId];
}

function render() {
  const totals = getTotals();
  const profile = state.profile;
  const caloriePercent = percentage(totals.calories, profile.calorieGoal);
  const proteinPercent = percentage(totals.protein, profile.proteinGoal);
  const waterPercent = percentage(getWater(), profile.waterGoal);
  const volumeGoal = Math.max(6000, totals.volume || 1);
  const volumePercent = percentage(totals.volume, volumeGoal);
  const score = Math.round((Math.min(caloriePercent, 100) * 0.28) + (Math.min(proteinPercent, 100) * 0.32) + (Math.min(waterPercent, 100) * 0.18) + (Math.min(volumePercent, 100) * 0.22));

  elements.dateLabel.textContent = new Intl.DateTimeFormat("nl-NL", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
  elements.caloriesOut.value = Math.round(totals.calories);
  elements.proteinOut.value = Math.round(totals.protein);
  elements.waterOut.value = getWater();
  elements.volumeOut.value = Math.round(totals.volume);
  elements.calorieMeter.style.width = `${Math.min(caloriePercent, 120)}%`;
  elements.proteinMeter.style.width = `${Math.min(proteinPercent, 120)}%`;
  elements.waterMeter.style.width = `${Math.min(waterPercent, 120)}%`;
  elements.volumeMeter.style.width = `${Math.min(volumePercent, 100)}%`;
  elements.calorieMeta.textContent = `${Math.max(0, profile.calorieGoal - totals.calories).toFixed(0)} kcal over`;
  elements.proteinMeta.textContent = `${Math.max(0, profile.proteinGoal - totals.protein).toFixed(0)} g over`;
  elements.waterMeta.textContent = `${Math.max(0, profile.waterGoal - getWater()).toFixed(0)} ml over`;
  elements.volumeMeta.textContent = `${totals.sets} sets`;
  elements.scoreValue.textContent = score;
  elements.scoreArc.style.strokeDashoffset = String(302 - (302 * score) / 100);

  renderMeals();
  renderWorkouts();
  renderChart();
  renderMacroMenu();
}

function renderMeals() {
  const todaysMeals = state.meals.filter((meal) => meal.date === todayKey);
  elements.todayMeals.innerHTML = todaysMeals.length ? todaysMeals.slice(0, 4).map(mealTemplate).join("") : emptyTemplate("Nog geen maaltijden vandaag.");
  elements.mealList.innerHTML = todaysMeals.length ? todaysMeals.map(mealTemplate).join("") : emptyTemplate("Voeg je eerste maaltijd toe.");
}

function renderStandardMeals() {
  elements.standardMealGrid.innerHTML = standardMeals.map((meal, index) => `
    <article class="standard-meal-card">
      <div>
        <h3>${escapeHtml(meal.name)}</h3>
        <p>${escapeHtml(meal.note)}</p>
      </div>
      <div class="meal-tags">
        <span>${meal.calories} kcal</span>
        <span>${meal.protein}g eiwit</span>
        <span>${meal.carbs}g carbs</span>
        <span>${meal.fat}g vet</span>
      </div>
      <div class="top-actions">
        <button class="primary-button" type="button" data-standard-meal="${index}">Log</button>
        <button class="text-button" type="button" data-fill-standard-meal="${index}">Vul in</button>
      </div>
    </article>
  `).join("");
}

function renderWorkouts() {
  const todaysWorkouts = state.workouts.filter((workout) => workout.date === todayKey);
  elements.workoutList.innerHTML = todaysWorkouts.length ? todaysWorkouts.map((workout) => {
    const volume = workout.sets * workout.reps * workout.weight;
    return `
      <article class="list-item">
        <div>
          <h3>${escapeHtml(workout.exercise)}</h3>
          <p class="list-meta">${escapeHtml(workout.workout)} · ${workout.sets}x${workout.reps} · ${workout.weight}kg · ${volume.toFixed(0)}kg</p>
        </div>
        <button type="button" data-delete="workouts:${workout.id}" aria-label="Workout verwijderen">×</button>
      </article>
    `;
  }).join("") : emptyTemplate("Nog geen training gelogd.");
}

function renderChart() {
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const key = date.toISOString().slice(0, 10);
    const calories = state.meals.filter((meal) => meal.date === key).reduce((sum, meal) => sum + meal.calories, 0);
    return { label: new Intl.DateTimeFormat("nl-NL", { weekday: "short" }).format(date), calories };
  });
  const max = Math.max(state.profile.calorieGoal, ...days.map((day) => day.calories), 1);
  elements.weekChart.innerHTML = `
    <div class="bar-chart">
      ${days.map((day) => `
        <div class="bar">
          <i style="height:${Math.max(8, (day.calories / max) * 210)}px"></i>
          <span>${day.label}</span>
        </div>
      `).join("")}
    </div>
  `;
}

function renderPlanner() {
  elements.plannerGrid.innerHTML = planner.map((block) => `
    <article class="plan-card">
      <h3>${block.title}</h3>
      <ul>${block.items.map((item) => `<li>${item}</li>`).join("")}</ul>
    </article>
  `).join("");
}

function renderGymFinder() {
  const schedule = elements.gymScheduleSelect.value;
  const location = elements.gymLocationInput.value.trim() || "in de buurt";
  const cards = gymMatches
    .map((gym) => ({ ...gym, score: gym.fits.includes(schedule) ? 100 : 72 }))
    .sort((a, b) => b.score - a.score);

  elements.gymGrid.innerHTML = cards.map((gym) => {
    const query = encodeURIComponent(`${gym.search} ${location}`);
    return `
      <article class="gym-card">
        <div>
          <p class="eyebrow">${gym.score}% match</p>
          <h3>${gym.title}</h3>
          <p>${gym.reason}</p>
        </div>
        <div class="meal-tags">
          ${gym.facilities.map((facility) => `<span>${facility}</span>`).join("")}
        </div>
        <a class="primary-link" href="https://www.google.com/maps/search/${query}" target="_blank" rel="noreferrer">Zoek meerdere gyms</a>
      </article>
    `;
  }).join("");
}

function renderMacroMenu() {
  const target = getMacroTarget();
  elements.macroTargetGrid.innerHTML = `
    <span><strong>${Math.max(0, target.calories).toFixed(0)}</strong> kcal</span>
    <span><strong>${Math.max(0, target.protein).toFixed(0)}</strong>g eiwit</span>
    <span><strong>${Math.max(0, target.carbs).toFixed(0)}</strong>g carbs</span>
    <span><strong>${Math.max(0, target.fat).toFixed(0)}</strong>g vet</span>
  `;
  elements.recipeSuggestionRow.innerHTML = rankMealsForTarget(macroRecipes, target).slice(0, 4).map(macroMealTemplate).join("");
  elements.readyMealSuggestionRow.innerHTML = rankMealsForTarget(readyMeals, target).slice(0, 4).map(macroMealTemplate).join("");
}

function rankMealsForTarget(meals, target) {
  return [...meals].sort((a, b) => macroDistance(a, target) - macroDistance(b, target));
}

function macroDistance(meal, target) {
  return Math.abs(meal.calories - Math.max(250, target.calories)) / 35
    + Math.abs(meal.protein - Math.max(20, target.protein)) * 1.8
    + Math.abs(meal.carbs - Math.max(20, target.carbs)) * 0.6
    + Math.abs(meal.fat - Math.max(5, target.fat)) * 0.8;
}

function macroMealTemplate(meal) {
  const payload = encodeURIComponent(JSON.stringify(meal));
  return `
    <article class="macro-meal-card">
      <div>
        <p class="eyebrow">${escapeHtml(meal.type)}</p>
        <h3>${escapeHtml(meal.name)}</h3>
        <p>${escapeHtml(meal.detail)}</p>
      </div>
      <div class="meal-tags">
        <span>${meal.calories} kcal</span>
        <span>${meal.protein}g eiwit</span>
        <span>${meal.carbs}g carbs</span>
        <span>${meal.fat}g vet</span>
      </div>
      <button class="primary-button" type="button" data-save-scanned-meal="${payload}">Log maaltijd</button>
    </article>
  `;
}

function renderProfile() {
  elements.profileForm.name.value = state.profile.name;
  elements.profileForm.goal.value = state.profile.goal;
  elements.profileForm.calorieGoal.value = state.profile.calorieGoal;
  elements.profileForm.proteinGoal.value = state.profile.proteinGoal;
  elements.profileForm.waterGoal.value = state.profile.waterGoal;
}

async function startScanner() {
  if (!navigator.mediaDevices?.getUserMedia) {
    setScannerStatus("Camera is niet beschikbaar in deze browser. Gebruik handmatige barcode.");
    return;
  }

  await stopScanner({ silent: true });
  elements.scannerResult.classList.remove("active");
  elements.scannerResult.innerHTML = "";
  elements.scannerBox.hidden = false;
  setScannerStatus("Camera starten...");

  if (!("BarcodeDetector" in window)) {
    await startHtml5CameraScanner();
    return;
  }

  try {
    barcodeDetector = barcodeDetector || new BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"] });
    scannerStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
    elements.html5Scanner.hidden = true;
    elements.scannerVideo.hidden = false;
    elements.scannerVideo.srcObject = scannerStream;
    await elements.scannerVideo.play();
    cameraScannerActive = true;
    elements.startScannerButton.textContent = "Camera uit";
    setScannerStatus("Camera actief. Richt de barcode in het midden van het beeld.");
    scannerTimer = window.setInterval(scanVideoFrame, 450);
  } catch {
    await startHtml5CameraScanner();
  }
}

async function stopScanner(options = {}) {
  window.clearInterval(scannerTimer);
  scannerTimer = null;
  scannerBusy = false;
  if (html5ScannerRunning && html5Scanner) {
    try {
      await html5Scanner.stop();
      await html5Scanner.clear();
    } catch {
      // Ignore stop errors; the scanner may already be closed by the browser.
    }
  }
  html5ScannerRunning = false;
  if (scannerStream) {
    scannerStream.getTracks().forEach((track) => track.stop());
  }
  scannerStream = null;
  elements.scannerVideo.srcObject = null;
  elements.scannerVideo.hidden = false;
  elements.html5Scanner.hidden = true;
  elements.scannerBox.hidden = true;
  cameraScannerActive = false;
  elements.startScannerButton.textContent = "Camera";
  if (!options.silent) setScannerStatus("Camera scanner gestopt.");
}

async function toggleScanner() {
  if (cameraScannerActive) {
    await stopScanner();
    return;
  }
  await startScanner();
}

async function scanVideoFrame() {
  if (scannerBusy || !barcodeDetector || elements.scannerVideo.readyState < 2) return;
  scannerBusy = true;
  try {
    const codes = await barcodeDetector.detect(elements.scannerVideo);
    const code = codes[0]?.rawValue;
    if (code) {
      stopScanner();
      elements.barcodeInput.value = code;
      await lookupBarcode(code);
    }
  } catch {
    setScannerStatus("Barcode lezen lukt nog niet. Houd de code scherp in beeld.");
  } finally {
    scannerBusy = false;
  }
}

async function scanBarcodeImage(file) {
  try {
    let code = "";
    if ("BarcodeDetector" in window) {
      barcodeDetector = barcodeDetector || new BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"] });
      const bitmap = await createImageBitmap(file);
      const codes = await barcodeDetector.detect(bitmap);
      bitmap.close?.();
      code = codes[0]?.rawValue || "";
    } else {
      await loadHtml5Qrcode();
      const imageScanner = new Html5Qrcode("html5Scanner");
      code = await imageScanner.scanFile(file, true);
      await imageScanner.clear();
    }

    if (!code) {
      setScannerStatus("Geen barcode gevonden in de foto.");
      return;
    }
    elements.barcodeInput.value = code;
    await lookupBarcode(code);
  } catch {
    setScannerStatus("Foto scannen lukt niet. Probeer een scherpere foto of vul de barcode in.");
  }
}

async function startHtml5CameraScanner() {
  try {
    setScannerStatus("Camera scanner laden...");
    await loadHtml5Qrcode();
    elements.scannerVideo.hidden = true;
    elements.html5Scanner.hidden = false;
    html5Scanner = html5Scanner || new Html5Qrcode("html5Scanner");
    await html5Scanner.start(
      { facingMode: "environment" },
      { fps: 12, qrbox: { width: 260, height: 150 }, aspectRatio: 1.777 }
      ,
      async (decodedText) => {
        if (!decodedText) return;
        elements.barcodeInput.value = decodedText;
        await stopScanner({ silent: true });
        await lookupBarcode(decodedText);
      }
    );
    html5ScannerRunning = true;
    cameraScannerActive = true;
    elements.startScannerButton.textContent = "Camera uit";
    setScannerStatus("Camera actief. Richt de barcode in het scanvak.");
  } catch {
    elements.scannerVideo.hidden = false;
    elements.html5Scanner.hidden = true;
    try {
      scannerStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      elements.scannerVideo.srcObject = scannerStream;
      await elements.scannerVideo.play();
      cameraScannerActive = true;
      elements.startScannerButton.textContent = "Camera uit";
      setScannerStatus("Camera-preview actief, maar automatische herkenning lukt niet. Vul de barcode handmatig in.");
    } catch {
      elements.scannerBox.hidden = true;
      setScannerStatus("Camera starten lukt niet. Controleer cameratoestemming of vul de barcode handmatig in.");
    }
  }
}

function loadHtml5Qrcode() {
  if (window.Html5Qrcode) return Promise.resolve();
  if (html5ScannerLibraryPromise) return html5ScannerLibraryPromise;
  html5ScannerLibraryPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js";
    script.async = true;
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
  return html5ScannerLibraryPromise;
}

async function lookupBarcode(code) {
  if (!code) {
    setScannerStatus("Vul eerst een barcode in.");
    return;
  }

  setScannerStatus(`Barcode ${code} zoeken...`);
  try {
    const response = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,brands,nutriments`);
    if (!response.ok) throw new Error("Product lookup failed");
    const data = await response.json();
    if (!data.product) {
      setScannerStatus("Product niet gevonden. De barcode is wel ingevuld.");
      fillMealForm({ type: "Snack", name: `Barcode ${code}`, calories: 0, protein: 0, carbs: 0, fat: 0, barcode: code });
      return;
    }

    const meal = productToMeal(data.product, code);
    fillMealForm(meal);
    renderScannerResult(meal);
    setScannerStatus("Product gevonden. Controleer de waarden per 100g en sla op.");
  } catch {
    setScannerStatus("Product ophalen lukt niet. Controleer internet of vul de macro's handmatig in.");
  }
}

function productToMeal(product, code) {
  const nutriments = product.nutriments || {};
  const name = product.product_name || product.brands || `Barcode ${code}`;
  return {
    type: "Snack",
    name,
    calories: Math.round(numberValue(nutriments["energy-kcal_100g"] || nutriments["energy-kcal"])),
    protein: roundMacro(nutriments.proteins_100g || nutriments.proteins),
    carbs: roundMacro(nutriments.carbohydrates_100g || nutriments.carbohydrates),
    fat: roundMacro(nutriments.fat_100g || nutriments.fat),
    barcode: code
  };
}

function fillMealForm(meal) {
  elements.mealForm.type.value = meal.type || "Snack";
  elements.mealForm.name.value = meal.name || "";
  elements.mealForm.calories.value = meal.calories ?? 0;
  elements.mealForm.protein.value = meal.protein ?? 0;
  elements.mealForm.carbs.value = meal.carbs ?? 0;
  elements.mealForm.fat.value = meal.fat ?? 0;
  elements.mealForm.barcode.value = meal.barcode || "";
}

function renderScannerResult(meal) {
  const payload = encodeURIComponent(JSON.stringify(meal));
  elements.scannerResult.classList.add("active");
  elements.scannerResult.innerHTML = `
    <strong>${escapeHtml(meal.name)}</strong>
    <p>${meal.calories} kcal · ${meal.protein}g eiwit · ${meal.carbs}g carbs · ${meal.fat}g vet per 100g</p>
    <div class="top-actions">
      <button class="primary-button" type="button" data-save-scanned-meal="${payload}">Opslaan</button>
      <button class="text-button" type="button" data-fill-scanned-meal="${payload}">Bewerken</button>
    </div>
  `;
}

function parseScannedMeal(value) {
  try {
    return JSON.parse(decodeURIComponent(value));
  } catch {
    setScannerStatus("Productdata kon niet gelezen worden.");
    return null;
  }
}

function setScannerStatus(message) {
  elements.scannerStatus.textContent = message;
}

function getTotals() {
  const meals = state.meals.filter((meal) => meal.date === todayKey);
  const workouts = state.workouts.filter((workout) => workout.date === todayKey);
  return {
    calories: meals.reduce((sum, meal) => sum + meal.calories, 0),
    protein: meals.reduce((sum, meal) => sum + meal.protein, 0),
    volume: workouts.reduce((sum, workout) => sum + (workout.sets * workout.reps * workout.weight), 0),
    sets: workouts.reduce((sum, workout) => sum + workout.sets, 0)
  };
}

function getMacroTarget() {
  const totals = getTotals();
  const calorieGoal = state.profile.calorieGoal;
  const proteinGoal = state.profile.proteinGoal;
  const fatGoal = Math.round((calorieGoal * 0.25) / 9);
  const carbsGoal = Math.round((calorieGoal - (proteinGoal * 4) - (fatGoal * 9)) / 4);
  const todaysMeals = state.meals.filter((meal) => meal.date === todayKey);
  const carbs = todaysMeals.reduce((sum, meal) => sum + (meal.carbs || 0), 0);
  const fat = todaysMeals.reduce((sum, meal) => sum + (meal.fat || 0), 0);

  return {
    calories: calorieGoal - totals.calories,
    protein: proteinGoal - totals.protein,
    carbs: carbsGoal - carbs,
    fat: fatGoal - fat
  };
}

function getWater() {
  return state.water[todayKey] || 0;
}

function mealTemplate(meal) {
  return `
    <article class="list-item">
      <div>
        <h3>${escapeHtml(meal.name)}</h3>
        <p class="list-meta">${escapeHtml(meal.type)} · ${meal.calories} kcal · ${meal.protein}g eiwit</p>
      </div>
      <button type="button" data-delete="meals:${meal.id}" aria-label="Maaltijd verwijderen">×</button>
    </article>
  `;
}

function emptyTemplate(text) {
  return `<p class="empty">${text}</p>`;
}

function percentage(value, goal) {
  return goal > 0 ? (value / goal) * 100 : 0;
}

function numberValue(value) {
  return Number.parseFloat(value) || 0;
}

function roundMacro(value) {
  return Math.round(numberValue(value) * 10) / 10;
}

function persist() {
  localStorage.setItem(storageKey, JSON.stringify(state));
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return saved ? { ...structuredClone(defaults), ...saved, profile: { ...defaults.profile, ...saved.profile }, water: { ...defaults.water, ...saved.water } } : structuredClone(defaults);
  } catch {
    return structuredClone(defaults);
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}
