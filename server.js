require("dotenv").config();

const path = require("path");
const express = require("express");
const cookieParser = require("cookie-parser");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
const app = express();
const DUMMY_PASSWORD_HASH = bcrypt.hashSync("invalid-login-placeholder", 10);

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET;
const COOKIE_NAME = "auth_token";
const BCRYPT_ROUNDS = 12;
const TOKEN_MAX_AGE_SEC = 60 * 60 * 24 * 7;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STATIC_FILES = new Set([
  "index.html",
  "login.html",
  "signup.html",
  "styles.css",
  "script.js",
  "증명사진.jpg",
]);

if (!SESSION_SECRET || SESSION_SECRET.length < 16) {
  throw new Error("SESSION_SECRET이 .env에 없거나 너무 짧습니다.");
}

app.disable("x-powered-by");
app.use(express.json({ limit: "32kb" }));
app.use(cookieParser());

const loginAttempts = new Map();

function clientKey(req, extra) {
  return [req.ip, extra || ""].join("|");
}

function allowAttempt(key, max, windowMs) {
  const now = Date.now();
  const record = loginAttempts.get(key);

  if (!record || now - record.start > windowMs) {
    loginAttempts.set(key, { count: 1, start: now });
    return true;
  }

  record.count += 1;
  return record.count <= max;
}

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
  };
}

function signToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, name: user.name },
    SESSION_SECRET,
    { expiresIn: TOKEN_MAX_AGE_SEC }
  );
}

function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: TOKEN_MAX_AGE_SEC * 1000,
    path: "/",
  });
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, { path: "/" });
}

function readUserFromCookie(req) {
  const token = req.cookies[COOKIE_NAME];
  if (!token) return null;

  try {
    return jwt.verify(token, SESSION_SECRET);
  } catch (error) {
    return null;
  }
}

function asyncHandler(fn) {
  return function (req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function normalizeEmail(email) {
  return String(email || "")
    .trim()
    .toLowerCase();
}

function validateSignup(body) {
  const name = String(body.name || "").trim();
  const email = normalizeEmail(body.email);
  const password = String(body.password || "");

  if (name.length < 1 || name.length > 40) {
    return { error: "이름은 1자 이상 40자 이하로 입력해 주세요." };
  }
  if (!EMAIL_REGEX.test(email)) {
    return { error: "올바른 이메일을 입력해 주세요." };
  }
  if (password.length < 8 || password.length > 72) {
    return { error: "비밀번호는 8자 이상 72자 이하로 입력해 주세요." };
  }

  return { name, email, password };
}

app.get("/api/me", asyncHandler(async function (req, res) {
  const payload = readUserFromCookie(req);
  if (!payload) {
    return res.json({ user: null });
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true, name: true },
  });

  if (!user) {
    clearAuthCookie(res);
    return res.json({ user: null });
  }

  return res.json({ user });
}));

app.post("/api/signup", asyncHandler(async function (req, res) {
  const key = clientKey(req, "signup");
  if (!allowAttempt(key, 8, 10 * 60 * 1000)) {
    return res.status(429).json({ error: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." });
  }

  const parsed = validateSignup(req.body || {});
  if (parsed.error) {
    return res.status(400).json({ error: parsed.error });
  }

  const existing = await prisma.user.findUnique({ where: { email: parsed.email } });
  if (existing) {
    return res.status(409).json({ error: "이미 가입된 이메일입니다." });
  }

  const passwordHash = await bcrypt.hash(parsed.password, BCRYPT_ROUNDS);

  try {
    const user = await prisma.user.create({
      data: {
        name: parsed.name,
        email: parsed.email,
        passwordHash,
      },
    });

    setAuthCookie(res, signToken(user));
    return res.status(201).json({ user: publicUser(user) });
  } catch (error) {
    if (error && error.code === "P2002") {
      return res.status(409).json({ error: "이미 가입된 이메일입니다." });
    }
    throw error;
  }
}));

app.post("/api/login", asyncHandler(async function (req, res) {
  const email = normalizeEmail(req.body && req.body.email);
  const password = String((req.body && req.body.password) || "");
  const key = clientKey(req, email || "login");

  if (!allowAttempt(key, 10, 10 * 60 * 1000)) {
    return res.status(429).json({ error: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." });
  }

  if (!EMAIL_REGEX.test(email) || password.length < 1) {
    return res.status(400).json({ error: "이메일과 비밀번호를 입력해 주세요." });
  }

  const user = await prisma.user.findUnique({ where: { email } });
  const hashToCompare = user ? user.passwordHash : DUMMY_PASSWORD_HASH;
  const matches = await bcrypt.compare(password, hashToCompare);

  if (!user || !matches) {
    return res.status(401).json({ error: "이메일 또는 비밀번호가 올바르지 않습니다." });
  }

  setAuthCookie(res, signToken(user));
  return res.json({ user: publicUser(user) });
}));

app.post("/api/logout", function (req, res) {
  clearAuthCookie(res);
  return res.json({ ok: true });
});

app.get("/", function (req, res) {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/login", function (req, res) {
  res.sendFile(path.join(__dirname, "login.html"));
});

app.get("/signup", function (req, res) {
  res.sendFile(path.join(__dirname, "signup.html"));
});

app.get("/login.html", function (req, res) {
  res.sendFile(path.join(__dirname, "login.html"));
});

app.get("/signup.html", function (req, res) {
  res.sendFile(path.join(__dirname, "signup.html"));
});

app.get("/:file", function (req, res, next) {
  const fileName = req.params.file;
  if (!STATIC_FILES.has(fileName)) {
    return next();
  }
  res.sendFile(path.join(__dirname, fileName));
});

app.use(function (req, res) {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ error: "찾을 수 없는 요청입니다." });
  }
  return res.status(404).send("Not found");
});

app.use(function (error, req, res, next) {
  console.error(error);
  if (res.headersSent) {
    return next(error);
  }
  res.status(500).json({ error: "서버 오류가 발생했습니다." });
});

app.listen(PORT, function () {
  console.log("http://localhost:" + PORT);
});
