const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const DATA_FILE = path.join(DATA_DIR, "data.json");
const RIT_SSO_URL = process.env.RIT_SSO_URL || "https://mycourses.rit.edu/";

const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({
      users: [],
      courts: [],
      matches: [],
      coaches: [],
      bookings: [],
      favorites: [],
      matchApplications: [],
      reports: [],
      chats: [],
    }, null, 2), "utf8");
  }
}

function readData() {
  ensureDataFile();
  return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf8");
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": CONTENT_TYPES[".json"] });
  res.end(JSON.stringify(payload));
}

function sendFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = CONTENT_TYPES[ext] || "application/octet-stream";
  fs.readFile(filePath, (error, content) => {
    if (error) {
      sendJson(res, 404, { message: "资源不存在" });
      return;
    }
    res.writeHead(200, { "Content-Type": contentType });
    res.end(content);
  });
}

function getBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk.toString();
    });
    req.on("end", () => {
      if (!data) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(data));
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function validateText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function notFound(res) {
  sendJson(res, 404, { message: "接口不存在" });
}

function buildBootstrapPayload(data) {
  return {
    ...data,
    campus: {
      name: "Rochester Institute of Technology",
      shortName: "RIT",
      ssoUrl: RIT_SSO_URL,
    },
  };
}

function findResourceById(list, id) {
  return list.find((item) => item.id === id);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  if (pathname === "/api/bootstrap" && req.method === "GET") {
    sendJson(res, 200, buildBootstrapPayload(readData()));
    return;
  }

  if (pathname.startsWith("/auth") && req.method === "GET") {
    res.writeHead(302, { Location: RIT_SSO_URL });
    res.end();
    return;
  }

  if (pathname === "/api/login" && req.method === "POST") {
    try {
      const body = await getBody(req);
      if (!validateText(body.name) || !validateText(body.studentId)) {
        sendJson(res, 400, { message: "请输入姓名和学号" });
        return;
      }
      const data = readData();
      const existingUser = data.users.find((user) => user.studentId === body.studentId.trim());
      const user = existingUser || {
        id: createId("user"),
        name: body.name.trim(),
        studentId: body.studentId.trim(),
        verificationStatus: "待认证",
      };
      if (!existingUser) {
        data.users.unshift(user);
        writeData(data);
      }
      sendJson(res, 200, { user, message: "登录成功" });
    } catch (error) {
      sendJson(res, 400, { message: "请求格式错误" });
    }
    return;
  }

  if (pathname === "/api/matches" && req.method === "POST") {
    try {
      const body = await getBody(req);
      const required = [
        body.sport,
        body.time,
        body.place,
        body.selfLevel,
        body.desiredLevel,
        body.spots,
        body.notes,
        body.author,
      ];
      if (!required.every(validateText)) {
        sendJson(res, 400, { message: "请完整填写运动局信息" });
        return;
      }
      const data = readData();
      const match = {
        id: createId("match"),
        sport: body.sport.trim(),
        title: `${body.time.trim()} ${body.place.trim()} 约${body.sport.trim()}`,
        time: body.time.trim(),
        place: body.place.trim(),
        selfLevel: body.selfLevel.trim(),
        desiredLevel: body.desiredLevel.trim(),
        spots: body.spots.trim(),
        notes: body.notes.trim(),
        author: body.author.trim(),
        interestCount: 0,
        joinCount: 0,
        favoriteCount: 0,
        reportCount: 0,
      };
      data.matches.unshift(match);
      writeData(data);
      sendJson(res, 201, { match, message: "运动局发布成功" });
    } catch (error) {
      sendJson(res, 400, { message: "请求格式错误" });
    }
    return;
  }

  if (pathname === "/api/coaches" && req.method === "POST") {
    try {
      const body = await getBody(req);
      const required = [
        body.identity,
        body.sport,
        body.name,
        body.availableTimes,
        body.price,
        body.trainingFocus,
        body.bio,
        body.genderPreference,
      ];
      if (!required.every(validateText)) {
        sendJson(res, 400, { message: "请完整填写教练资料" });
        return;
      }
      const data = readData();
      const trainingFocus = body.trainingFocus.split("、").join(",").split(",").map((item) => item.trim()).filter(Boolean);
      const coach = {
        id: createId("coach"),
        identity: body.identity.trim(),
        sport: body.sport.trim(),
        name: body.name.trim(),
        genderPreference: body.genderPreference.trim(),
        availableTimes: body.availableTimes.trim(),
        price: body.price.trim(),
        isFree: body.price.trim() === "免费",
        trainingFocus,
        bio: body.bio.trim(),
        certificate: (body.certificate || "").trim(),
        hasCertificate: Boolean((body.certificate || "").trim()),
        campusVerified: body.campusVerified === true,
        rating: 5,
        reviewCount: 0,
        available: true,
      };
      data.coaches.unshift(coach);
      writeData(data);
      sendJson(res, 201, { coach, message: "教练服务发布成功" });
    } catch (error) {
      sendJson(res, 400, { message: "请求格式错误" });
    }
    return;
  }

  if (pathname === "/api/bookings" && req.method === "POST") {
    try {
      const body = await getBody(req);
      if (!validateText(body.coachId) || !validateText(body.studentName)) {
        sendJson(res, 400, { message: "预约信息不完整" });
        return;
      }
      const data = readData();
      const coach = findResourceById(data.coaches, body.coachId);
      if (!coach) {
        sendJson(res, 404, { message: "未找到该教练" });
        return;
      }
      const booking = {
        id: createId("booking"),
        coachId: coach.id,
        coachName: coach.name,
        studentName: body.studentName.trim(),
        createdAt: new Date().toISOString(),
      };
      data.bookings.unshift(booking);
      writeData(data);
      sendJson(res, 201, { booking, message: `已提交给 ${coach.name}` });
    } catch (error) {
      sendJson(res, 400, { message: "请求格式错误" });
    }
    return;
  }

  if (pathname.match(/^\/api\/matches\/[^/]+\/interest$/) && req.method === "POST") {
    try {
      const body = await getBody(req);
      const matchId = pathname.split("/")[3];
      if (!validateText(body.userName)) {
        sendJson(res, 400, { message: "请先登录" });
        return;
      }
      const data = readData();
      const match = findResourceById(data.matches, matchId);
      if (!match) {
        sendJson(res, 404, { message: "未找到运动局" });
        return;
      }
      match.interestCount += 1;
      writeData(data);
      sendJson(res, 200, { match, message: "已标记感兴趣" });
    } catch (error) {
      sendJson(res, 400, { message: "请求格式错误" });
    }
    return;
  }

  if (pathname.match(/^\/api\/matches\/[^/]+\/join$/) && req.method === "POST") {
    try {
      const body = await getBody(req);
      const matchId = pathname.split("/")[3];
      if (!validateText(body.userName)) {
        sendJson(res, 400, { message: "请先登录" });
        return;
      }
      const data = readData();
      const match = findResourceById(data.matches, matchId);
      if (!match) {
        sendJson(res, 404, { message: "未找到运动局" });
        return;
      }
      const application = {
        id: createId("apply"),
        matchId,
        matchTitle: match.title,
        userName: body.userName.trim(),
        createdAt: new Date().toISOString(),
      };
      data.matchApplications.unshift(application);
      match.joinCount += 1;
      writeData(data);
      sendJson(res, 201, { application, match, message: "报名成功，已通知发起者" });
    } catch (error) {
      sendJson(res, 400, { message: "请求格式错误" });
    }
    return;
  }

  if (pathname.match(/^\/api\/matches\/[^/]+\/favorite$/) && req.method === "POST") {
    try {
      const body = await getBody(req);
      const matchId = pathname.split("/")[3];
      if (!validateText(body.userName)) {
        sendJson(res, 400, { message: "请先登录" });
        return;
      }
      const data = readData();
      const match = findResourceById(data.matches, matchId);
      if (!match) {
        sendJson(res, 404, { message: "未找到运动局" });
        return;
      }
      data.favorites.unshift({
        id: createId("favorite"),
        type: "match",
        resourceId: matchId,
        title: match.title,
        userName: body.userName.trim(),
      });
      match.favoriteCount += 1;
      writeData(data);
      sendJson(res, 201, { match, message: "已加入收藏" });
    } catch (error) {
      sendJson(res, 400, { message: "请求格式错误" });
    }
    return;
  }

  if (pathname.match(/^\/api\/matches\/[^/]+\/report$/) && req.method === "POST") {
    try {
      const body = await getBody(req);
      const matchId = pathname.split("/")[3];
      const data = readData();
      const match = findResourceById(data.matches, matchId);
      if (!match) {
        sendJson(res, 404, { message: "未找到运动局" });
        return;
      }
      data.reports.unshift({
        id: createId("report"),
        type: "match",
        resourceId: matchId,
        reason: validateText(body.reason) ? body.reason.trim() : "内容不合适",
      });
      match.reportCount += 1;
      writeData(data);
      sendJson(res, 201, { match, message: "已提交举报，我们会审核" });
    } catch (error) {
      sendJson(res, 400, { message: "请求格式错误" });
    }
    return;
  }

  if (pathname.match(/^\/api\/matches\/[^/]+\/chat$/) && req.method === "POST") {
    try {
      const body = await getBody(req);
      const matchId = pathname.split("/")[3];
      if (!validateText(body.userName)) {
        sendJson(res, 400, { message: "请先登录" });
        return;
      }
      const data = readData();
      const match = findResourceById(data.matches, matchId);
      if (!match) {
        sendJson(res, 404, { message: "未找到运动局" });
        return;
      }
      const chat = {
        id: createId("chat"),
        matchId,
        to: match.author,
        from: body.userName.trim(),
        preview: `你好，我想参加你发的「${match.title}」`,
      };
      data.chats.unshift(chat);
      writeData(data);
      sendJson(res, 201, { chat, message: "已发起私聊请求" });
    } catch (error) {
      sendJson(res, 400, { message: "请求格式错误" });
    }
    return;
  }

  if (pathname === "/" || pathname === "/index.html") {
    sendFile(res, path.join(ROOT, "index.html"));
    return;
  }

  const filePath = path.join(ROOT, pathname);
  if (filePath.startsWith(ROOT) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    sendFile(res, filePath);
    return;
  }

  notFound(res);
});

ensureDataFile();
server.listen(PORT, () => {
  console.log(`CampusPlay running at http://localhost:${PORT}`);
});
