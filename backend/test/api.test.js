import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import jwt from "jsonwebtoken";
import { createApp } from "../src/app.js";
import { openDatabase } from "../src/db.js";

const ADMIN_EMAIL = "admin@example.org";
const ADMIN_PASSWORD = "test-password-that-is-long-enough";
const JWT_SECRET = "unit-test-jwt-secret-with-at-least-32-characters";
const ADMIN_PERMISSION_KEYS = [
  "overview",
  "registrations",
  "members",
  "servants",
  "training",
  "donations",
  "visits",
  "prayers",
  "testimonies",
  "announcements",
  "live",
];
const key = (lastDigit) => `d5a4e5f0-1200-4000-8000-00000000000${lastDigit}`;

test("donation provider migration keeps existing records and accepts card methods", async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "egc-donation-migration-"));
  const databasePath = path.join(directory, "legacy.sqlite");
  const legacyDb = new DatabaseSync(databasePath);
  legacyDb.exec(`
    CREATE TABLE donation_intents (
      id INTEGER PRIMARY KEY,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      normalized_phone TEXT NOT NULL,
      amount_xaf INTEGER NOT NULL CHECK (amount_xaf >= 100),
      operator TEXT NOT NULL CHECK (operator IN ('MTN Mobile Money', 'Airtel Money')),
      status TEXT NOT NULL DEFAULT 'pending_provider'
        CHECK (status IN ('pending_provider', 'pending', 'succeeded', 'failed')),
      provider_reference TEXT UNIQUE,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    INSERT INTO donation_intents (full_name, phone, normalized_phone, amount_xaf, operator)
    VALUES ('Aline Mabiala', '061234567', '061234567', 5000, 'MTN Mobile Money');
  `);
  legacyDb.close();

  let db;
  t.after(async () => {
    db?.close();
    await rm(directory, { recursive: true, force: true });
  });

  db = openDatabase(databasePath);
  assert.deepEqual(
    { ...db.prepare("SELECT full_name, operator, amount_xaf FROM donation_intents").get() },
    { full_name: "Aline Mabiala", operator: "MTN Mobile Money", amount_xaf: 5000 },
  );
  const insertDonation = db.prepare(`
    INSERT INTO donation_intents (full_name, phone, normalized_phone, amount_xaf, operator)
    VALUES (?, ?, ?, ?, ?)
  `);
  for (const operator of ["Visa / Mastercard", "PayPal"]) {
    assert.doesNotThrow(() => insertDonation.run("Aline Mabiala", "061234567", "061234567", 5000, operator));
  }
});

test("legacy administrator accounts start without access until the Super admin assigns sections", async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "egc-admin-permission-migration-"));
  const databasePath = path.join(directory, "legacy.sqlite");
  const legacyDb = new DatabaseSync(databasePath);
  legacyDb.exec(`
    CREATE TABLE admins (
      id INTEGER PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role = 'admin'),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    INSERT INTO admins (email, password_hash, role)
    VALUES ('legacy@example.org', 'hashed-password', 'admin');
  `);
  legacyDb.close();

  let db;
  t.after(async () => {
    db?.close();
    await rm(directory, { recursive: true, force: true });
  });

  db = openDatabase(databasePath);
  assert.deepEqual(
    JSON.parse(db.prepare("SELECT permissions_json FROM admins WHERE email = ?")
      .get("legacy@example.org").permissions_json),
    [],
  );
  assert.equal(
    db.prepare("SELECT must_change_password FROM admins WHERE email = ?")
      .get("legacy@example.org").must_change_password,
    0,
  );
});

test("admin notifications collect recent events without exposing private request text", async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "egc-admin-notifications-"));
  const { app, db } = createApp({
    databasePath: path.join(directory, "test.sqlite"),
    jwtSecret: JWT_SECRET,
    adminEmail: ADMIN_EMAIL,
    adminPassword: ADMIN_PASSWORD,
  });
  const server = createServer(app);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    db.close();
    await rm(directory, { recursive: true, force: true });
  });

  const login = await fetch(`${baseUrl}/api/admin/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  const { token } = await login.json();
  const headers = { Authorization: `Bearer ${token}` };

  db.prepare(`
    INSERT INTO registrations (
      registration_kind, activity_key, activity_name, first_name, last_name,
      phone, normalized_phone, answers_json, church_role, church_role_status,
      created_at, updated_at
    ) VALUES (
      'membership', 'membership:notification-test', 'Inscription à l’église',
      'Aline', 'Test', '060000001', '060000001', '{}',
      'Chef de département', 'pending', '2020-01-01 00:00:00', CURRENT_TIMESTAMP
    )
  `).run();
  db.prepare(`
    INSERT INTO donation_intents (full_name, phone, normalized_phone, amount_xaf, operator)
    VALUES ('Aline Test', '060000002', '060000002', 1500, 'MTN Mobile Money')
  `).run();
  db.prepare(`
    INSERT INTO visit_plans (first_name, contact, visit_date, adults, children, consent)
    VALUES ('Aline', '060000003', '2026-12-20', 1, 0, 1)
  `).run();
  db.prepare(`
    INSERT INTO prayer_requests (name, request)
    VALUES ('Aline Test', 'Contenu confidentiel de la demande')
  `).run();
  db.prepare(`
    INSERT INTO testimonies (name, title, message, consent)
    VALUES ('Aline Test', 'Un témoignage', 'Récit confidentiel', 1)
  `).run();

  const response = await fetch(`${baseUrl}/api/admin/notifications`, { headers });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(typeof data.cursor, "string");
  assert.deepEqual(
    new Set(data.notifications.map(({ section }) => section)),
    new Set(["members", "servants", "donations", "visits", "prayers", "testimonies"]),
  );
  assert.equal(
    data.notifications.some(({ detail }) => detail.includes("confidentiel")),
    false,
  );

  const nextEventTime = new Date(Date.parse(data.cursor) + 1_000)
    .toISOString()
    .replace("T", " ")
    .replace("Z", "");
  db.prepare(`
    INSERT INTO prayer_requests (name, request, created_at, updated_at)
    VALUES ('Aline suivante', 'Autre demande', ?, ?)
  `).run(nextEventTime, nextEventTime);
  const deltaResponse = await fetch(
    `${baseUrl}/api/admin/notifications?since=${encodeURIComponent(data.cursor)}`,
    { headers },
  );
  assert.equal(deltaResponse.status, 200);
  const delta = await deltaResponse.json();
  assert.equal(
    delta.notifications.some(({ section, detail }) =>
      section === "prayers" && detail === "Aline suivante"),
    true,
  );

  const invalidCursor = await fetch(
    `${baseUrl}/api/admin/notifications?since=invalid`,
    { headers },
  );
  assert.equal(invalidCursor.status, 400);
});

test("registrations are idempotent, validated duplicates are blocked, and donations stay unpaid", async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "egc-api-test-"));
  const { app, db } = createApp({
    databasePath: path.join(directory, "test.sqlite"),
    jwtSecret: JWT_SECRET,
    adminEmail: ADMIN_EMAIL,
    adminPassword: ADMIN_PASSWORD,
    publicOrigins: ["https://egliseglorieuseduchrist.up.railway.app"],
    trustProxyHops: 1,
  });
  const server = createServer(app);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    db.close();
    await rm(directory, { recursive: true, force: true });
  });

  const request = (route, options = {}) => fetch(`${baseUrl}${route}`, options);
  const jsonRequest = (route, method, body, headers = {}) => request(route, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

  const root = await request("/");
  assert.equal(root.status, 200);
  assert.equal(root.headers.get("x-content-type-options"), "nosniff");
  assert.equal(root.headers.get("x-powered-by"), null);
  assert.deepEqual(await root.json(), {
    service: "EGC API",
    status: "ok",
    health: "/api/health",
  });

  const allowedPreflight = await request("/api/annonces", {
    method: "OPTIONS",
    headers: {
      Origin: "https://egliseglorieuseduchrist.up.railway.app",
      "Access-Control-Request-Method": "GET",
    },
  });
  assert.equal(allowedPreflight.status, 204);
  assert.equal(
    allowedPreflight.headers.get("access-control-allow-origin"),
    "https://egliseglorieuseduchrist.up.railway.app",
  );
  for (const origin of [
    "capacitor://localhost",
    "https://localhost",
    "http://localhost",
    "http://localhost:3001",
  ]) {
    const nativePreflight = await request("/api/admin/auth/login", {
      method: "OPTIONS",
      headers: {
        Origin: origin,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type",
      },
    });
    assert.equal(nativePreflight.status, 204);
    assert.equal(nativePreflight.headers.get("access-control-allow-origin"), origin);
  }
  const blockedPreflight = await request("/api/annonces", {
    method: "OPTIONS",
    headers: {
      Origin: "https://untrusted.example",
      "Access-Control-Request-Method": "GET",
    },
  });
  assert.equal(blockedPreflight.headers.get("access-control-allow-origin"), null);

  const unauthorized = await request("/api/admin/registrations");
  assert.equal(unauthorized.status, 401);
  assert.equal(unauthorized.headers.get("cache-control"), "no-store");

  const invalidLogin = await jsonRequest("/api/admin/auth/login", "POST", {
    email: ADMIN_EMAIL,
    password: "wrong-password",
  });
  assert.equal(invalidLogin.status, 401);

  const login = await jsonRequest("/api/admin/auth/login", "POST", {
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
  });
  assert.equal(login.status, 200);
  assert.equal(login.headers.get("cache-control"), "no-store");
  const loginData = await login.json();
  const { token } = loginData;
  assert.equal(loginData.admin.isOwner, true);
  assert.equal(loginData.admin.role, "super_admin");
  assert.equal(loginData.admin.mustChangePassword, false);
  assert.deepEqual(loginData.admin.permissions, ADMIN_PERMISSION_KEYS);
  const adminHeaders = { Authorization: `Bearer ${token}` };

  const ownerProfile = await request("/api/admin/auth/me", { headers: adminHeaders });
  assert.deepEqual((await ownerProfile.json()).admin, {
    email: ADMIN_EMAIL,
    role: "super_admin",
    isOwner: true,
    permissions: ADMIN_PERMISSION_KEYS,
    mustChangePassword: false,
  });
  const shortAdminPassword = await jsonRequest(
    "/api/admin/administrators",
    "POST",
    { email: "helper@example.org", password: "too-short" },
    adminHeaders,
  );
  assert.equal(shortAdminPassword.status, 400);
  const tooManyAdminPermissions = await jsonRequest(
    "/api/admin/administrators",
    "POST",
    {
      email: "overprivileged@example.org",
      password: "another-password-long-enough",
      permissions: ["overview", "prayers", "visits"],
    },
    adminHeaders,
  );
  assert.equal(tooManyAdminPermissions.status, 400);

  const createAdmin = await jsonRequest(
    "/api/admin/administrators",
    "POST",
    {
      email: "helper@example.org",
      password: "helper-password-long-enough",
      permissions: ["overview", "prayers"],
    },
    adminHeaders,
  );
  assert.equal(createAdmin.status, 201);
  const createdAdminData = await createAdmin.json();
  assert.deepEqual(createdAdminData.administrator.permissions, ["overview", "prayers"]);
  assert.equal(createdAdminData.administrator.mustChangePassword, true);
  const savedAdmin = db.prepare("SELECT password_hash FROM admins WHERE email = ?")
    .get("helper@example.org");
  assert.ok(savedAdmin.password_hash.startsWith("$2"));
  assert.notEqual(savedAdmin.password_hash, "helper-password-long-enough");

  const duplicateAdmin = await jsonRequest(
    "/api/admin/administrators",
    "POST",
    { email: "HELPER@EXAMPLE.ORG", password: "another-password-long-enough" },
    adminHeaders,
  );
  assert.equal(duplicateAdmin.status, 409);

  const helperLogin = await jsonRequest("/api/admin/auth/login", "POST", {
    email: "helper@example.org",
    password: "helper-password-long-enough",
  });
  assert.equal(helperLogin.status, 200);
  const helperLoginData = await helperLogin.json();
  assert.equal(helperLoginData.admin.isOwner, false);
  assert.equal(helperLoginData.admin.mustChangePassword, true);
  let helperHeaders = { Authorization: `Bearer ${helperLoginData.token}` };
  const helperProfileBeforePasswordChange = await request("/api/admin/auth/me", {
    headers: helperHeaders,
  });
  assert.equal((await helperProfileBeforePasswordChange.json()).admin.mustChangePassword, true);
  assert.equal((await request("/api/admin/prayers", { headers: helperHeaders })).status, 403);
  const wrongTemporaryPassword = await jsonRequest(
    "/api/admin/auth/change-password",
    "POST",
    { currentPassword: "wrong-temporary-password", newPassword: "helper-new-password-long-enough" },
    helperHeaders,
  );
  assert.equal(wrongTemporaryPassword.status, 400);
  const shortNewPassword = await jsonRequest(
    "/api/admin/auth/change-password",
    "POST",
    { currentPassword: "helper-password-long-enough", newPassword: "short" },
    helperHeaders,
  );
  assert.equal(shortNewPassword.status, 400);
  const changeAdminPassword = await jsonRequest(
    "/api/admin/auth/change-password",
    "POST",
    {
      currentPassword: "helper-password-long-enough",
      newPassword: "helper-updated-password-long-enough",
    },
    helperHeaders,
  );
  assert.equal(changeAdminPassword.status, 200);
  assert.equal((await changeAdminPassword.json()).admin.mustChangePassword, false);
  assert.equal(
    db.prepare("SELECT must_change_password FROM admins WHERE email = ?")
      .get("helper@example.org").must_change_password,
    0,
  );
  const oldAdminPasswordLogin = await jsonRequest("/api/admin/auth/login", "POST", {
    email: "helper@example.org",
    password: "helper-password-long-enough",
  });
  assert.equal(oldAdminPasswordLogin.status, 401);
  const updatedAdminLogin = await jsonRequest("/api/admin/auth/login", "POST", {
    email: "helper@example.org",
    password: "helper-updated-password-long-enough",
  });
  assert.equal(updatedAdminLogin.status, 200);
  helperHeaders = { Authorization: `Bearer ${(await updatedAdminLogin.json()).token}` };
  const helperProfile = await request("/api/admin/auth/me", { headers: helperHeaders });
  assert.deepEqual((await helperProfile.json()).admin, {
    email: "helper@example.org",
    role: "admin",
    isOwner: false,
    permissions: ["overview", "prayers"],
    mustChangePassword: false,
  });
  const helperCannotListAdmins = await request("/api/admin/administrators", {
    headers: helperHeaders,
  });
  assert.equal(helperCannotListAdmins.status, 403);
  const helperCannotCreateAdmins = await jsonRequest(
    "/api/admin/administrators",
    "POST",
    { email: "third@example.org", password: "third-password-long-enough" },
    helperHeaders,
  );
  assert.equal(helperCannotCreateAdmins.status, 403);
  assert.equal((await request("/api/admin/prayers", { headers: helperHeaders })).status, 200);
  assert.equal((await request("/api/admin/annonces", { headers: helperHeaders })).status, 403);
  assert.equal((await request("/api/admin/registrations", { headers: helperHeaders })).status, 403);
  const helperOverview = await request("/api/admin/overview", { headers: helperHeaders });
  assert.equal(helperOverview.status, 200);
  assert.deepEqual((await helperOverview.json()).stats.map(({ key: statKey }) => statKey), [
    "prayers",
  ]);
  const helperCannotEditPermissions = await jsonRequest(
    `/api/admin/administrators/${db.prepare("SELECT id FROM admins WHERE email = ?").get("helper@example.org").id}/permissions`,
    "PATCH",
    { permissions: ["announcements"] },
    helperHeaders,
  );
  assert.equal(helperCannotEditPermissions.status, 403);

  const ownerAdminList = await request("/api/admin/administrators", { headers: adminHeaders });
  const listedAdmins = await ownerAdminList.json();
  assert.equal(listedAdmins.administrators.length, 2);
  assert.equal(JSON.stringify(listedAdmins).includes("password_hash"), false);
  assert.equal(
    listedAdmins.administrators.find((administrator) => administrator.email === ADMIN_EMAIL).role,
    "super_admin",
  );
  const helperId = listedAdmins.administrators
    .find((administrator) => administrator.email === "helper@example.org").id;
  const removeAllHelperAccess = await jsonRequest(
    `/api/admin/administrators/${helperId}/permissions`,
    "PATCH",
    { permissions: [] },
    adminHeaders,
  );
  assert.equal(removeAllHelperAccess.status, 200);
  assert.deepEqual((await removeAllHelperAccess.json()).administrator.permissions, []);
  const disabledAdminList = await request("/api/admin/administrators", {
    headers: adminHeaders,
  });
  const disabledAdmin = (await disabledAdminList.json()).administrators
    .find((administrator) => administrator.id === helperId);
  assert.deepEqual(disabledAdmin.permissions, []);
  const disabledHelperProfile = await request("/api/admin/auth/me", {
    headers: helperHeaders,
  });
  assert.equal(disabledHelperProfile.status, 401);
  assert.equal((await request("/api/admin/prayers", { headers: helperHeaders })).status, 401);
  const disabledHelperLogin = await jsonRequest("/api/admin/auth/login", "POST", {
    email: "helper@example.org",
    password: "helper-updated-password-long-enough",
  });
  assert.equal(disabledHelperLogin.status, 403);
  const ownerId = listedAdmins.administrators
    .find((administrator) => administrator.email === ADMIN_EMAIL).id;
  const restrictSuperAdmin = await jsonRequest(
    `/api/admin/administrators/${ownerId}/permissions`,
    "PATCH",
    { permissions: ["overview"] },
    adminHeaders,
  );
  assert.equal(restrictSuperAdmin.status, 400);
  const invalidPermissions = await jsonRequest(
    `/api/admin/administrators/${helperId}/permissions`,
    "PATCH",
    { permissions: ["overview", "unknown-tab"] },
    adminHeaders,
  );
  assert.equal(invalidPermissions.status, 400);
  const deletableAdminResponse = await jsonRequest(
    "/api/admin/administrators",
    "POST",
    {
      email: "deletable@example.org",
      password: "deletable-password-long-enough",
      permissions: ["overview"],
    },
    adminHeaders,
  );
  assert.equal(deletableAdminResponse.status, 201);
  const deletableAdmin = (await deletableAdminResponse.json()).administrator;
  const deletableAdminLogin = await jsonRequest("/api/admin/auth/login", "POST", {
    email: deletableAdmin.email,
    password: "deletable-password-long-enough",
  });
  assert.equal(deletableAdminLogin.status, 200);
  const deletableAdminHeaders = {
    Authorization: `Bearer ${(await deletableAdminLogin.json()).token}`,
  };
  const completeDeletableAdminPasswordChange = await jsonRequest(
    "/api/admin/auth/change-password",
    "POST",
    {
      currentPassword: "deletable-password-long-enough",
      newPassword: "deletable-updated-password-long-enough",
    },
    deletableAdminHeaders,
  );
  assert.equal(completeDeletableAdminPasswordChange.status, 200);
  const helperCannotDeleteAdministrator = await request(
    `/api/admin/administrators/${deletableAdmin.id}`,
    { method: "DELETE", headers: deletableAdminHeaders },
  );
  assert.equal(helperCannotDeleteAdministrator.status, 403);
  const ownerCannotDeleteItself = await request(
    `/api/admin/administrators/${ownerId}`,
    { method: "DELETE", headers: adminHeaders },
  );
  assert.equal(ownerCannotDeleteItself.status, 400);
  const deleteAdministrator = await request(
    `/api/admin/administrators/${deletableAdmin.id}`,
    { method: "DELETE", headers: adminHeaders },
  );
  assert.equal(deleteAdministrator.status, 200);
  assert.deepEqual((await deleteAdministrator.json()).administrator, {
    id: deletableAdmin.id,
    email: deletableAdmin.email,
  });
  assert.equal(
    (await request("/api/admin/auth/me", { headers: deletableAdminHeaders })).status,
    401,
  );
  const deleteMissingAdministrator = await request(
    `/api/admin/administrators/${deletableAdmin.id}`,
    { method: "DELETE", headers: adminHeaders },
  );
  assert.equal(deleteMissingAdministrator.status, 404);
  const revokePrayerAccess = await jsonRequest(
    `/api/admin/administrators/${helperId}/permissions`,
    "PATCH",
    { permissions: ["announcements"] },
    adminHeaders,
  );
  assert.equal(revokePrayerAccess.status, 200);
  assert.equal((await request("/api/admin/prayers", { headers: helperHeaders })).status, 403);
  assert.equal((await request("/api/admin/annonces", { headers: helperHeaders })).status, 200);
  assert.equal((await request("/api/admin/overview", { headers: helperHeaders })).status, 403);

  const unauthenticatedPrayers = await request("/api/admin/prayers");
  assert.equal(unauthenticatedPrayers.status, 401);
  const prayerSubmission = await jsonRequest("/api/prayers", "POST", {
    name: "Personne privée",
    phone: "061234567",
    request: "Merci de prier pour ma famille.",
    anonymous: true,
  });
  assert.equal(prayerSubmission.status, 201);
  const prayerId = (await prayerSubmission.json()).id;
  const prayerList = await request("/api/admin/prayers?page=1&limit=10", {
    headers: adminHeaders,
  });
  assert.equal(prayerList.status, 200);
  const prayerData = await prayerList.json();
  assert.equal(prayerData.pagination.total, 1);
  assert.deepEqual(prayerData.summary, { pending: 1 });
  assert.equal(prayerData.prayers[0].anonymous, true);
  assert.equal(prayerData.prayers[0].name, "");
  assert.equal(prayerData.prayers[0].phone, "");
  assert.equal(prayerData.prayers[0].request, "Merci de prier pour ma famille.");
  const prayerUpdate = await jsonRequest(
    `/api/admin/prayers/${prayerId}`,
    "PATCH",
    { status: "in_progress" },
    adminHeaders,
  );
  assert.equal(prayerUpdate.status, 200);
  assert.equal((await prayerUpdate.json()).status, "in_progress");
  const invalidPrayerUpdate = await jsonRequest(
    `/api/admin/prayers/${prayerId}`,
    "PATCH",
    { status: "rejected" },
    adminHeaders,
  );
  assert.equal(invalidPrayerUpdate.status, 400);

  const unauthenticatedAnnouncements = await request("/api/admin/annonces");
  assert.equal(unauthenticatedAnnouncements.status, 401);
  const unauthenticatedTestimonies = await request("/api/admin/testimonies");
  assert.equal(unauthenticatedTestimonies.status, 401);
  const unauthenticatedUpload = await request("/api/admin/uploads", {
    method: "POST",
    headers: { "Content-Type": "image/png" },
    body: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  });
  assert.equal(unauthenticatedUpload.status, 401);

  const invalidAudioForm = new FormData();
  invalidAudioForm.append("name", "Sœur Aline");
  invalidAudioForm.append("title", "Mon témoignage");
  invalidAudioForm.append("message", "");
  invalidAudioForm.append("consent", "true");
  invalidAudioForm.append("anonymous", "true");
  invalidAudioForm.append(
    "audio",
    new Blob([Buffer.from("not audio")], { type: "audio/webm" }),
    "temoignage.webm",
  );
  const invalidAudioSubmission = await request("/api/testimonies", {
    method: "POST",
    body: invalidAudioForm,
  });
  assert.equal(invalidAudioSubmission.status, 400);

  const anonymousAudioForm = new FormData();
  const mailboxToken = "a".repeat(43);
  anonymousAudioForm.append("name", "Sœur Aline");
  anonymousAudioForm.append("title", "Ma guérison");
  anonymousAudioForm.append("message", "");
  anonymousAudioForm.append("consent", "true");
  anonymousAudioForm.append("anonymous", "true");
  anonymousAudioForm.append("mailboxToken", mailboxToken);
  anonymousAudioForm.append(
    "audio",
    new Blob([Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x01])], { type: "audio/webm" }),
    "temoignage.webm",
  );
  const anonymousAudioSubmission = await request("/api/testimonies", {
    method: "POST",
    body: anonymousAudioForm,
  });
  assert.equal(anonymousAudioSubmission.status, 201);
  const anonymousAudioData = await anonymousAudioSubmission.json();
  assert.equal(anonymousAudioData.status, "pending");
  const testimonyTokenHash = db.prepare(
    "SELECT mailbox_token_hash FROM testimonies WHERE id = ?",
  ).get(anonymousAudioData.id).mailbox_token_hash;
  assert.match(testimonyTokenHash, /^[a-f0-9]{64}$/);
  assert.notEqual(testimonyTokenHash, mailboxToken);

  assert.equal((await request("/api/testimonies")).status, 404);
  const unauthorizedPrivateAudio = await request(
    `/api/admin/testimonies/${anonymousAudioData.id}/audio`,
  );
  assert.equal(unauthorizedPrivateAudio.status, 401);
  const privateAudio = await request(
    `/api/admin/testimonies/${anonymousAudioData.id}/audio`,
    { headers: adminHeaders },
  );
  assert.equal(privateAudio.status, 200);
  assert.match(privateAudio.headers.get("content-type"), /audio\/webm/);
  assert.deepEqual(
    Buffer.from(await privateAudio.arrayBuffer()),
    Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x01]),
  );
  const hiddenPendingAudio = await request(`/api/testimonies/${anonymousAudioData.id}/audio`);
  assert.equal(hiddenPendingAudio.status, 404);

  const adminTestimonies = await request("/api/admin/testimonies", {
    headers: adminHeaders,
  });
  assert.equal(adminTestimonies.status, 200);
  const adminTestimonyList = await adminTestimonies.json();
  assert.equal(adminTestimonyList.testimonies.length, 1);
  const privateTestimony = adminTestimonyList.testimonies.find(
    (testimony) => testimony.id === anonymousAudioData.id,
  );
  assert.equal(privateTestimony.name, "Sœur Aline");
  assert.equal(privateTestimony.anonymous, true);
  assert.equal(privateTestimony.hasAudio, true);
  assert.equal(privateTestimony.hasMailbox, true);

  const unauthenticatedReply = await jsonRequest(
    `/api/admin/testimonies/${anonymousAudioData.id}/reply`,
    "POST",
    { reply: "Merci pour votre témoignage." },
  );
  assert.equal(unauthenticatedReply.status, 401);
  const adminReply = await jsonRequest(
    `/api/admin/testimonies/${anonymousAudioData.id}/reply`,
    "POST",
    { reply: "Merci pour votre témoignage. Que Dieu vous bénisse." },
    adminHeaders,
  );
  assert.equal(adminReply.status, 200);
  const adminReplyData = await adminReply.json();
  assert.equal(adminReplyData.adminReply, "Merci pour votre témoignage. Que Dieu vous bénisse.");
  assert.ok(adminReplyData.adminReplyAt);
  const mailbox = await jsonRequest("/api/mailbox", "POST", {
    testimonyTokens: [mailboxToken],
    formationTokens: [],
  });
  assert.equal(mailbox.status, 200);
  const mailboxData = await mailbox.json();
  assert.equal(mailboxData.testimonies[0].reply, adminReplyData.adminReply);
  assert.equal(mailboxData.testimonies[0].title, "Ma guérison");

  const invalidMailbox = await jsonRequest("/api/mailbox", "POST", {
    testimonyTokens: ["invalid"],
  });
  assert.equal(invalidMailbox.status, 400);

  const publishAudioTestimony = await jsonRequest(
    `/api/admin/testimonies/${anonymousAudioData.id}`,
    "PATCH",
    { published: true },
    adminHeaders,
  );
  assert.equal(publishAudioTestimony.status, 200);
  assert.equal((await request("/api/testimonies")).status, 404);
  assert.equal(
    (await request(`/api/testimonies/${anonymousAudioData.id}/audio`)).status,
    404,
  );
  const unpublishAudioTestimony = await jsonRequest(
    `/api/admin/testimonies/${anonymousAudioData.id}`,
    "PATCH",
    { published: false },
    adminHeaders,
  );
  assert.equal(unpublishAudioTestimony.status, 200);
  assert.equal(
    (await request(`/api/testimonies/${anonymousAudioData.id}/audio`)).status,
    404,
  );

  const legacyTextSubmission = await jsonRequest("/api/testimonies", "POST", {
    name: "Jean",
    title: "Une nouvelle vie",
    message: "Je partage mon témoignage écrit avec toute la communauté.",
    consent: true,
  });
  assert.equal(legacyTextSubmission.status, 201);
  const legacyTestimony = await legacyTextSubmission.json();
  const replyWithoutMailbox = await jsonRequest(
    `/api/admin/testimonies/${legacyTestimony.id}/reply`,
    "POST",
    { reply: "Merci pour votre témoignage." },
    adminHeaders,
  );
  assert.equal(replyWithoutMailbox.status, 409);

  for (const telephone of ["06ABC123456", "1234567890123"]) {
    const invalidPhone = await jsonRequest("/api/inscription", "POST", {
      nom: "Test",
      prenom: "User",
      telephone1: telephone,
    });
    assert.equal(invalidPhone.status, 400);
  }

  const missingAddress = await jsonRequest("/api/formations", "POST", {
    formation: "Formation biblique",
    nom: "Test",
    prenom: "User",
    telephone: "061234567",
  });
  assert.equal(missingAddress.status, 400);

  const formation = {
    formation: "Formation biblique",
    nom: "Mabiala",
    prenom: "Aline",
    telephone: "+242 06 123 45 67",
    email: "aline@example.org",
    adresse: "12 rue de la Paix",
    ville: "Brazzaville",
    arrondissement: "Bacongo",
  };
  const formationStatusToken = Buffer.alloc(32, 7).toString("base64url");
  const formationStatusHeaders = {
    "X-Formation-Status-Token": formationStatusToken,
  };
  const first = await jsonRequest("/api/formations", "POST", formation, {
    "Idempotency-Key": key(1),
    ...formationStatusHeaders,
  });
  assert.equal(first.status, 201);
  const firstData = await first.json();
  assert.equal("address" in firstData.registration, false);

  const resubmittedWhilePending = await jsonRequest("/api/formations", "POST", {
    ...formation,
    telephone: "061234567",
    email: "aline.updated@example.org",
  }, { "Idempotency-Key": key(2), ...formationStatusHeaders });
  assert.equal(resubmittedWhilePending.status, 200);
  assert.equal((await resubmittedWhilePending.json()).registration.id, firstData.registration.id);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM registrations").get().count, 1);
  assert.notEqual(
    db.prepare("SELECT formation_status_token_hash FROM registrations WHERE id = ?")
      .get(firstData.registration.id).formation_status_token_hash,
    formationStatusToken,
  );
  const missingFormationStatusToken = await request("/api/formations/status");
  assert.equal(missingFormationStatusToken.status, 404);
  const pendingFormationStatus = await request("/api/formations/status", {
    headers: formationStatusHeaders,
  });
  assert.equal(pendingFormationStatus.status, 200);
  const pendingFormationData = await pendingFormationStatus.json();
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(pendingFormationData).filter(([field]) => field !== "updatedAt"),
    ),
    {
      activity: "Formation biblique",
      registrationStatus: "pending",
      trainingStatus: "in_progress",
    },
  );
  assert.equal(typeof pendingFormationData.updatedAt, "string");
  const formationMailbox = await jsonRequest("/api/mailbox", "POST", {
    formationTokens: [formationStatusToken],
  });
  assert.equal(formationMailbox.status, 200);
  const formationMailboxData = await formationMailbox.json();
  assert.equal(formationMailboxData.formations[0].activity, "Formation biblique");
  assert.equal(formationMailboxData.formations[0].registrationStatus, "pending");
  assert.equal(formationMailboxData.formations[0].trainingStatus, "in_progress");

  const cancelledFormationToken = Buffer.alloc(32, 8).toString("base64url");
  const cancelledFormation = await jsonRequest("/api/formations", "POST", {
    ...formation,
    formation: "Formation à annuler",
    telephone: "+242 06 333 44 55",
  }, {
    "Idempotency-Key": "d5a4e5f0-1200-4000-8000-000000000099",
    "X-Formation-Status-Token": cancelledFormationToken,
  });
  assert.equal(cancelledFormation.status, 201);
  const cancelFormationRequest = await request("/api/formations/status", {
    method: "DELETE",
    headers: { "X-Formation-Status-Token": cancelledFormationToken },
  });
  assert.equal(cancelFormationRequest.status, 204);
  const repeatedCancelFormationRequest = await request("/api/formations/status", {
    method: "DELETE",
    headers: { "X-Formation-Status-Token": cancelledFormationToken },
  });
  assert.equal(repeatedCancelFormationRequest.status, 204);
  const cancelledFormationStatus = await request("/api/formations/status", {
    headers: { "X-Formation-Status-Token": cancelledFormationToken },
  });
  assert.equal(cancelledFormationStatus.status, 200);
  assert.equal((await cancelledFormationStatus.json()).registrationStatus, "cancelled");

  const adminRegistrationList = await request("/api/admin/registrations", {
    headers: adminHeaders,
  });
  const adminRegistrationData = await adminRegistrationList.json();
  assert.deepEqual(adminRegistrationData.registrations, []);
  assert.deepEqual(adminRegistrationData.summary.registrations, {});

  const memberDetails = await jsonRequest("/api/inscription", "POST", {
    nom: "Nsimba",
    prenom: "Sarah",
    telephone1: "+242 06 222 33 44",
    telephone2: "+242 05 222 33 44",
    adresse: "8 avenue de la Paix",
    ville: "Brazzaville",
    arrondissement: "Bacongo",
    naissance: "1992-04-15",
    bapteme: "oui",
    statut: "En service",
    services: "Chantre",
  }, { "Idempotency-Key": "d5a4e5f0-1200-4000-8000-000000000010" });
  assert.equal(memberDetails.status, 201);

  const assignMemberAccess = await jsonRequest(
    `/api/admin/administrators/${helperId}/permissions`,
    "PATCH",
    { permissions: ["members"] },
    adminHeaders,
  );
  assert.equal(assignMemberAccess.status, 200);
  assert.equal((await request("/api/admin/annonces", { headers: helperHeaders })).status, 403);
  const helperMemberList = await request(
    "/api/admin/registrations?registrationKind=membership&baptism=baptized",
    { headers: helperHeaders },
  );
  assert.equal(helperMemberList.status, 200);
  const helperMemberData = await helperMemberList.json();
  assert.deepEqual(Object.keys(helperMemberData.summary).sort(), [
    "membershipBaptism",
    "memberships",
  ]);
  assert.equal(helperMemberData.registrations.length, 1);
  const helperCannotReadOtherRegistrationKinds = await request(
    "/api/admin/registrations?registrationKind=formation",
    { headers: helperHeaders },
  );
  assert.equal(helperCannotReadOtherRegistrationKinds.status, 403);
  const helperCannotReadServantDirectory = await request(
    "/api/admin/registrations?registrationKind=membership&hasRole=true",
    { headers: helperHeaders },
  );
  assert.equal(helperCannotReadServantDirectory.status, 403);
  const helperCanUpdateMember = await jsonRequest(
    `/api/admin/registrations/${helperMemberData.registrations[0].id}`,
    "PATCH",
    { churchStatus: "Assistant(e)" },
    helperHeaders,
  );
  assert.equal(helperCanUpdateMember.status, 200);

  const baptizedMembersResponse = await request(
    "/api/admin/registrations?registrationKind=membership&baptism=baptized",
    { headers: adminHeaders },
  );
  assert.equal(baptizedMembersResponse.status, 200);
  const baptizedMembers = await baptizedMembersResponse.json();
  const member = baptizedMembers.registrations[0];
  assert.equal(member.baptism, "oui");
  assert.equal(member.birth_date, "1992-04-15");
  assert.equal(member.secondary_phone, "+242 05 222 33 44");
  assert.equal("answers_json" in member, false);
  assert.equal(baptizedMembers.summary.membershipBaptism.baptized, 1);
  assert.equal(baptizedMembers.summary.membershipBaptism.notBaptized, 0);
  assert.equal(baptizedMembers.summary.membershipBaptism.unspecified, 0);
  const unspecifiedMembersResponse = await request(
    "/api/admin/registrations?registrationKind=membership&baptism=unspecified",
    { headers: adminHeaders },
  );
  assert.equal(unspecifiedMembersResponse.status, 200);
  assert.equal((await unspecifiedMembersResponse.json()).pagination.total, 0);

  const announcement = {
    title: "Culte du dimanche",
    type: "Culte",
    date: "Dimanche 10h",
    lieu: "Brazzaville",
    orateur: "Pasteur Alain",
    orateurImage: "",
    freq: "Hebdomadaire",
    countdownEnabled: true,
    directDay: "7",
    directTime: "09:30",
    contenu: "Bienvenue à tous.",
    image: "",
    expiresAt: "2099-12-31T23:59:59.000Z",
    showInCarousel: false,
    published: true,
  };
  const unauthorizedAnnouncementCreate = await jsonRequest(
    "/api/admin/annonces",
    "POST",
    announcement,
  );
  assert.equal(unauthorizedAnnouncementCreate.status, 401);
  const createdAnnouncement = await jsonRequest(
    "/api/admin/annonces",
    "POST",
    announcement,
    adminHeaders,
  );
  assert.equal(createdAnnouncement.status, 201);
  const announcementData = await createdAnnouncement.json();
  const publicAnnouncements = await request("/api/annonces");
  assert.equal(publicAnnouncements.status, 200);
  assert.equal(publicAnnouncements.headers.get("cache-control"), "no-store");
  const publishedAnnouncements = await publicAnnouncements.json();
  assert.equal(publishedAnnouncements.length, 1);
  assert.equal(publishedAnnouncements[0].countdownEnabled, true);
  assert.equal(publishedAnnouncements[0].directDay, "7");
  assert.equal(publishedAnnouncements[0].directTime, "09:30");
  assert.equal(publishedAnnouncements[0].expiresAt, announcement.expiresAt);
  const invalidAnnouncementExpiry = await jsonRequest(
    "/api/admin/annonces",
    "POST",
    { ...announcement, expiresAt: "not-a-date" },
    adminHeaders,
  );
  assert.equal(invalidAnnouncementExpiry.status, 400);
  const pastAnnouncementExpiry = await jsonRequest(
    "/api/admin/annonces",
    "POST",
    { ...announcement, expiresAt: "2000-01-01T00:00:00.000Z" },
    adminHeaders,
  );
  assert.equal(pastAnnouncementExpiry.status, 400);
  const missingCountdownTime = await jsonRequest(
    "/api/admin/annonces",
    "POST",
    { ...announcement, directTime: "" },
    adminHeaders,
  );
  assert.equal(missingCountdownTime.status, 400);
  const missingCarouselImage = await jsonRequest(
    "/api/admin/annonces",
    "POST",
    { ...announcement, showInCarousel: true },
    adminHeaders,
  );
  assert.equal(missingCarouselImage.status, 400);

  const png = Buffer.from([
    137, 80, 78, 71, 13, 10, 26, 10,
    0, 0, 0, 0, 73, 69, 78, 68,
    174, 66, 96, 130,
  ]);
  const uploadResponse = await request("/api/admin/uploads", {
    method: "POST",
    headers: { ...adminHeaders, "Content-Type": "image/png" },
    body: png,
  });
  assert.equal(uploadResponse.status, 201);
  const uploaded = await uploadResponse.json();
  const uploadedResponse = await request(uploaded.image);
  assert.equal(uploadedResponse.status, 200);
  assert.equal(uploadedResponse.headers.get("content-type"), "image/png");
  assert.equal(
    uploadedResponse.headers.get("cross-origin-resource-policy"),
    "cross-origin",
  );

  const seminar = {
    ...announcement,
    title: "Séminaire de la jeunesse",
    type: "Séminaire",
    countdownEnabled: false,
    directDay: "",
    directTime: "",
    image: uploaded.image,
    orateurImage: uploaded.image,
    showInCarousel: true,
  };
  const createdSeminar = await jsonRequest(
    "/api/admin/annonces",
    "POST",
    seminar,
    adminHeaders,
  );
  assert.equal(createdSeminar.status, 201);
  const createdSeminarData = await createdSeminar.json();
  const publicAnnouncementsWithSeminar = await (await request("/api/annonces")).json();
  assert.equal(publicAnnouncementsWithSeminar.length, 2);
  assert.equal(publicAnnouncementsWithSeminar[0].type, "Séminaire");
  assert.equal(publicAnnouncementsWithSeminar[0].showInCarousel, true);
  assert.equal(publicAnnouncementsWithSeminar[0].orateur, "Pasteur Alain");
  assert.equal(publicAnnouncementsWithSeminar[0].orateurImage, uploaded.image);
  const adminAnnouncementList = await request("/api/admin/annonces", {
    headers: adminHeaders,
  });
  assert.equal(adminAnnouncementList.status, 200);
  const adminAnnouncements = await adminAnnouncementList.json();
  assert.equal(adminAnnouncements[0].showInCarousel, true);
  assert.equal(adminAnnouncements[0].countdownEnabled, false);
  assert.equal(adminAnnouncements[0].orateur, "Pasteur Alain");
  assert.equal(adminAnnouncements[0].orateurImage, uploaded.image);

  for (let index = 2; index <= 7; index += 1) {
    const additionalSlide = await jsonRequest(
      "/api/admin/annonces",
      "POST",
      { ...seminar, title: `Annonce carrousel ${index}` },
      adminHeaders,
    );
    assert.equal(additionalSlide.status, 201);
  }
  const eighthSlide = await jsonRequest(
    "/api/admin/annonces",
    "POST",
    { ...seminar, title: "Annonce carrousel 8" },
    adminHeaders,
  );
  assert.equal(eighthSlide.status, 400);

  const overCapacityUpdate = await jsonRequest(
    `/api/admin/annonces/${announcementData.id}`,
    "PATCH",
    { ...announcement, image: uploaded.image, showInCarousel: true },
    adminHeaders,
  );
  assert.equal(overCapacityUpdate.status, 400);

  const unpublishedAnnouncement = await jsonRequest(
    `/api/admin/annonces/${announcementData.id}`,
    "PATCH",
    {
      ...announcement,
      orateur: "Pasteur modifié",
      image: uploaded.image,
      showInCarousel: true,
      published: false,
    },
    adminHeaders,
  );
  assert.equal(unpublishedAnnouncement.status, 200);
  assert.equal((await unpublishedAnnouncement.json()).orateur, "Pasteur modifié");
  assert.equal((await (await request("/api/annonces")).json()).length, 7);
  const deleteAnnouncement = await request(
    `/api/admin/annonces/${announcementData.id}`,
    { method: "DELETE", headers: adminHeaders },
  );
  assert.equal(deleteAnnouncement.status, 204);
  const expiringAnnouncementResponse = await jsonRequest(
    "/api/admin/annonces",
    "POST",
    { ...announcement, title: "Annonce à expiration" },
    adminHeaders,
  );
  assert.equal(expiringAnnouncementResponse.status, 201);
  const expiringAnnouncement = await expiringAnnouncementResponse.json();
  db.prepare("UPDATE announcements SET expires_at = ? WHERE id = ?")
    .run("2000-01-01T00:00:00.000Z", expiringAnnouncement.id);
  const announcementsAfterExpiry = await request("/api/annonces");
  assert.equal(
    (await announcementsAfterExpiry.json()).some(
      ({ id }) => id === expiringAnnouncement.id,
    ),
    false,
  );
  assert.equal(
    db.prepare("SELECT id FROM announcements WHERE id = ?")
      .get(expiringAnnouncement.id),
    undefined,
  );

  const assignTrainingAccess = await jsonRequest(
    `/api/admin/administrators/${helperId}/permissions`,
    "PATCH",
    { permissions: ["training"] },
    adminHeaders,
  );
  assert.equal(assignTrainingAccess.status, 200);
  const helperFormationUpload = await request("/api/admin/uploads", {
    method: "POST",
    headers: { ...helperHeaders, "Content-Type": "image/png" },
    body: png,
  });
  assert.equal(helperFormationUpload.status, 201);
  const helperFormationImage = await helperFormationUpload.json();
  const helperFormationAnnouncement = {
    ...announcement,
    title: "Formation biblique",
    type: "Formation",
    countdownEnabled: false,
    directDay: "",
    directTime: "",
    image: helperFormationImage.image,
    showInCarousel: false,
  };
  const helperCreatedFormation = await jsonRequest(
    "/api/admin/annonces",
    "POST",
    helperFormationAnnouncement,
    helperHeaders,
  );
  assert.equal(helperCreatedFormation.status, 201);
  const helperCreatedFormationData = await helperCreatedFormation.json();
  const helperAnnouncements = await request("/api/admin/annonces", {
    headers: helperHeaders,
  });
  assert.equal(helperAnnouncements.status, 200);
  const helperAnnouncementData = await helperAnnouncements.json();
  assert.deepEqual(
    helperAnnouncementData.map((item) => item.type),
    ["Formation"],
  );
  const helperCannotCreateCulte = await jsonRequest(
    "/api/admin/annonces",
    "POST",
    announcement,
    helperHeaders,
  );
  assert.equal(helperCannotCreateCulte.status, 403);
  const helperCannotEditCulte = await jsonRequest(
    `/api/admin/annonces/${createdSeminarData.id}`,
    "PATCH",
    { ...seminar, title: "Culte non autorisé" },
    helperHeaders,
  );
  assert.equal(helperCannotEditCulte.status, 403);
  const helperCannotDeleteCulte = await request(
    `/api/admin/annonces/${createdSeminarData.id}`,
    { method: "DELETE", headers: helperHeaders },
  );
  assert.equal(helperCannotDeleteCulte.status, 403);
  const helperCannotChangeFormationType = await jsonRequest(
    `/api/admin/annonces/${helperCreatedFormationData.id}`,
    "PATCH",
    { ...helperFormationAnnouncement, type: "Culte" },
    helperHeaders,
  );
  assert.equal(helperCannotChangeFormationType.status, 403);
  const helperDeleteFormation = await request(
    `/api/admin/annonces/${helperCreatedFormationData.id}`,
    { method: "DELETE", headers: helperHeaders },
  );
  assert.equal(helperDeleteFormation.status, 204);
  const helperPendingFormations = await request(
    "/api/admin/registrations?registrationKind=formation",
    { headers: helperHeaders },
  );
  assert.equal(helperPendingFormations.status, 200);
  const helperFormationsData = await helperPendingFormations.json();
  assert.ok(helperFormationsData.registrations.some(
    (registration) =>
      registration.id === firstData.registration.id && registration.status === "pending",
  ));
  assert.ok(helperFormationsData.registrations.some(
    (registration) =>
      registration.activity_name === "Formation à annuler" &&
      registration.status === "cancelled",
  ));
  const cancelledFormationRecord = helperFormationsData.registrations.find(
    (registration) => registration.activity_name === "Formation à annuler",
  );
  const cancelledFormationApproval = await jsonRequest(
    `/api/admin/registrations/${cancelledFormationRecord.id}`,
    "PATCH",
    { status: "confirmed" },
    helperHeaders,
  );
  assert.equal(cancelledFormationApproval.status, 409);
  const confirmed = await jsonRequest(
    `/api/admin/registrations/${firstData.registration.id}`,
    "PATCH",
    { status: "confirmed" },
    helperHeaders,
  );
  assert.equal(confirmed.status, 200);
  const approvedFormationStatus = await request("/api/formations/status", {
    headers: formationStatusHeaders,
  });
  assert.equal(approvedFormationStatus.status, 200);
  assert.equal((await approvedFormationStatus.json()).registrationStatus, "confirmed");
  const cannotCancelApprovedFormation = await request("/api/formations/status", {
    method: "DELETE",
    headers: formationStatusHeaders,
  });
  assert.equal(cannotCancelApprovedFormation.status, 409);

  const conflictingAdminUpdate = await jsonRequest(
    `/api/admin/registrations/${firstData.registration.id}`,
    "PATCH",
    { status: "rejected" },
    adminHeaders,
  );
  assert.equal(conflictingAdminUpdate.status, 409);

  const confirmedDuplicate = await jsonRequest("/api/formations", "POST", formation, {
    "Idempotency-Key": key(3),
  });
  assert.equal(confirmedDuplicate.status, 409);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM registrations").get().count, 3);

  const rejectedFormation = await jsonRequest("/api/formations", "POST", {
    ...formation,
    formation: "Chant",
  }, { "Idempotency-Key": key(5) });
  assert.equal(rejectedFormation.status, 201);
  const rejectedData = await rejectedFormation.json();
  const rejectRequest = await jsonRequest(
    `/api/admin/registrations/${rejectedData.registration.id}`,
    "PATCH",
    { status: "rejected" },
    adminHeaders,
  );
  assert.equal(rejectRequest.status, 200);
  const resubmittedAfterRejection = await jsonRequest("/api/formations", "POST", {
    ...formation,
    formation: "Chant",
  }, { "Idempotency-Key": key(6) });
  assert.equal(resubmittedAfterRejection.status, 200);
  assert.equal(db.prepare(`
    SELECT COUNT(*) AS count FROM registrations
    WHERE activity_key = 'formation:chant' AND normalized_phone = '061234567'
  `).get().count, 1);

  const trainingResult = await jsonRequest(
    `/api/admin/registrations/${firstData.registration.id}`,
    "PATCH",
    { trainingStatus: "passed" },
    adminHeaders,
  );
  assert.equal(trainingResult.status, 200);
  const passedFormationStatus = await request("/api/formations/status", {
    headers: formationStatusHeaders,
  });
  assert.equal(passedFormationStatus.status, 200);
  assert.equal((await passedFormationStatus.json()).trainingStatus, "passed");
  const passedTrainings = await request(
    "/api/admin/registrations?registrationKind=formation&status=confirmed&trainingStatus=passed",
    { headers: adminHeaders },
  );
  assert.equal(passedTrainings.status, 200);
  const passedTrainingData = await passedTrainings.json();
  assert.equal(passedTrainingData.registrations.length, 1);
  assert.equal(passedTrainingData.registrations[0].training_status, "passed");
  assert.equal(passedTrainingData.summary.training.passed, 1);

  const unconfirmedTrainingResult = await jsonRequest(
    `/api/admin/registrations/${rejectedData.registration.id}`,
    "PATCH",
    { trainingStatus: "failed" },
    adminHeaders,
  );
  assert.equal(unconfirmedTrainingResult.status, 409);

  db.prepare(`
    INSERT INTO registrations (
      registration_kind, activity_key, activity_name, first_name, last_name,
      phone, normalized_phone, answers_json, status, church_status, church_role
    ) VALUES ('membership', 'membership:service-test', 'Inscription à l’église',
              'Membre', 'Test', '060000001', '060000001', '{}',
              'confirmed', 'En service', 'Accueil')
  `).run();
  const servants = await request(
    "/api/admin/registrations?registrationKind=membership&status=confirmed&hasRole=true&churchRole=Accueil",
    { headers: adminHeaders },
  );
  assert.equal(servants.status, 200);
  const servantData = await servants.json();
  assert.equal(servantData.registrations.length, 1);
  assert.equal(servantData.registrations[0].church_role, "Accueil");
  assert.equal(servantData.summary.servants.total, 1);
  assert.equal(servantData.summary.membershipBaptism.baptized, 1);
  assert.equal(servantData.summary.membershipBaptism.notBaptized, 0);
  assert.equal(servantData.summary.membershipBaptism.unspecified, 1);
  const missingBaptism = await request(
    "/api/admin/registrations?registrationKind=membership&baptism=unspecified",
    { headers: adminHeaders },
  );
  assert.equal(missingBaptism.status, 200);
  assert.equal((await missingBaptism.json()).pagination.total, 1);

  const donation = {
    noms_prenoms: "Aline Mabiala",
    phone: "061234567",
    amount: 5000,
    operator: "MTN Mobile Money",
  };
  const firstDonation = await jsonRequest("/api/pay", "POST", donation, {
    "Idempotency-Key": key(4),
  });
  assert.equal(firstDonation.status, 202);
  const firstDonationData = await firstDonation.json();
  assert.match(firstDonationData.message, /Aucun paiement n’a été effectué/);
  assert.match(firstDonationData.message, /MTN Mobile Money/);

  const retriedDonation = await jsonRequest("/api/pay", "POST", donation, {
    "Idempotency-Key": key(4),
  });
  assert.equal(retriedDonation.status, 202);
  const retriedDonationData = await retriedDonation.json();
  assert.equal(retriedDonationData.donationId, firstDonationData.donationId);
  assert.equal(retriedDonationData.replay, true);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM donation_intents").get().count, 1);

  const conflictingReplay = await jsonRequest("/api/pay", "POST", {
    ...donation,
    amount: 7000,
  }, { "Idempotency-Key": key(4) });
  assert.equal(conflictingReplay.status, 409);

  const airtelDonation = await jsonRequest("/api/pay", "POST", {
    ...donation,
    operator: "Airtel Money",
  }, { "Idempotency-Key": key(7) });
  assert.equal(airtelDonation.status, 202);
  const airtelDonationData = await airtelDonation.json();
  assert.match(airtelDonationData.message, /Airtel Money/);
  assert.match(airtelDonationData.message, /Aucun paiement n’a été effectué/);

  for (const [operator, requestKey] of [
    ["Visa / Mastercard", key(8)],
    ["PayPal", key(9)],
  ]) {
    const response = await jsonRequest("/api/pay", "POST", {
      ...donation,
      operator,
    }, { "Idempotency-Key": requestKey });
    assert.equal(response.status, 202);
    const responseData = await response.json();
    assert.ok(responseData.message.includes(operator));
    assert.match(responseData.message, /Aucun paiement n’a été effectué/);
  }

  const registrations = await request("/api/admin/registrations?status=confirmed", {
    headers: adminHeaders,
  });
  assert.equal(registrations.status, 200);
  const registrationData = await registrations.json();
  assert.ok(registrationData.registrations.length > 0);
  assert.ok(registrationData.registrations.every(
    (registration) => registration.registration_kind === "membership",
  ));
  assert.equal(registrationData.registrations[0].status, "confirmed");

  const donations = await request("/api/admin/donations", { headers: adminHeaders });
  assert.equal(donations.status, 200);
  const donationData = await donations.json();
  const donationRows = donationData.donations;
  assert.equal(donationRows.length, 4);
  assert.equal(donationRows[0].status, "pending_provider");
  assert.deepEqual(
    donationRows.map((row) => row.operator).sort(),
    ["Airtel Money", "MTN Mobile Money", "PayPal", "Visa / Mastercard"].sort(),
  );
  assert.deepEqual(donationData.summary.donations, {
    total: 4,
    pending_provider: 4,
    pending: 0,
    succeeded: 0,
    failed: 0,
  });

  const forwardedIp = "198.51.100.10";
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const response = await jsonRequest("/api/admin/auth/login", "POST", {
      email: ADMIN_EMAIL,
      password: "wrong-password",
    }, { "X-Forwarded-For": forwardedIp });
    assert.equal(response.status, 401);
  }
  const rateLimited = await jsonRequest("/api/admin/auth/login", "POST", {
    email: ADMIN_EMAIL,
    password: "wrong-password",
  }, { "X-Forwarded-For": forwardedIp });
  assert.equal(rateLimited.status, 429);

  const separateIp = await jsonRequest("/api/admin/auth/login", "POST", {
    email: ADMIN_EMAIL,
    password: "wrong-password",
  }, { "X-Forwarded-For": "198.51.100.11" });
  assert.equal(separateIp.status, 401);
});

test("servant administrators can view only profile photos in their directory", async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "egc-servant-photo-test-"));
  const databasePath = path.join(directory, "test.sqlite");
  const { app, db } = createApp({
    databasePath,
    jwtSecret: JWT_SECRET,
    adminEmail: ADMIN_EMAIL,
    adminPassword: ADMIN_PASSWORD,
  });
  const server = createServer(app);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    db.close();
    await rm(directory, { recursive: true, force: true });
  });

  const adminId = Number(db.prepare(`
    INSERT INTO admins (email, password_hash, role, permissions_json, must_change_password)
    VALUES ('servants@example.org', 'unused', 'admin', '["servants"]', 0)
  `).run().lastInsertRowid);
  const token = jwt.sign(
    { role: "admin" },
    JWT_SECRET,
    { algorithm: "HS256", subject: String(adminId), expiresIn: "1h" },
  );
  const photoFilename = `${randomUUID()}.png`;
  const insertRegistration = db.prepare(`
    INSERT INTO registrations (
      registration_kind, activity_key, activity_name, first_name, last_name,
      phone, normalized_phone, answers_json, church_role, profile_photo_filename
    ) VALUES (?, ?, ?, ?, ?, ?, ?, '{}', ?, ?)
  `);
  const servantId = Number(insertRegistration.run(
    "membership",
    "membership:egc-mobile",
    "Accès à l’application EGC",
    "Aline",
    "Moké",
    "061234567",
    "061234567",
    "Accueil",
    photoFilename,
  ).lastInsertRowid);
  const nonServantId = Number(insertRegistration.run(
    "membership",
    "membership:egc-mobile",
    "Accès à l’application EGC",
    "Paul",
    "Nsimba",
    "061234568",
    "061234568",
    "",
    photoFilename,
  ).lastInsertRowid);
  const formationId = Number(insertRegistration.run(
    "formation",
    "formation:etude-biblique",
    "Étude biblique",
    "David",
    "Nsimba",
    "061234569",
    "061234569",
    "",
    photoFilename,
  ).lastInsertRowid);
  const profilePhotoDirectory = path.join(directory, "member-profile-photos");
  await mkdir(profilePhotoDirectory, { recursive: true });
  await writeFile(path.join(profilePhotoDirectory, photoFilename), Buffer.from("private photo"));

  const photoRequest = (id, headers = {}) => fetch(
    `${baseUrl}/api/admin/registrations/${id}/photo`,
    { headers },
  );
  assert.equal((await photoRequest(servantId)).status, 401);
  const allowedPhoto = await photoRequest(servantId, { Authorization: `Bearer ${token}` });
  assert.equal(allowedPhoto.status, 200);
  assert.equal(await allowedPhoto.text(), "private photo");
  assert.equal((await photoRequest(nonServantId, { Authorization: `Bearer ${token}` })).status, 403);
  assert.equal((await photoRequest(formationId, { Authorization: `Bearer ${token}` })).status, 403);
});

test("pending members can log in and receive access after admin approval", async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "egc-member-auth-test-"));
  const { app, db } = createApp({
    databasePath: path.join(directory, "test.sqlite"),
    jwtSecret: JWT_SECRET,
    adminEmail: ADMIN_EMAIL,
    adminPassword: ADMIN_PASSWORD,
    trustProxyHops: 1,
    liveKitUrl: "wss://livekit.example.org",
    liveKitApiKey: "test-livekit-key",
    liveKitApiSecret: "test-livekit-api-secret",
  });
  const server = createServer(app);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    db.close();
    await rm(directory, { recursive: true, force: true });
  });

  const jsonRequest = (route, method, body, headers = {}) => fetch(`${baseUrl}${route}`, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  const memberMultipartRequest = (route, fields, headers = {}) => {
    const body = new FormData();
    for (const [name, value] of Object.entries(fields)) body.append(name, value);
    body.append(
      "profilePhoto",
      new Blob([Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], {
        type: "image/png",
      }),
      "profile.png",
    );
    return fetch(`${baseUrl}${route}`, { method: "POST", body, headers });
  };
  db.prepare(`
    INSERT INTO registrations (
      registration_kind, activity_key, activity_name, first_name, last_name,
      phone, normalized_phone, email, answers_json, status
    ) VALUES ('membership', 'membership:church', 'Adhésion à l’église',
      'Aline', 'Moké', '+242061234567', '061234567', NULL, '{}', 'confirmed')
  `).run();

  const weakPassword = await memberMultipartRequest("/api/members/register", {
    firstName: "Aline",
    lastName: "Moké",
    phone: "+242061234567",
    email: "",
    password: "password",
  });
  assert.equal(weakPassword.status, 400);

  const missingPhoto = await jsonRequest("/api/members/register", "POST", {
    firstName: "Aline",
    lastName: "Moké",
    phone: "+242061234567",
    email: "",
    password: "eglise2026",
  });
  assert.equal(missingPhoto.status, 400);

  const registration = await memberMultipartRequest("/api/members/register", {
    firstName: "Aline",
    lastName: "Moké",
    phone: "+242061234567",
    email: "aline@example.org",
    password: "eglise2026",
  });
  assert.equal(registration.status, 201);
  const registered = await registration.json();
  assert.equal(
    db.prepare(`
      SELECT status FROM registrations WHERE activity_key = 'membership:church'
    `).get().status,
    "confirmed",
  );

  const pendingLogin = await jsonRequest("/api/members/login", "POST", {
    identifier: "+242061234567",
    password: "eglise2026",
  });
  assert.equal(pendingLogin.status, 200);
  const pendingSession = await pendingLogin.json();
  assert.equal(pendingSession.status, "pending");
  assert.ok(pendingSession.token);

  const pendingStatus = await jsonRequest(
    "/api/members/session",
    "GET",
    undefined,
    { Authorization: `Bearer ${pendingSession.token}` },
  );
  assert.equal(pendingStatus.status, 200);
  assert.equal((await pendingStatus.json()).status, "pending");

  const duplicate = await memberMultipartRequest("/api/members/register", {
    firstName: "Aline",
    lastName: "Moké",
    phone: "+242061234567",
    email: "aline@example.org",
    password: "eglise2026",
  });
  assert.equal(duplicate.status, 409);

  const duplicateEmail = await memberMultipartRequest("/api/members/register", {
    firstName: "Paul",
    lastName: "Moké",
    phone: "+242069876543",
    email: "ALINE@example.org",
    password: "eglise2026",
  });
  assert.equal(duplicateEmail.status, 409);

  const adminLogin = await jsonRequest("/api/admin/auth/login", "POST", {
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
  });
  assert.equal(adminLogin.status, 200);
  const { token } = await adminLogin.json();

  const liveStatusResponse = await jsonRequest(
    "/api/admin/live",
    "GET",
    undefined,
    { Authorization: `Bearer ${token}` },
  );
  assert.equal(liveStatusResponse.status, 200);
  const liveStatus = await liveStatusResponse.json();
  assert.ok(
    liveStatus.privateLive.authorizedMembers.some(
      (member) => member.status === "pending",
    ),
  );

  db.prepare(`
    UPDATE live_settings
    SET room_name = ?, title = ?, resolution = ?
    WHERE id = 1
  `).run("egc-test-room", "Culte de test", "720p");

  const pendingLiveToken = await jsonRequest(
    "/api/members/live/token",
    "POST",
    {},
    { Authorization: `Bearer ${pendingSession.token}` },
  );
  assert.equal(pendingLiveToken.status, 200);
  const pendingLiveTokenData = await pendingLiveToken.json();
  const pendingLiveClaims = jwt.decode(pendingLiveTokenData.token);
  assert.equal(pendingLiveClaims.video.canPublishData, true);
  assert.equal(pendingLiveClaims.video.canPublish, false);

  const profilePhotoResponse = await fetch(
    `${baseUrl}/api/admin/registrations/${registered.registration.id}/photo`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  assert.equal(profilePhotoResponse.status, 200);
  assert.equal(profilePhotoResponse.headers.get("content-type"), "image/png");

  const linkedFormation = await jsonRequest("/api/formations", "POST", {
    formation: "Parcours biblique",
    nom: "Moké",
    prenom: "Aline",
    telephone: "+242061234567",
    adresse: "Rue de la paix",
    ville: "Brazzaville",
    arrondissement: "Poto-Poto",
  });
  assert.equal(linkedFormation.status, 201);
  const linkedRegistration = (await linkedFormation.json()).registration;
  const linkedPhotoResponse = await fetch(
    `${baseUrl}/api/admin/registrations/${linkedRegistration.id}/photo`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  assert.equal(linkedPhotoResponse.status, 200);

  const standaloneFormation = await memberMultipartRequest("/api/formations", {
    formation: "Étude biblique",
    nom: "Nsimba",
    prenom: "David",
    telephone: "+242068765432",
    adresse: "Avenue des fleurs",
    ville: "Brazzaville",
    arrondissement: "Moungali",
  });
  assert.equal(standaloneFormation.status, 201);
  const standaloneRegistration = (await standaloneFormation.json()).registration;
  const standalonePhotoResponse = await fetch(
    `${baseUrl}/api/admin/registrations/${standaloneRegistration.id}/photo`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  assert.equal(standalonePhotoResponse.status, 200);

  const createdMemberResponse = await jsonRequest("/api/admin/members", "POST", {
    firstName: "Paul",
    lastName: "Moké",
    phone: "+242069876543",
    email: "paul@example.org",
    address: "Rue de la paix",
    city: "Brazzaville",
    district: "Poto-Poto",
  }, { Authorization: `Bearer ${token}` });
  assert.equal(createdMemberResponse.status, 201);
  const createdMember = await createdMemberResponse.json();
  assert.match(createdMember.registration.username, /^EGC-[A-F0-9]{24}$/);
  assert.equal(createdMember.registration.status, "confirmed");

  const claimStart = await jsonRequest("/api/members/claim/start", "POST", {
    username: createdMember.registration.username,
  });
  assert.equal(claimStart.status, 200);
  assert.equal((await claimStart.json()).requiresActivation, true);

  const activatedResponse = await memberMultipartRequest("/api/members/claim", {
    username: createdMember.registration.username,
    password: "paul2026",
  });
  assert.equal(activatedResponse.status, 201);
  const activatedSession = await activatedResponse.json();
  assert.equal(activatedSession.status, "confirmed");
  assert.ok(activatedSession.token);

  const memberPhotoHeaders = {
    Authorization: `Bearer ${activatedSession.token}`,
  };
  const unauthenticatedChurchRoleRequest = await jsonRequest(
    "/api/members/profile/church-role",
    "POST",
    { churchRole: "Communication" },
  );
  assert.equal(unauthenticatedChurchRoleRequest.status, 401);
  const invalidChurchRoleRequest = await jsonRequest(
    "/api/members/profile/church-role",
    "POST",
    { churchRole: "Trésorier" },
    memberPhotoHeaders,
  );
  assert.equal(invalidChurchRoleRequest.status, 400);

  const departmentHeadRoleRequest = await jsonRequest(
    "/api/members/profile/church-role",
    "POST",
    { churchRole: "Chef de département" },
    memberPhotoHeaders,
  );
  assert.equal(departmentHeadRoleRequest.status, 200);
  assert.deepEqual(await departmentHeadRoleRequest.json(), {
    success: true,
    churchRole: "Chef de département",
    churchRoleStatus: "pending",
  });

  const memberChurchRoleRequest = await jsonRequest(
    "/api/members/profile/church-role",
    "POST",
    { churchRole: "Communication" },
    memberPhotoHeaders,
  );
  assert.equal(memberChurchRoleRequest.status, 200);
  assert.deepEqual(await memberChurchRoleRequest.json(), {
    success: true,
    churchRole: "Communication",
    churchRoleStatus: "pending",
  });
  const pendingRoleSession = await fetch(`${baseUrl}/api/members/session`, {
    headers: memberPhotoHeaders,
  });
  const pendingRoleSessionData = await pendingRoleSession.json();
  assert.equal(pendingRoleSession.status, 200);
  assert.equal(pendingRoleSessionData.member.churchRole, "Communication");
  assert.equal(pendingRoleSessionData.member.churchRoleStatus, "pending");
  assert.equal(pendingRoleSessionData.member.address, "Rue de la paix");
  assert.equal(pendingRoleSessionData.member.city, "Brazzaville");
  assert.equal(pendingRoleSessionData.member.district, "Poto-Poto");

  const unauthenticatedAppData = await jsonRequest(
    "/api/members/app-data",
    "GET",
  );
  assert.equal(unauthenticatedAppData.status, 401);
  const syncedAt = Date.now();
  const savedAppData = await jsonRequest(
    "/api/members/app-data",
    "PUT",
    {
      entries: [{
        key: "egc_bible_completed_chapters",
        value: ["Genèse::1", "Genèse::2"],
        updatedAt: syncedAt,
      }],
    },
    memberPhotoHeaders,
  );
  assert.equal(savedAppData.status, 200);
  const staleAppData = await jsonRequest(
    "/api/members/app-data",
    "PUT",
    {
      entries: [{
        key: "egc_bible_completed_chapters",
        value: [],
        updatedAt: syncedAt - 1,
      }],
    },
    memberPhotoHeaders,
  );
  assert.deepEqual((await staleAppData.json()).entries[0].value, [
    "Genèse::1",
    "Genèse::2",
  ]);
  const invalidAppData = await jsonRequest(
    "/api/members/app-data",
    "PUT",
    { entries: [{ key: "egc_member_session", value: "private", updatedAt: Date.now() }] },
    memberPhotoHeaders,
  );
  assert.equal(invalidAppData.status, 400);
  const otherMemberAppData = await jsonRequest(
    "/api/members/app-data",
    "GET",
    undefined,
    { Authorization: `Bearer ${pendingSession.token}` },
  );
  assert.deepEqual((await otherMemberAppData.json()).entries, []);

  const linkedPrayer = await jsonRequest(
    "/api/prayers",
    "POST",
    {
      name: "Paul Moké",
      phone: "069876543",
      request: "Merci de prier pour ma famille.",
      anonymous: false,
    },
    memberPhotoHeaders,
  );
  assert.equal(linkedPrayer.status, 201);
  const linkedPrayerId = (await linkedPrayer.json()).id;
  const memberActivities = await jsonRequest(
    "/api/members/activities",
    "GET",
    undefined,
    memberPhotoHeaders,
  );
  assert.equal(memberActivities.status, 200);
  assert.ok(
    (await memberActivities.json()).prayers.some(
      (prayer) => prayer.id === linkedPrayerId,
    ),
  );
  const otherMemberActivities = await jsonRequest(
    "/api/members/activities",
    "GET",
    undefined,
    { Authorization: `Bearer ${pendingSession.token}` },
  );
  assert.deepEqual((await otherMemberActivities.json()).prayers, []);

  assert.deepEqual(
    { ...db.prepare(`
      SELECT church_status, church_role, church_role_status
      FROM registrations WHERE id = ?
    `).get(createdMember.registration.id) },
    {
      church_status: "",
      church_role: "Communication",
      church_role_status: "pending",
    },
  );

  const pendingServants = await fetch(
    `${baseUrl}/api/admin/registrations?registrationKind=membership&status=confirmed&hasRole=true`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  assert.equal(pendingServants.status, 200);
  assert.equal((await pendingServants.json()).registrations.length, 0);
  const pendingServantsWithRequests = await fetch(
    `${baseUrl}/api/admin/registrations?registrationKind=membership&status=confirmed&hasRole=true&includePendingRoleRequests=true`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  const pendingServantsWithRequestsData = await pendingServantsWithRequests.json();
  assert.equal(pendingServantsWithRequests.status, 200);
  assert.equal(
    pendingServantsWithRequestsData.registrations.some(
      (registration) => registration.id === createdMember.registration.id,
    ),
    true,
  );
  const memberDirectory = await fetch(
    `${baseUrl}/api/admin/registrations?registrationKind=membership&status=confirmed`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  const memberDirectoryData = await memberDirectory.json();
  assert.equal(memberDirectory.status, 200);
  assert.equal(
    memberDirectoryData.registrations.find(
      (registration) => registration.id === createdMember.registration.id,
    ).church_role_status,
    "pending",
  );

  const approveChurchRole = await jsonRequest(
    `/api/admin/registrations/${createdMember.registration.id}`,
    "PATCH",
    { churchRoleStatus: "approved" },
    { Authorization: `Bearer ${token}` },
  );
  assert.equal(approveChurchRole.status, 200);
  assert.deepEqual(
    { ...db.prepare(`
      SELECT church_status, church_role, church_role_status
      FROM registrations WHERE id = ?
    `).get(createdMember.registration.id) },
    {
      church_status: "En service",
      church_role: "Communication",
      church_role_status: "approved",
    },
  );
  const approvedServants = await fetch(
    `${baseUrl}/api/admin/registrations?registrationKind=membership&status=confirmed&hasRole=true&churchRole=Communication`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  assert.equal(approvedServants.status, 200);
  assert.equal((await approvedServants.json()).registrations.length, 1);
  const updatedMemberSession = await fetch(`${baseUrl}/api/members/session`, {
    headers: memberPhotoHeaders,
  });
  const updatedMemberSessionData = await updatedMemberSession.json();
  assert.equal(updatedMemberSession.status, 200);
  assert.equal(updatedMemberSessionData.member.churchRole, "Communication");
  assert.equal(updatedMemberSessionData.member.churchRoleStatus, "approved");

  const updatedProfile = await jsonRequest(
    "/api/members/profile",
    "PATCH",
    {
      firstName: "Paul",
      lastName: "Mavoungou",
      phone: "+242069876543",
      email: "paul.updated@example.org",
      address: "Rue des Lilas",
      city: "Brazzaville",
      district: "Poto-Poto",
    },
    memberPhotoHeaders,
  );
  assert.equal(updatedProfile.status, 200);
  const updatedProfileData = await updatedProfile.json();
  assert.equal(updatedProfileData.member.firstName, "Paul");
  assert.equal(updatedProfileData.member.address, "Rue des Lilas");
  assert.deepEqual(
    { ...db.prepare(`
      SELECT first_name, last_name, phone, email, address, city, district
      FROM registrations WHERE id = ?
    `).get(createdMember.registration.id) },
    {
      first_name: "Paul",
      last_name: "Mavoungou",
      phone: "+242069876543",
      email: "paul.updated@example.org",
      address: "Rue des Lilas",
      city: "Brazzaville",
      district: "Poto-Poto",
    },
  );

  const changeApprovedChurchRole = await jsonRequest(
    "/api/members/profile/church-role",
    "POST",
    { churchRole: "Accueil" },
    memberPhotoHeaders,
  );
  assert.equal(changeApprovedChurchRole.status, 409);

  const privateMemberPhoto = await fetch(
    `${baseUrl}/api/members/profile/photo`,
    { headers: memberPhotoHeaders },
  );
  assert.equal(privateMemberPhoto.status, 200);
  assert.equal(privateMemberPhoto.headers.get("content-type"), "image/png");
  assert.match(privateMemberPhoto.headers.get("cache-control"), /private, no-store/);
  assert.equal(
    (await fetch(`${baseUrl}/api/members/profile/photo`)).status,
    401,
  );

  const originalPhotoFilename = db.prepare(`
    SELECT profile_photo_filename FROM registrations WHERE id = ?
  `).get(createdMember.registration.id).profile_photo_filename;
  const updatedPhotoResponse = await memberMultipartRequest(
    "/api/members/profile/photo",
    {},
    memberPhotoHeaders,
  );
  assert.equal(updatedPhotoResponse.status, 200);
  assert.equal((await updatedPhotoResponse.json()).success, true);
  const updatedPhotoFilename = db.prepare(`
    SELECT profile_photo_filename FROM registrations WHERE id = ?
  `).get(createdMember.registration.id).profile_photo_filename;
  assert.notEqual(updatedPhotoFilename, originalPhotoFilename);
  assert.equal(
    (await fetch(`${baseUrl}/api/members/profile/photo`, {
      headers: memberPhotoHeaders,
    })).status,
    200,
  );

  const repeatedActivation = await memberMultipartRequest("/api/members/claim", {
    username: createdMember.registration.username,
    password: "paul2027",
  });
  assert.equal(repeatedActivation.status, 409);

  const usernameLogin = await jsonRequest("/api/members/login", "POST", {
    identifier: createdMember.registration.username,
    password: "paul2026",
  });
  assert.equal(usernameLogin.status, 200);

  const unconfirmedUsername = `EGC-${randomUUID().replace(/-/g, "").slice(0, 24).toUpperCase()}`;
  db.prepare(`
    INSERT INTO registrations (
      registration_kind, activity_key, activity_name, first_name, last_name,
      phone, normalized_phone, answers_json, status, member_username
    ) VALUES (
      'membership', 'membership:egc-mobile', 'Accès à l’application EGC',
      'David', 'Nsimba', '+242068123456', '068123456', '{}', 'pending', ?
    )
  `).run(unconfirmedUsername);
  const unconfirmedClaimStart = await jsonRequest("/api/members/claim/start", "POST", {
    username: unconfirmedUsername,
  }, { "X-Forwarded-For": "198.51.100.77" });
  assert.equal(unconfirmedClaimStart.status, 404);
  const unconfirmedActivation = await memberMultipartRequest("/api/members/claim", {
    username: unconfirmedUsername,
    password: "david2026",
  }, { "X-Forwarded-For": "198.51.100.77" });
  assert.equal(unconfirmedActivation.status, 409);

  const approve = await jsonRequest(
    `/api/admin/registrations/${registered.registration.id}`,
    "PATCH",
    { status: "confirmed" },
    { Authorization: `Bearer ${token}` },
  );
  assert.equal(approve.status, 200);

  const approvedStatus = await jsonRequest(
    "/api/members/session",
    "GET",
    undefined,
    { Authorization: `Bearer ${pendingSession.token}` },
  );
  assert.equal(approvedStatus.status, 200);
  assert.equal((await approvedStatus.json()).status, "confirmed");

  const confirmedLiveToken = await jsonRequest(
    "/api/members/live/token",
    "POST",
    {},
    { Authorization: `Bearer ${pendingSession.token}` },
  );
  assert.equal(confirmedLiveToken.status, 200);
  assert.equal(jwt.decode((await confirmedLiveToken.json()).token).video.canPublishData, true);

  const reject = await jsonRequest(
    `/api/admin/registrations/${registered.registration.id}`,
    "PATCH",
    { status: "rejected" },
    { Authorization: `Bearer ${token}` },
  );
  assert.equal(reject.status, 200);

  const rejectedStatus = await jsonRequest(
    "/api/members/session",
    "GET",
    undefined,
    { Authorization: `Bearer ${pendingSession.token}` },
  );
  assert.equal(rejectedStatus.status, 200);
  assert.equal((await rejectedStatus.json()).status, "rejected");

  const rejectedLiveToken = await jsonRequest(
    "/api/members/live/token",
    "POST",
    {},
    { Authorization: `Bearer ${pendingSession.token}` },
  );
  assert.equal(rejectedLiveToken.status, 403);

  const rejectedLogin = await jsonRequest("/api/members/login", "POST", {
    identifier: "aline@example.org",
    password: "eglise2026",
  });
  assert.equal(rejectedLogin.status, 200);
  assert.equal((await rejectedLogin.json()).status, "rejected");

  const reapprove = await jsonRequest(
    `/api/admin/registrations/${registered.registration.id}`,
    "PATCH",
    { status: "confirmed" },
    { Authorization: `Bearer ${token}` },
  );
  assert.equal(reapprove.status, 200);
  const reapprovedStatus = await jsonRequest(
    "/api/members/session",
    "GET",
    undefined,
    { Authorization: `Bearer ${pendingSession.token}` },
  );
  assert.equal(reapprovedStatus.status, 200);
  assert.equal((await reapprovedStatus.json()).status, "confirmed");

  const confirmedLogin = await jsonRequest("/api/members/login", "POST", {
    identifier: "aline@example.org",
    password: "eglise2026",
  });
  assert.equal(confirmedLogin.status, 200);
  const session = await confirmedLogin.json();
  assert.equal(session.status, "confirmed");
  assert.equal(session.member.firstName, "Aline");
  assert.ok(session.token);

  const memberFormation = await jsonRequest(
    "/api/formations",
    "POST",
    {
      formation: "Parcours biblique",
      nom: "Moké",
      prenom: "Paul",
      telephone: "+242069876543",
      adresse: "Rue de la paix",
      ville: "Brazzaville",
      arrondissement: "Poto-Poto",
    },
    memberPhotoHeaders,
  );
  assert.ok([200, 201].includes(memberFormation.status));
  const memberTestimony = await jsonRequest(
    "/api/testimonies",
    "POST",
    {
      title: "Un témoignage de reconnaissance",
      name: "Paul Moké",
      message: "Je remercie Dieu pour ma famille.",
      consent: true,
      anonymous: false,
    },
    memberPhotoHeaders,
  );
  assert.equal(memberTestimony.status, 201);
  const memberDonation = await jsonRequest(
    "/api/pay",
    "POST",
    {
      noms_prenoms: "Paul Moké",
      phone: "069876543",
      amount: 5000,
      operator: "MTN Mobile Money",
    },
    {
      ...memberPhotoHeaders,
      "Idempotency-Key": randomUUID(),
    },
  );
  assert.equal(memberDonation.status, 202);
  const linkedActivities = await jsonRequest(
    "/api/members/activities",
    "GET",
    undefined,
    memberPhotoHeaders,
  );
  const linkedActivityData = await linkedActivities.json();
  assert.equal(linkedActivities.status, 200);
  assert.ok(linkedActivityData.formations.some(
    (formation) => formation.activityName === "Parcours biblique",
  ));
  assert.ok(linkedActivityData.testimonies.some(
    (testimony) => testimony.title === "Un témoignage de reconnaissance",
  ));
  assert.equal(linkedActivityData.donations.length, 1);

  const presence = await jsonRequest(
    "/api/members/presence",
    "POST",
    {},
    memberPhotoHeaders,
  );
  assert.equal(presence.status, 204);
  const refreshedMemberDirectory = await fetch(
    `${baseUrl}/api/admin/registrations?registrationKind=membership&status=confirmed`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  const refreshedMemberDirectoryData = await refreshedMemberDirectory.json();
  const paulInDirectory = refreshedMemberDirectoryData.registrations.find(
    (registration) => registration.id === createdMember.registration.id,
  );
  assert.equal(paulInDirectory.is_online, 1);
  assert.ok(paulInDirectory.last_seen_at);

  const broadcast = await jsonRequest(
    "/api/admin/messages",
    "POST",
    {
      title: "Information pour les membres",
      body: "La réunion aura lieu samedi.",
      filter: { type: "all" },
    },
    { Authorization: `Bearer ${token}` },
  );
  assert.equal(broadcast.status, 201);
  assert.ok((await broadcast.json()).recipientCount >= 2);
  const functionBroadcast = await jsonRequest(
    "/api/admin/messages",
    "POST",
    {
      title: "Réunion des communicateurs",
      body: "La réunion commence à 15 h.",
      filter: { type: "function", value: "Communication" },
    },
    { Authorization: `Bearer ${token}` },
  );
  assert.equal(functionBroadcast.status, 201);
  assert.equal((await functionBroadcast.json()).recipientCount, 1);
  const statusBroadcast = await jsonRequest(
    "/api/admin/messages",
    "POST",
    {
      title: "Rappel pour les membres en attente",
      body: "Votre dossier est en cours de validation.",
      filter: { type: "status", value: "pending" },
    },
    { Authorization: `Bearer ${token}` },
  );
  assert.equal(statusBroadcast.status, 201);
  assert.equal((await statusBroadcast.json()).recipientCount, 1);
  const noRecipientBroadcast = await jsonRequest(
    "/api/admin/messages",
    "POST",
    {
      title: "Message sans destinataire",
      body: "Aucun compte ne doit recevoir ceci.",
      filter: { type: "status", value: "rejected" },
    },
    { Authorization: `Bearer ${token}` },
  );
  assert.equal(noRecipientBroadcast.status, 409);
  const memberMessages = await jsonRequest(
    "/api/members/messages",
    "GET",
    undefined,
    memberPhotoHeaders,
  );
  assert.equal(memberMessages.status, 200);
  assert.equal((await memberMessages.json()).messages[0].isUnread, true);
  const markMessagesRead = await jsonRequest(
    "/api/members/messages/read",
    "PATCH",
    {},
    memberPhotoHeaders,
  );
  assert.equal(markMessagesRead.status, 200);
  const readMessages = await jsonRequest(
    "/api/members/messages",
    "GET",
    undefined,
    memberPhotoHeaders,
  );
  assert.equal((await readMessages.json()).messages[0].isUnread, false);

  const deleteMember = await jsonRequest(
    `/api/admin/members/${createdMember.registration.id}`,
    "DELETE",
    undefined,
    { Authorization: `Bearer ${token}` },
  );
  assert.equal(deleteMember.status, 200);
  assert.equal((await deleteMember.json()).success, true);
  assert.equal(
    db.prepare("SELECT COUNT(*) AS count FROM prayer_requests WHERE member_id = ?")
      .get(createdMember.registration.id).count,
    0,
  );
  assert.equal(
    db.prepare("SELECT COUNT(*) AS count FROM testimonies WHERE member_id = ?")
      .get(createdMember.registration.id).count,
    0,
  );
  assert.equal(
    db.prepare("SELECT COUNT(*) AS count FROM donation_intents WHERE member_id = ?")
      .get(createdMember.registration.id).count,
    0,
  );
  assert.equal(
    db.prepare("SELECT COUNT(*) AS count FROM member_app_data WHERE member_id = ?")
      .get(createdMember.registration.id).count,
    0,
  );
  assert.equal(
    db.prepare("SELECT COUNT(*) AS count FROM member_message_recipients WHERE member_id = ?")
      .get(createdMember.registration.id).count,
    0,
  );
  assert.equal(
    (await fetch(`${baseUrl}/api/members/session`, {
      headers: memberPhotoHeaders,
    })).status,
    404,
  );
  const otherMemberMessages = await jsonRequest(
    "/api/members/messages",
    "GET",
    undefined,
    { Authorization: `Bearer ${pendingSession.token}` },
  );
  assert.ok((await otherMemberMessages.json()).messages.length > 0);
});

test("server refuses weak secrets and bootstrap passwords", () => {
  assert.throws(() => createApp({
    databasePath: ":memory:",
    jwtSecret: "short",
    adminEmail: ADMIN_EMAIL,
    adminPassword: ADMIN_PASSWORD,
  }), /JWT_SECRET/);
  assert.throws(() => createApp({
    databasePath: ":memory:",
    jwtSecret: JWT_SECRET,
    adminEmail: ADMIN_EMAIL,
    adminPassword: "short",
  }), /ADMIN_EMAIL/);
  assert.throws(() => createApp({
    databasePath: ":memory:",
    jwtSecret: JWT_SECRET,
    adminEmail: ADMIN_EMAIL,
    adminPassword: ADMIN_PASSWORD,
    trustProxyHops: -1,
  }), /TRUST_PROXY_HOPS/);
});

test("visit plans require consent and are available only in the authenticated admin area", async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "egc-visit-plan-test-"));
  const { app, db } = createApp({
    databasePath: path.join(directory, "test.sqlite"),
    jwtSecret: JWT_SECRET,
    adminEmail: ADMIN_EMAIL,
    adminPassword: ADMIN_PASSWORD,
  });
  const server = createServer(app);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const request = (route, options = {}) => fetch(`${baseUrl}${route}`, options);
  const jsonRequest = (route, method, body, headers = {}) => request(route, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    db.close();
    await rm(directory, { recursive: true, force: true });
  });

  const plan = {
    firstName: "Aline",
    contact: "aline@example.org",
    visitDate: "2026-12-06",
    adults: 2,
    children: 1,
    firstVisit: true,
    needs: "Accueil avec une poussette",
    consent: true,
  };
  assert.equal((await request("/api/admin/visit-plans")).status, 401);
  assert.equal((await jsonRequest("/api/visits", "POST", { ...plan, consent: false })).status, 400);
  assert.equal((await jsonRequest("/api/visits", "POST", { ...plan, visitDate: "2026-02-31" })).status, 400);

  const created = await jsonRequest("/api/visits", "POST", plan);
  assert.equal(created.status, 201);
  const { id } = await created.json();
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM visit_plans").get().count, 1);

  const login = await jsonRequest("/api/admin/auth/login", "POST", {
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
  });
  const { token } = await login.json();
  const adminHeaders = { Authorization: `Bearer ${token}` };
  const list = await request("/api/admin/visit-plans", { headers: adminHeaders });
  assert.equal(list.status, 200);
  const data = await list.json();
  assert.equal(data.pagination.total, 1);
  assert.equal(data.visitPlans[0].first_name, "Aline");
  assert.equal(data.visitPlans[0].contact, "aline@example.org");
  assert.equal(data.visitPlans[0].first_visit, 1);

  const updated = await jsonRequest(`/api/admin/visit-plans/${id}`, "PATCH", {
    status: "contacted",
  }, adminHeaders);
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).status, "contacted");
  assert.equal(db.prepare("SELECT status FROM visit_plans WHERE id = ?").get(id).status, "contacted");
});

test("existing registration, announcement, and testimony fields are migrated", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "egc-api-migration-test-"));
  const databasePath = path.join(directory, "legacy.sqlite");
  const legacyDb = new DatabaseSync(databasePath);
  legacyDb.exec(`
    CREATE TABLE announcements (
      id INTEGER PRIMARY KEY,
      title TEXT NOT NULL,
      type TEXT NOT NULL,
      date TEXT NOT NULL DEFAULT '',
      lieu TEXT NOT NULL DEFAULT '',
      freq TEXT NOT NULL DEFAULT '',
      contenu TEXT NOT NULL,
      image TEXT NOT NULL DEFAULT '',
      published INTEGER NOT NULL DEFAULT 1 CHECK (published IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    INSERT INTO announcements (title, type, contenu, image)
    VALUES ('Culte', 'Culte', 'Annonce existante', '/uploads/legacy.jpg');

    CREATE TABLE testimonies (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      consent INTEGER NOT NULL DEFAULT 0 CHECK (consent IN (0, 1)),
      published INTEGER NOT NULL DEFAULT 0 CHECK (published IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    INSERT INTO testimonies (name, title, message, consent)
    VALUES ('Jean', 'Témoignage existant', 'Un récit déjà enregistré.', 1);

    CREATE TABLE registrations (
      id INTEGER PRIMARY KEY,
      registration_kind TEXT NOT NULL,
      activity_key TEXT NOT NULL,
      activity_name TEXT NOT NULL,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      normalized_phone TEXT NOT NULL,
      email TEXT,
      answers_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      church_status TEXT NOT NULL DEFAULT '',
      church_role TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (activity_key, normalized_phone)
    );
    INSERT INTO registrations (
      registration_kind, activity_key, activity_name, first_name, last_name,
      phone, normalized_phone, answers_json, church_status, church_role
    ) VALUES (
      'membership', 'membership:eglise', 'Inscription à l’église', 'Aline',
      'Mabiala', '061234567', '061234567',
      '{"adresse":"12 rue de la Paix","ville":"Brazzaville","arrondissement":"Bacongo"}',
      'En service', 'Communication'
    );
  `);
  legacyDb.close();

  const { db } = createApp({
    databasePath,
    jwtSecret: JWT_SECRET,
    adminEmail: ADMIN_EMAIL,
    adminPassword: ADMIN_PASSWORD,
  });
  try {
    const registrationColumns = new Set(
      db.prepare("PRAGMA table_info(registrations)").all().map((column) => column.name),
    );
    assert.ok(registrationColumns.has("cancelled_at"));
    assert.ok(registrationColumns.has("church_role_status"));
    const registration = db.prepare(
      `SELECT address, city, district, cancelled_at, church_role_status
       FROM registrations WHERE id = 1`,
    ).get();
    assert.deepEqual({ ...registration }, {
      address: "12 rue de la Paix",
      city: "Brazzaville",
      district: "Bacongo",
      cancelled_at: "",
      church_role_status: "approved",
    });
    const announcement = db.prepare(
      "SELECT orateur, orateur_image, show_in_carousel FROM announcements WHERE id = 1",
    ).get();
    assert.equal(announcement.orateur, "");
    assert.equal(announcement.orateur_image, "");
    assert.equal(announcement.show_in_carousel, 1);
    assert.equal(
      db.prepare("SELECT expires_at FROM announcements WHERE id = 1").get().expires_at,
      "",
    );
    const testimony = db.prepare(
      `SELECT name, title, anonymous, audio_filename, mailbox_token_hash,
              admin_reply, admin_reply_at
       FROM testimonies WHERE id = 1`,
    ).get();
    assert.deepEqual({ ...testimony }, {
      name: "Jean",
      title: "Témoignage existant",
      anonymous: 0,
      audio_filename: "",
      mailbox_token_hash: "",
      admin_reply: "",
      admin_reply_at: "",
    });
  } finally {
    db.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test("public video endpoint returns all web videos and keeps the four-Sunday mobile feed", async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "egc-youtube-test-"));
  const entries = [
    ["abcdefghijk", "EGC - CULTE DU DIMANCHE 18/10/2026", "2026-10-18T22:37:18Z"],
    ["bcdefghijkl", "EGC - CULTE DU DIMANCHE 18/10/2026", "2026-10-18T11:27:30Z"],
    ["cdefghijklm", "EGC - SEMINAIRE SPECIAL - JOUR 3", "2026-10-17T19:15:57Z"],
    ["defghijklmn", "EGC - CULTE DU DIMANCHE 11/10/2026", "2026-10-11T22:52:54Z"],
    ["efghijklmno", "EGC - CULTE DU DIMANCHE 04/10/2026", "2026-10-04T22:43:49Z"],
    ["fghijklmnop", "EGC - CULTE DU DIMANCHE 27/09/2026", "2026-09-27T23:25:41Z"],
  ];
  const xml = `<feed>${entries.map(([id, title, published]) => `
    <entry><yt:videoId>${id}</yt:videoId><title>${title}</title>
    <published>${published}</published></entry>`).join("")}</feed>`;
  let fetchCount = 0;
  const { app, db } = createApp({
    databasePath: path.join(directory, "test.sqlite"),
    jwtSecret: JWT_SECRET,
    adminEmail: ADMIN_EMAIL,
    adminPassword: ADMIN_PASSWORD,
    fetchYouTubeFeed: async (url) => {
      fetchCount += 1;
      assert.match(url, /channel_id=UCQi00Q-CJ5mGtbeMnrlqc4Q/);
      return new Response(xml, { status: 200 });
    },
  });
  const server = createServer(app);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    db.close();
    await rm(directory, { recursive: true, force: true });
  });

  const response = await fetch(`${baseUrl}/api/videos`);
  assert.equal(response.status, 200);
  const sundayVideos = await response.json();
  assert.equal(sundayVideos.length, 4);
  assert.deepEqual(sundayVideos.map((video) => video.id), [
    "abcdefghijk",
    "defghijklmn",
    "efghijklmno",
    "fghijklmnop",
  ]);
  assert.equal(response.headers.get("cache-control"), "public, max-age=300");

  const allResponse = await fetch(`${baseUrl}/api/videos?scope=all`, {
    headers: { Origin: "http://127.0.0.1:3009" },
  });
  assert.equal(allResponse.status, 200);
  if (process.env.NODE_ENV !== "production") {
    assert.equal(allResponse.headers.get("access-control-allow-origin"), "http://127.0.0.1:3009");
  }
  assert.equal(allResponse.headers.get("access-control-expose-headers"), "X-Video-Archive");
  assert.equal(allResponse.headers.get("x-video-archive"), "recent-only");
  const videos = await allResponse.json();
  assert.equal(videos.length, 6);
  assert.deepEqual(videos.map((video) => video.id), [
    "abcdefghijk",
    "bcdefghijkl",
    "cdefghijklm",
    "defghijklmn",
    "efghijklmno",
    "fghijklmnop",
  ]);
  assert.equal(videos[0].date, "2026-10-18");
  assert.equal(videos[2].sundayOfMonth, null);

  const cachedResponse = await fetch(`${baseUrl}/api/videos`);
  assert.equal(cachedResponse.status, 200);
  assert.equal(fetchCount, 1);
  assert.equal((await cachedResponse.json()).length, 4);
});

test("website video endpoint paginates through the complete YouTube uploads playlist", async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "egc-youtube-api-test-"));
  const pages = [
    {
      items: [{
        snippet: {
          resourceId: { videoId: "abcdefghijk" },
          title: "EGC - CULTE DU DIMANCHE 18/10/2026",
          publishedAt: "2026-10-18T22:37:18Z",
        },
      }],
      nextPageToken: "page-two",
    },
    {
      items: [{
        snippet: {
          resourceId: { videoId: "cdefghijklm" },
          title: "EGC - SEMINAIRE SPECIAL",
          publishedAt: "2026-10-17T19:15:57Z",
        },
      }],
    },
  ];
  const requestedUrls = [];
  const { app, db } = createApp({
    databasePath: path.join(directory, "test.sqlite"),
    jwtSecret: JWT_SECRET,
    adminEmail: ADMIN_EMAIL,
    adminPassword: ADMIN_PASSWORD,
    youtubeApiKey: "test-youtube-api-key",
    fetchYouTubeFeed: async (url) => {
      requestedUrls.push(new URL(url));
      return Response.json(pages[requestedUrls.length - 1]);
    },
  });
  const server = createServer(app);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    db.close();
    await rm(directory, { recursive: true, force: true });
  });

  const response = await fetch(`${baseUrl}/api/videos?scope=all`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-video-archive"), "complete");
  const videos = await response.json();
  assert.deepEqual(videos.map((video) => video.id), ["abcdefghijk", "cdefghijklm"]);
  assert.equal(videos[0].sundayOfMonth, 3);
  assert.equal(videos[1].sundayOfMonth, null);
  assert.equal(requestedUrls.length, 2);
  for (const url of requestedUrls) {
    assert.equal(url.origin, "https://www.googleapis.com");
    assert.equal(url.pathname, "/youtube/v3/playlistItems");
    assert.equal(url.searchParams.get("playlistId"), "UUQi00Q-CJ5mGtbeMnrlqc4Q");
    assert.equal(url.searchParams.get("key"), "test-youtube-api-key");
    assert.equal(url.searchParams.get("maxResults"), "50");
  }
  assert.equal(requestedUrls[1].searchParams.get("pageToken"), "page-two");
});

test("admin registration lists paginate beyond 2,000 records", async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "egc-api-pagination-test-"));
  const { app, db } = createApp({
    databasePath: path.join(directory, "test.sqlite"),
    jwtSecret: JWT_SECRET,
    adminEmail: ADMIN_EMAIL,
    adminPassword: ADMIN_PASSWORD,
  });
  const server = createServer(app);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    db.close();
    await rm(directory, { recursive: true, force: true });
  });

  const login = await fetch(`${baseUrl}/api/admin/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  });
  const { token } = await login.json();
  const headers = { Authorization: `Bearer ${token}` };
  const insertRegistration = db.prepare(`
    INSERT INTO registrations (
      registration_kind, activity_key, activity_name, first_name, last_name,
      phone, normalized_phone, answers_json, status
    ) VALUES ('membership', ?, 'Inscription à l’église', ?, 'Test', ?, ?, '{}', ?)
  `);
  db.exec("BEGIN");
  for (let id = 1; id <= 2_105; id += 1) {
    insertRegistration.run(
      `membership:${id}`,
      `Membre${id}`,
      `060000${String(id).padStart(3, "0")}`,
      `060000${String(id).padStart(3, "0")}`,
      id % 2 === 0 ? "pending" : "confirmed",
    );
  }
  db.exec("COMMIT");

  const firstPageResponse = await fetch(
    `${baseUrl}/api/admin/registrations?limit=25&page=1`,
    { headers },
  );
  assert.equal(firstPageResponse.status, 200);
  const firstPage = await firstPageResponse.json();
  assert.equal(firstPage.registrations.length, 25);
  assert.equal(firstPage.pagination.total, 2_105);
  assert.equal(firstPage.pagination.totalPages, 85);
  assert.equal(firstPage.registrations[0].id, 2_105);
  assert.equal(firstPage.summary.registrations.pending, 1_052);

  const lastPageResponse = await fetch(
    `${baseUrl}/api/admin/registrations?limit=25&page=85`,
    { headers },
  );
  const lastPage = await lastPageResponse.json();
  assert.equal(lastPage.registrations.length, 5);
  assert.equal(lastPage.pagination.page, 85);

  const filteredResponse = await fetch(
    `${baseUrl}/api/admin/registrations?status=pending&limit=10`,
    { headers },
  );
  const filtered = await filteredResponse.json();
  assert.equal(filtered.pagination.total, 1_052);
  assert.ok(filtered.registrations.every((registration) => registration.status === "pending"));

  const invalidLimitResponse = await fetch(
    `${baseUrl}/api/admin/registrations?limit=101`,
    { headers },
  );
  assert.equal(invalidLimitResponse.status, 400);
});

test("API accepts registrations from 2,000 simulated users", async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "egc-api-load-test-"));
  const { app, db } = createApp({
    databasePath: path.join(directory, "test.sqlite"),
    jwtSecret: JWT_SECRET,
    adminEmail: ADMIN_EMAIL,
    adminPassword: ADMIN_PASSWORD,
  });
  app.set("trust proxy", 1);
  const server = createServer(app);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
    db.close();
    await rm(directory, { recursive: true, force: true });
  });

  const results = [];
  for (let batchStart = 1; batchStart <= 2_000; batchStart += 100) {
    const batchSize = Math.min(100, 2_001 - batchStart);
    const batch = await Promise.all(Array.from({ length: batchSize }, async (_, offset) => {
      const userId = batchStart + offset;
      const body = {
        nom: "LoadTest",
        prenom: `User${userId}`,
        telephone1: `06${String(userId).padStart(7, "0")}`,
        adresse: "12 rue de la Paix",
        ville: "Brazzaville",
        arrondissement: "Bacongo",
      };
      const response = await fetch(`${baseUrl}/api/inscription`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": randomUUID(),
          "X-Forwarded-For": `10.${Math.floor(userId / 65_536)}.${Math.floor(userId / 256) % 256}.${userId % 256}`,
        },
        body: JSON.stringify(body),
      });
      return response.status;
    }));
    results.push(...batch);
  }

  assert.equal(results.length, 2_000);
  assert.ok(results.every((status) => status === 201));
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM registrations").get().count, 2_000);
});
