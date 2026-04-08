const state = {
  currentUser: null,
  campus: null,
  theme: "light",
  page: "home",
  onlyAvailableCoach: false,
  matchFilters: {
    sport: "全部",
    level: "全部",
    place: "",
  },
  coachFilters: {
    sport: "",
    price: "全部",
    gender: "全部",
    cert: "全部",
    campus: "全部",
  },
  data: {
    courts: [],
    matches: [],
    coaches: [],
    bookings: [],
    favorites: [],
    matchApplications: [],
    reports: [],
    chats: [],
  },
};

const SPORT_CLASS_MAP = {
  篮球: "sport-basketball",
  游泳: "sport-swimming",
  网球: "sport-tennis",
  羽毛球: "sport-badminton",
  排球: "sport-volleyball",
  健身: "sport-fitness",
  跑步: "sport-running",
};

const loginForm = document.querySelector("#login-form");
const matchForm = document.querySelector("#match-form");
const coachForm = document.querySelector("#coach-form");
const loginMessage = document.querySelector("#login-message");
const matchMessage = document.querySelector("#match-message");
const coachMessage = document.querySelector("#coach-message");
const currentUserBadge = document.querySelector("#current-user-badge");
const coachToggle = document.querySelector("#coach-toggle");
const themeToggle = document.querySelector("#theme-toggle");
const heroStats = document.querySelector("#hero-stats");

const pages = document.querySelectorAll(".app-page");
const navButtons = document.querySelectorAll("[data-nav]");

function $(selector) {
  return document.querySelector(selector);
}

function setMessage(target, text, type = "") {
  target.textContent = text || "";
  target.className = "message";
  if (type) {
    target.classList.add(type === "error" ? "is-error" : "is-success");
  }
}

function sportClassName(sport = "") {
  return SPORT_CLASS_MAP[sport] || "";
}

async function request(url, options = {}) {
  const response = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || "请求失败");
  }
  return data;
}

function applyTheme(theme) {
  state.theme = theme;
  document.body.dataset.theme = theme;
  localStorage.setItem("campusplay-theme", theme);
}

function hydrateTheme() {
  const saved = localStorage.getItem("campusplay-theme");
  if (saved === "dark" || saved === "light") {
    applyTheme(saved);
    return;
  }
  applyTheme(window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
}

function hydrateUser() {
  const raw = localStorage.getItem("campusplay-user");
  if (!raw) return;
  try {
    state.currentUser = JSON.parse(raw);
    currentUserBadge.textContent = `${state.currentUser.name} 已登录`;
  } catch {
    localStorage.removeItem("campusplay-user");
  }
}

function saveUser(user) {
  state.currentUser = user;
  localStorage.setItem("campusplay-user", JSON.stringify(user));
  currentUserBadge.textContent = `${user.name} 已登录`;
}

function switchPage(page) {
  state.page = page;
  pages.forEach((node) => node.classList.toggle("is-active", node.dataset.page === page));
  navButtons.forEach((button) => button.classList.toggle("is-active", button.dataset.nav === page));
}

function renderStats() {
  const stats = [
    `${state.campus?.shortName || "Campus"} 场地 ${state.data.courts.length}`,
    `运动局 ${state.data.matches.length}`,
    `教练 ${state.data.coaches.length}`,
    `收藏 ${state.data.favorites.length}`,
  ];
  heroStats.innerHTML = "";
  stats.forEach((text) => {
    const chip = document.createElement("span");
    chip.className = "hero-stat";
    chip.textContent = text;
    heroStats.appendChild(chip);
  });
}

function renderCourtCard(court, target) {
  const template = $("#court-card-template");
  const node = template.content.cloneNode(true);
  const card = node.querySelector(".sport-card");
  card.classList.add(sportClassName(court.sport));
  node.querySelector(".court-card__tag").textContent = court.sport;
  node.querySelector(".court-card__state").textContent = court.state;
  node.querySelector("h3").textContent = court.name;
  node.querySelector(".court-card__desc").textContent = court.desc;
  node.querySelector(".court-card__meta").textContent = court.meta;
  node.querySelector(".link-btn").href = court.url;
  const detailList = node.querySelector(".court-card__detail-list");
  [`地图：${court.mapLabel}`, `评论 ${court.comments}`].forEach((text) => {
    const el = document.createElement("span");
    el.className = "detail-pill";
    el.textContent = text;
    detailList.appendChild(el);
  });
  target.appendChild(node);
}

function renderCoachCard(coach, target) {
  const template = $("#coach-card-template");
  const node = template.content.cloneNode(true);
  const card = node.querySelector(".sport-card");
  card.classList.add(sportClassName(coach.sport));
  node.querySelector(".coach-card__sport").textContent = coach.sport;
  node.querySelector("h3").textContent = coach.name;
  node.querySelector(".coach-card__price").textContent = coach.price;
  node.querySelector(".coach-card__bio").textContent = coach.bio;
  node.querySelector(".coach-card__status").textContent = coach.available ? "可预约" : "本周较满";
  node.querySelector(".coach-card__identity").innerHTML = `<span class="detail-pill">${coach.identity}</span><span class="detail-pill">评分 ${coach.rating} (${coach.reviewCount})</span>`;
  node.querySelector(".coach-card__extra").innerHTML = `<span class="detail-pill">${coach.genderPreference}</span><span class="detail-pill">${coach.availableTimes}</span>`;
  const tagWrap = node.querySelector(".coach-card__tags");
  coach.trainingFocus.forEach((tag) => {
    const el = document.createElement("span");
    el.className = "detail-pill";
    el.textContent = tag;
    tagWrap.appendChild(el);
  });
  if (coach.hasCertificate) {
    const cert = document.createElement("span");
    cert.className = "detail-pill";
    cert.textContent = `证书：${coach.certificate}`;
    tagWrap.appendChild(cert);
  }
  if (coach.campusVerified) {
    const verify = document.createElement("span");
    verify.className = "detail-pill";
    verify.textContent = "校园认证";
    tagWrap.appendChild(verify);
  }
  const bookButton = node.querySelector(".coach-book-btn");
  bookButton.disabled = !coach.available;
  bookButton.addEventListener("click", async () => {
    if (!state.currentUser) {
      setMessage(coachMessage, "请先登录，再预约教练。", "error");
      return;
    }
    try {
      const result = await request("/api/bookings", {
        method: "POST",
        body: JSON.stringify({ coachId: coach.id, studentName: state.currentUser.name }),
      });
      state.data.bookings.unshift(result.booking);
      renderStats();
      renderMe();
      setMessage(coachMessage, result.message, "success");
    } catch (error) {
      setMessage(coachMessage, error.message, "error");
    }
  });
  target.appendChild(node);
}

function visibleMatches() {
  return state.data.matches.filter((match) => {
    const passSport = state.matchFilters.sport === "全部" || match.sport === state.matchFilters.sport;
    const passLevel = state.matchFilters.level === "全部" || match.selfLevel === state.matchFilters.level;
    const passPlace = !state.matchFilters.place || match.place.toLowerCase().includes(state.matchFilters.place.toLowerCase());
    return passSport && passLevel && passPlace;
  });
}

function visibleCoaches() {
  return state.data.coaches.filter((coach) => {
    const passAvailable = !state.onlyAvailableCoach || coach.available;
    const passSport = !state.coachFilters.sport || coach.sport.toLowerCase().includes(state.coachFilters.sport.toLowerCase());
    const passPrice = state.coachFilters.price === "全部" || (state.coachFilters.price === "免费" ? coach.isFree : !coach.isFree);
    const passGender = state.coachFilters.gender === "全部" || coach.genderPreference === state.coachFilters.gender;
    const passCert = state.coachFilters.cert === "全部" || (state.coachFilters.cert === "有证书" ? coach.hasCertificate : !coach.hasCertificate);
    const passCampus = state.coachFilters.campus === "全部" || (state.coachFilters.campus === "已认证" ? coach.campusVerified : !coach.campusVerified);
    return passAvailable && passSport && passPrice && passGender && passCert && passCampus;
  });
}

function renderMatches(targetSelector = "#match-feed", source = visibleMatches()) {
  const target = $(targetSelector);
  const template = $("#match-card-template");
  target.innerHTML = "";
  source.forEach((match) => {
    const node = template.content.cloneNode(true);
    const card = node.querySelector(".sport-card");
    card.classList.add(sportClassName(match.sport));
    node.querySelector(".match-card__sport").textContent = match.sport;
    node.querySelector(".match-card__time").textContent = match.time;
    node.querySelector("h3").textContent = match.title;
    node.querySelector(".match-card__info").textContent = `${match.place} · ${match.spots}`;
    node.querySelector(".match-card__extra").innerHTML = `<span class="detail-pill">自己水平：${match.selfLevel}</span><span class="detail-pill">队友要求：${match.desiredLevel}</span>`;
    node.querySelector(".match-card__notes").innerHTML = `<span class="detail-pill">${match.notes}</span><span class="detail-pill">收藏 ${match.favoriteCount}</span><span class="detail-pill">报名 ${match.joinCount}</span>`;
    node.querySelector(".match-card__level").textContent = `感兴趣 ${match.interestCount}`;
    node.querySelector(".match-card__author").textContent = `发布者：${match.author}`;
    const inlineMessage = node.querySelector(".match-inline-message");

    const runAction = async (path, message) => {
      if (!state.currentUser) {
        inlineMessage.textContent = "请先登录。";
        inlineMessage.className = "message is-error match-inline-message";
        return;
      }
      try {
        const result = await request(path, {
          method: "POST",
          body: JSON.stringify({ userName: state.currentUser.name, reason: message }),
        });
        if (result.match) {
          const index = state.data.matches.findIndex((item) => item.id === result.match.id);
          if (index >= 0) state.data.matches[index] = result.match;
        }
        if (result.application) state.data.matchApplications.unshift(result.application);
        if (result.chat) state.data.chats.unshift(result.chat);
        renderHome();
        renderMatches();
        renderMe();
        inlineMessage.textContent = result.message;
        inlineMessage.className = "message is-success match-inline-message";
      } catch (error) {
        inlineMessage.textContent = error.message;
        inlineMessage.className = "message is-error match-inline-message";
      }
    };

    node.querySelector(".match-interest-btn").addEventListener("click", () => runAction(`/api/matches/${match.id}/interest`, ""));
    node.querySelector(".match-chat-btn").addEventListener("click", () => runAction(`/api/matches/${match.id}/chat`, ""));
    node.querySelector(".match-join-btn").addEventListener("click", () => runAction(`/api/matches/${match.id}/join`, ""));
    node.querySelector(".match-favorite-btn").addEventListener("click", () => runAction(`/api/matches/${match.id}/favorite`, ""));
    node.querySelector(".match-report-btn").addEventListener("click", () => runAction(`/api/matches/${match.id}/report`, "内容不合适"));

    target.appendChild(node);
  });

  if (!source.length) {
    target.innerHTML = `<div class="me-card premium-panel"><div>当前筛选下没有运动局。</div></div>`;
  }
}

function renderHome() {
  const hotMatches = [...state.data.matches].sort((a, b) => (b.interestCount + b.joinCount) - (a.interestCount + a.joinCount)).slice(0, 2);
  const homeCourts = $("#home-courts");
  const venuesGrid = $("#venues-grid");
  const homeCoaches = $("#home-coaches");
  homeCourts.innerHTML = "";
  venuesGrid.innerHTML = "";
  homeCoaches.innerHTML = "";
  state.data.courts.slice(0, 2).forEach((court) => renderCourtCard(court, homeCourts));
  state.data.courts.forEach((court) => renderCourtCard(court, venuesGrid));
  renderMatches("#home-hot-matches", hotMatches);
  visibleCoaches().slice(0, 2).forEach((coach) => renderCoachCard(coach, homeCoaches));
}

function renderCoachList() {
  const target = $("#coach-list");
  target.innerHTML = "";
  visibleCoaches().forEach((coach) => renderCoachCard(coach, target));
  if (!target.children.length) {
    target.innerHTML = `<div class="me-card premium-panel"><div>当前筛选下没有教练资料。</div></div>`;
  }
}

function renderFilterOptions() {
  const sportSelect = $("#filter-match-sport");
  const sports = ["全部", ...new Set(state.data.matches.map((item) => item.sport))];
  sportSelect.innerHTML = sports.map((sport) => `<option value="${sport}">${sport}</option>`).join("");
  sportSelect.value = state.matchFilters.sport;
}

function renderMe() {
  const name = state.currentUser?.name || "未登录用户";
  $("#profile-summary").innerHTML = `<h3>${name}</h3><p>这里会聚合我的发布、我的报名、我的收藏、我的评价和身份认证状态。</p>`;

  const published = state.currentUser
    ? state.data.matches.filter((item) => item.author === state.currentUser.name)
    : [];
  const applications = state.currentUser
    ? state.data.matchApplications.filter((item) => item.userName === state.currentUser.name)
    : [];
  const favorites = state.currentUser
    ? state.data.favorites.filter((item) => item.userName === state.currentUser.name)
    : [];
  const bookings = state.currentUser
    ? state.data.bookings.filter((item) => item.studentName === state.currentUser.name)
    : [];

  $("#my-published").innerHTML = published.length ? published.map((item) => `<div>${item.title}</div>`).join("") : "<div>暂无发布</div>";
  $("#my-applications").innerHTML = applications.length ? applications.map((item) => `<div>${item.matchTitle}</div>`).join("") : "<div>暂无报名</div>";
  $("#my-favorites").innerHTML = favorites.length ? favorites.map((item) => `<div>${item.title}</div>`).join("") : "<div>暂无收藏</div>";
  $("#my-reviews").innerHTML = bookings.length ? bookings.map((item) => `<div>已预约 ${item.coachName}</div>`).join("") : "<div>暂无评价记录</div>";
  $("#my-verification").innerHTML = state.currentUser ? "<div>当前为基础账号，可继续提交校园认证或教练认证。</div>" : "<div>登录后可申请身份认证。</div>";
}

async function loadBootstrap() {
  const data = await request("/api/bootstrap");
  state.campus = data.campus;
  state.data = {
    courts: data.courts,
    matches: data.matches,
    coaches: data.coaches,
    bookings: data.bookings,
    favorites: data.favorites,
    matchApplications: data.matchApplications,
    reports: data.reports,
    chats: data.chats,
  };
  renderStats();
  renderFilterOptions();
  renderHome();
  renderMatches();
  renderCoachList();
  renderMe();
}

function attachEvents() {
  themeToggle.addEventListener("click", () => applyTheme(state.theme === "dark" ? "light" : "dark"));

  navButtons.forEach((button) => {
    button.addEventListener("click", () => switchPage(button.dataset.nav));
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(loginForm);
    try {
      const result = await request("/api/login", {
        method: "POST",
        body: JSON.stringify({
          name: formData.get("name"),
          studentId: formData.get("studentId"),
        }),
      });
      saveUser(result.user);
      renderMe();
      setMessage(loginMessage, "本地开发登录成功。", "success");
      loginForm.reset();
    } catch (error) {
      setMessage(loginMessage, error.message, "error");
    }
  });

  matchForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!state.currentUser) {
      setMessage(matchMessage, "请先登录，再发布运动局。", "error");
      return;
    }
    const formData = new FormData(matchForm);
    try {
      const result = await request("/api/matches", {
        method: "POST",
        body: JSON.stringify({
          sport: formData.get("sport"),
          time: formData.get("time"),
          place: formData.get("place"),
          selfLevel: formData.get("selfLevel"),
          desiredLevel: formData.get("desiredLevel"),
          spots: formData.get("spots"),
          notes: formData.get("notes"),
          author: state.currentUser.name,
        }),
      });
      state.data.matches.unshift(result.match);
      renderStats();
      renderFilterOptions();
      renderHome();
      renderMatches();
      renderMe();
      setMessage(matchMessage, result.message, "success");
      matchForm.reset();
    } catch (error) {
      setMessage(matchMessage, error.message, "error");
    }
  });

  coachForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(coachForm);
    try {
      const result = await request("/api/coaches", {
        method: "POST",
        body: JSON.stringify({
          identity: formData.get("identity"),
          sport: formData.get("sport"),
          name: formData.get("name"),
          availableTimes: formData.get("availableTimes"),
          price: formData.get("price"),
          trainingFocus: formData.get("trainingFocus"),
          genderPreference: formData.get("genderPreference"),
          certificate: formData.get("certificate"),
          campusVerified: formData.get("campusVerified") === "on",
          bio: formData.get("bio"),
        }),
      });
      state.data.coaches.unshift(result.coach);
      renderStats();
      renderHome();
      renderCoachList();
      setMessage(coachMessage, result.message, "success");
      coachForm.reset();
    } catch (error) {
      setMessage(coachMessage, error.message, "error");
    }
  });

  coachToggle.addEventListener("click", () => {
    state.onlyAvailableCoach = !state.onlyAvailableCoach;
    coachToggle.textContent = state.onlyAvailableCoach ? "查看全部教练" : "只看可预约";
    renderHome();
    renderCoachList();
  });

  $("#filter-match-sport").addEventListener("change", (event) => {
    state.matchFilters.sport = event.target.value;
    renderMatches();
  });
  $("#filter-match-level").addEventListener("change", (event) => {
    state.matchFilters.level = event.target.value;
    renderMatches();
  });
  $("#filter-match-place").addEventListener("input", (event) => {
    state.matchFilters.place = event.target.value.trim();
    renderMatches();
  });

  $("#filter-coach-sport").addEventListener("input", (event) => {
    state.coachFilters.sport = event.target.value.trim();
    renderCoachList();
  });
  $("#filter-coach-price").addEventListener("change", (event) => {
    state.coachFilters.price = event.target.value;
    renderCoachList();
  });
  $("#filter-coach-gender").addEventListener("change", (event) => {
    state.coachFilters.gender = event.target.value;
    renderCoachList();
  });
  $("#filter-coach-cert").addEventListener("change", (event) => {
    state.coachFilters.cert = event.target.value;
    renderCoachList();
  });
  $("#filter-coach-campus").addEventListener("change", (event) => {
    state.coachFilters.campus = event.target.value;
    renderCoachList();
  });
}

async function init() {
  hydrateTheme();
  hydrateUser();
  attachEvents();
  switchPage("home");
  try {
    await loadBootstrap();
  } catch (error) {
    setMessage(loginMessage, "应用初始化失败，请检查服务端是否启动。", "error");
  }
}

init();
