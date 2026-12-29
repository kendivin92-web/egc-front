import bcrypt from "bcryptjs";
import cors from "cors";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import express from "express";
import { mkdirSync } from "node:fs";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import jwt from "jsonwebtoken";
import { AccessToken, RoomServiceClient, TrackSource } from "livekit-server-sdk";
import multer from "multer";
import { z } from "zod";
import { openDatabase } from "./db.js";
import {
  parseChannelFeedVideos,
  parseChannelVideos,
  parseLiveVideo,
  parseYouTubePlaylistVideos,
  parseSundayVideos,
} from "./youtube.js";

const DEFAULT_YOUTUBE_CHANNEL_ID = "UCQi00Q-CJ5mGtbeMnrlqc4Q";
const FALLBACK_VIDEO_IDS = ["-L5muQwfe28", "5e6qmOq2spA", "_SN_Nf5rjBg", "MHBnX57oivs"];
const MAX_CAROUSEL_ANNOUNCEMENTS = 7;
const MAX_TESTIMONY_AUDIO_BYTES = 12 * 1024 * 1024;
const MAX_PROFILE_PHOTO_BYTES = 5 * 1024 * 1024;
const MEMBER_APP_ACTIVITY_KEY = "membership:egc-mobile";
const MEMBER_CHURCH_ROLES = [
  "Accueil",
  "Intégration",
  "Chantre",
  "Sonorisation",
  "Sécurité",
  "Logistique",
  "NTIC",
  "Administration",
  "Communication",
  "Traduction",
  "Chef de département",
];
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
const LIVE_RESOLUTIONS = {
  "1080p": { width: 1920, height: 1080 },
  "720p": { width: 1280, height: 720 },
  "480p": { width: 854, height: 480 },
  "360p": { width: 640, height: 360 },
  "320p": { width: 568, height: 320 },
};
const TESTIMONY_AUDIO_TYPES = new Map([
  ["audio/webm", { extension: "webm", contentType: "audio/webm" }],
  ["audio/ogg", { extension: "ogg", contentType: "audio/ogg" }],
  ["audio/mp4", { extension: "m4a", contentType: "audio/mp4" }],
  ["audio/wav", { extension: "wav", contentType: "audio/wav" }],
  ["audio/mpeg", { extension: "mp3", contentType: "audio/mpeg" }],
]);
const PROFILE_PHOTO_TYPES = new Map([
  ["image/jpeg", { extension: "jpg", contentType: "image/jpeg" }],
  ["image/png", { extension: "png", contentType: "image/png" }],
  ["image/webp", { extension: "webp", contentType: "image/webp" }],
]);

const registrationAnswerSchema = z.record(
  z.string().min(1).max(60),
  z.union([z.string().max(500), z.number(), z.boolean(), z.null()]),
);

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(200),
}).strict();
const adminPasswordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(14).max(128),
}).strict();
const uniqueAdminPermissionsSchema = (minimum) => z.array(z.enum(ADMIN_PERMISSION_KEYS))
  .min(minimum)
  .max(2)
  .refine((permissions) => new Set(permissions).size === permissions.length);
const adminPermissionsSchema = uniqueAdminPermissionsSchema(1);
const adminCreationSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(14).max(128),
  permissions: adminPermissionsSchema.default([]),
}).strict();
const adminPermissionsUpdateSchema = z.object({
  permissions: uniqueAdminPermissionsSchema(0),
}).strict();
const liveStartSchema = z.object({
  title: z.string().trim().min(1).max(120),
  resolution: z.enum(Object.keys(LIVE_RESOLUTIONS)),
}).strict();
const youtubeVisibilitySchema = z.object({
  visible: z.boolean(),
}).strict();

const memberRegisterSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  phone: z.string().trim().regex(/^\+?[\d\s().-]+$/, "Numéro de téléphone invalide").min(8).max(40),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  password: z.string().min(8).max(128).refine(
    (value) => /[^\W\d_]/u.test(value) && /\d/.test(value),
    "Le mot de passe doit contenir au moins 8 caractères, une lettre et un chiffre.",
  ),
}).strict();

const memberLoginSchema = z.object({
  identifier: z.string().trim().min(3).max(254),
  password: z.string().min(1).max(128),
}).strict();
const memberProfileUpdateSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  phone: z.string().trim().regex(/^\+?[\d\s().-]+$/, "Numéro de téléphone invalide").min(8).max(40),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  address: z.string().trim().max(200),
  city: z.string().trim().max(120),
  district: z.string().trim().max(120),
}).strict();
const memberClaimStartSchema = z.object({
  username: z.string().trim().regex(/^EGC-[A-F0-9]{24}$/i),
}).strict();
const memberClaimSchema = z.object({
  username: z.string().trim().regex(/^EGC-[A-F0-9]{24}$/i),
  password: z.string().min(8).max(128).refine(
    (value) => /[^\W\d_]/u.test(value) && /\d/.test(value),
    "Le mot de passe doit contenir au moins 8 caractères, une lettre et un chiffre.",
  ),
}).strict();
const memberChurchRoleSchema = z.object({
  churchRole: z.string().trim().max(120).refine(
    (value) => value === "" || MEMBER_CHURCH_ROLES.includes(value),
    "Département invalide.",
  ),
}).strict();
const memberAppDataEntrySchema = z.object({
  key: z.string().regex(
    /^egc_(?:bible_(?:completed_chapters|favorites|translation|history)|daily_bible_read_date|donation_history|reading_plan_completed(?:_morning|_evening)?|reading_plan_verse_progress_\d+_(?:morning|evening)_(?:last|total|reference)|invitation_(?:daily|monthly)_share|parole_saved_episodes_v1)$/,
  ),
  value: z.union([
    z.string().max(30_000),
    z.number().finite(),
    z.boolean(),
    z.array(z.string().max(300)).max(5_000),
    z.null(),
  ]),
  updatedAt: z.number().int().positive(),
}).strict();
const memberAppDataSchema = z.object({
  entries: z.array(memberAppDataEntrySchema).max(5_000),
}).strict();
const memberMessageSchema = z.object({
  title: z.string().trim().min(2).max(120),
  body: z.string().trim().min(1).max(12_000),
  filter: z.object({
    type: z.enum(["all", "servants", "function", "status"]),
    value: z.string().trim().max(120).optional(),
  }).strict(),
}).strict().refine((message) => {
  if (message.filter.type === "function") {
    return MEMBER_CHURCH_ROLES.includes(message.filter.value ?? "");
  }
  if (message.filter.type === "status") {
    return ["pending", "confirmed", "rejected"].includes(message.filter.value ?? "");
  }
  return message.filter.value === undefined || message.filter.value === "";
}, "Le filtre des destinataires est invalide.");
const adminMemberCreateSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  phone: z.string().trim().regex(/^\+?[\d\s().-]+$/).min(8).max(40),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  address: z.string().trim().max(200).default(""),
  city: z.string().trim().max(100).default(""),
  district: z.string().trim().max(100).default(""),
}).strict();

const donationSchema = z.object({
  noms_prenoms: z.string().trim().min(3).max(120),
  phone: z.string().trim().regex(/^\d{9}$/),
  amount: z.coerce.number().int().min(100).max(10_000_000),
  operator: z.enum(["MTN Mobile Money", "Airtel Money", "Visa / Mastercard", "PayPal"]),
}).strict();

const visitPlanSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  contact: z.string().trim().min(5).max(254),
  visitDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }),
  adults: z.number().int().min(1).max(12),
  children: z.number().int().min(0).max(12),
  firstVisit: z.boolean().default(true),
  needs: z.string().trim().max(300).default(""),
  consent: z.literal(true),
}).strict().refine(
  ({ contact }) => contact.includes("@")
    ? z.string().email().safeParse(contact).success
    : /^\+?[\d\s()-]{8,24}$/.test(contact),
  { message: "Indiquez un e-mail ou un numéro de téléphone valide.", path: ["contact"] },
);

const churchProfileSchema = z.object({
  status: z.enum(["pending", "confirmed", "rejected"]).optional(),
  churchStatus: z.string().trim().max(80).optional(),
  churchRole: z.string().trim().max(120).optional(),
  churchRoleStatus: z.enum(["approved", "rejected"]).optional(),
  trainingStatus: z.enum(["in_progress", "passed", "failed"]).optional(),
}).strict();

const announcementSchema = z.object({
  title: z.string().trim().min(2).max(120),
  type: z.enum(["Culte", "Formation", "Séminaire", "Prière", "Spéciaux", "Retraite"]),
  date: z.string().trim().max(80).default(""),
  lieu: z.string().trim().max(120).default(""),
  orateur: z.string().trim().max(120).default(""),
  orateurImage: z.string().regex(/^\/uploads\/[0-9a-f-]+\.(png|jpg|webp)$/i).or(z.literal("")).default(""),
  freq: z.string().trim().max(80).default(""),
  countdownEnabled: z.boolean().default(false),
  directDay: z.enum(["1", "2", "3", "4", "5", "6", "7"]).or(z.literal("")).default(""),
  directTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).or(z.literal("")).default(""),
  contenu: z.string().trim().min(1).max(3000),
  image: z.string().regex(/^\/uploads\/[0-9a-f-]+\.(png|jpg|webp)$/i).or(z.literal("")).default(""),
  expiresAt: z.iso.datetime().or(z.literal("")).default("")
    .transform((value) => value ? new Date(value).toISOString() : ""),
  showInCarousel: z.boolean().default(false),
  published: z.boolean().default(true),
}).strict().refine(
  (announcement) => !announcement.showInCarousel || Boolean(announcement.image),
  { message: "Une image est nécessaire pour afficher l’annonce dans le carrousel.", path: ["image"] },
).refine(
  (announcement) => !announcement.countdownEnabled || (
    announcement.type === "Culte" &&
    Boolean(announcement.directDay) &&
    Boolean(announcement.directTime)
  ),
  {
    message: "Un jour et une heure valides sont nécessaires pour le compte à rebours du direct.",
    path: ["directDay"],
  },
).refine(
  (announcement) => !announcement.expiresAt || Date.parse(announcement.expiresAt) > Date.now(),
  {
    message: "La date d’expiration doit être dans le futur.",
    path: ["expiresAt"],
  },
);

const testimonySchema = z.object({
  name: z.string().trim().max(120).default(""),
  title: z.string().trim().min(3).max(160),
  message: z.string().trim().max(5000).default(""),
  consent: z.boolean(),
  anonymous: z.boolean().default(false),
  mailboxToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/).optional(),
}).strict();

const testimonyPublicationSchema = z.object({ published: z.boolean() }).strict();
const testimonyReplySchema = z.object({
  reply: z.string().trim().min(1).max(2000),
}).strict();
const mailboxRequestSchema = z.object({
  testimonyTokens: z.array(z.string().regex(/^[A-Za-z0-9_-]{43}$/)).max(100).default([]),
  formationTokens: z.array(z.string().regex(/^[A-Za-z0-9_-]{43}$/)).max(100).default([]),
}).strict();
const prayerRequestStatusSchema = z.object({
  status: z.enum(["pending", "in_progress", "completed"]),
}).strict();

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function hashRequest(value) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function hashTrackingToken(value) {
  return createHash("sha256").update(value).digest("hex");
}

function isFormationStatusToken(value) {
  return typeof value === "string" &&
    /^[A-Za-z0-9_-]{43}$/.test(value) &&
    Buffer.from(value, "base64url").length === 32;
}

function parseAdminPermissions(value) {
  try {
    const permissions = JSON.parse(value);
    if (!Array.isArray(permissions) || permissions.length > 2) {
      console.error("Stored administrator permissions are outside the allowed limit.");
      return [];
    }
    return ADMIN_PERMISSION_KEYS.filter((permission) => permissions.includes(permission));
  } catch (error) {
    console.error("Unable to read stored administrator permissions:", error.message);
    return [];
  }
}

function hasValidAudioSignature(buffer, contentType) {
  if (contentType === "audio/webm") {
    return buffer.length >= 4
      && buffer[0] === 0x1a && buffer[1] === 0x45
      && buffer[2] === 0xdf && buffer[3] === 0xa3;
  }
  if (contentType === "audio/ogg") return buffer.subarray(0, 4).toString() === "OggS";
  if (contentType === "audio/mp4") return buffer.subarray(4, 8).toString() === "ftyp";
  if (contentType === "audio/wav") {
    return buffer.subarray(0, 4).toString() === "RIFF"
      && buffer.subarray(8, 12).toString() === "WAVE";
  }
  if (contentType === "audio/mpeg") {
    return buffer.subarray(0, 3).toString() === "ID3"
      || (buffer.length >= 2 && buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0);
  }
  return false;
}

function hasValidProfilePhotoSignature(buffer, contentType) {
  if (contentType === "image/png") {
    return buffer.length >= 8
      && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (contentType === "image/jpeg") {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (contentType === "image/webp") {
    return buffer.length >= 12
      && buffer.subarray(0, 4).toString() === "RIFF"
      && buffer.subarray(8, 12).toString() === "WEBP";
  }
  return false;
}

function hasCarouselCapacity(db, announcement, excludedId) {
  if (!announcement.published || !announcement.showInCarousel) return true;
  if (excludedId !== undefined) {
    const existing = db.prepare(`
      SELECT published, show_in_carousel FROM announcements WHERE id = ?
    `).get(excludedId);
    if (existing?.published && existing.show_in_carousel) return true;
  }
  const count = excludedId === undefined
    ? db.prepare(`
      SELECT COUNT(*) AS count FROM announcements
      WHERE published = 1 AND show_in_carousel = 1
    `).get().count
    : db.prepare(`
      SELECT COUNT(*) AS count FROM announcements
      WHERE published = 1 AND show_in_carousel = 1 AND id != ?
    `).get(excludedId).count;
  return count < MAX_CAROUSEL_ANNOUNCEMENTS;
}

function inTransaction(db, operation) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = operation();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function getIdempotencyKey(request) {
  const key = request.get("Idempotency-Key");
  return key && UUID_PATTERN.test(key) ? key : null;
}

function normalizePhone(value) {
  const digits = value.replace(/\D/g, "");
  return digits.startsWith("242") && digits.length === 12 ? digits.slice(3) : digits;
}

function generateMemberUsername(db) {
  let username;
  do {
    username = `EGC-${randomBytes(12).toString("hex").toUpperCase()}`;
  } while (db.prepare(`
    SELECT 1 FROM registrations WHERE member_username = ? COLLATE NOCASE
  `).get(username));
  return username;
}

function normalizeActivity(value) {
  return value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 100);
}

function parseRegistration(body, kind) {
  const parsed = registrationAnswerSchema.safeParse(body);
  if (!parsed.success) {
    return { error: "Données d’inscription invalides." };
  }

  const answers = parsed.data;
  const phone = answers.telephone1 ?? answers.telephone ?? answers.phone;
  const firstName = answers.prenom ?? answers.first_name;
  const lastName = answers.nom ?? answers.last_name;
  const activityName = kind === "formation" ? answers.formation : "Inscription à l’église";

  if (
    typeof phone !== "string" ||
    typeof firstName !== "string" ||
    typeof lastName !== "string" ||
    typeof activityName !== "string"
  ) {
    return { error: "Nom, prénom et téléphone sont obligatoires." };
  }

  const normalizedPhone = normalizePhone(phone);
  const normalizedActivity = normalizeActivity(activityName);
  const email = answers.email;
  const address = answers.adresse ?? answers.address;
  const city = answers.ville ?? answers.city;
  const district = answers.arrondissement ?? answers.district;

  if (
    !/^\+?[\d\s().-]+$/.test(phone.trim()) ||
    normalizedPhone.length < 8 ||
    normalizedPhone.length > 12 ||
    firstName.trim().length < 1 ||
    lastName.trim().length < 1 ||
    typeof address !== "string" ||
    address.trim().length < 3 ||
    address.trim().length > 200 ||
    typeof city !== "string" ||
    city.trim().length < 2 ||
    city.trim().length > 100 ||
    typeof district !== "string" ||
    district.trim().length < 2 ||
    district.trim().length > 100 ||
    !normalizedActivity ||
    (email !== undefined &&
      (typeof email !== "string" ||
        (email.length > 0 && !z.email().safeParse(email).success)))
  ) {
    return { error: "Les coordonnées ou le nom de l’activité sont invalides." };
  }

  return {
    value: {
      registrationKind: kind,
      activityKey: `${kind}:${normalizedActivity}`,
      activityName: activityName.trim().slice(0, 120),
      firstName: firstName.trim().slice(0, 80),
      lastName: lastName.trim().slice(0, 80),
      phone: phone.trim().slice(0, 40),
      normalizedPhone,
      email: typeof email === "string" && email.length ? email.trim().slice(0, 254) : null,
      address: address.trim(),
      city: city.trim(),
      district: district.trim(),
      churchStatus: typeof answers.statut === "string" ? answers.statut.trim().slice(0, 80) : "",
      churchRole: typeof answers.services === "string" ? answers.services.trim().slice(0, 120) : "",
      answers,
    },
  };
}

function findIdempotentRequest(db, key, requestType, requestHash) {
  const previous = db.prepare(`
    SELECT request_type, request_hash, resource_id
    FROM idempotency_requests
    WHERE idempotency_key = ?
  `).get(key);

  if (!previous) return null;
  if (previous.request_type !== requestType || previous.request_hash !== requestHash) {
    return { conflict: true };
  }
  return { resourceId: previous.resource_id };
}

function createRegistration(
  db,
  value,
  idempotencyKey,
  statusTokenHash = "",
  submittedProfilePhotoFilename = "",
  memberId = null,
) {
  const requestHash = hashRequest(memberId == null ? value : { value, memberId });

  return inTransaction(db, () => {
    const previous = findIdempotentRequest(db, idempotencyKey, "registration", requestHash);
    if (previous?.conflict) return { conflict: "idempotency" };
    if (previous) {
      return {
        registration: db.prepare("SELECT * FROM registrations WHERE id = ?").get(previous.resourceId),
        replay: true,
      };
    }

    const existing = db.prepare(`
      SELECT * FROM registrations
      WHERE activity_key = ? AND normalized_phone = ?
    `).get(value.activityKey, value.normalizedPhone);

    if (existing?.status === "confirmed") return { conflict: "already_confirmed" };
    const memberProfilePhoto = submittedProfilePhotoFilename || (
      db.prepare(`
        SELECT profile_photo_filename
        FROM registrations
        WHERE activity_key = ? AND normalized_phone = ?
      `).get(MEMBER_APP_ACTIVITY_KEY, value.normalizedPhone)?.profile_photo_filename ?? ""
    );

    let registration;
    let created = false;
    const answersJson = JSON.stringify(value.answers);

    if (existing) {
      db.prepare(`
        UPDATE registrations
        SET registration_kind = ?, activity_name = ?, first_name = ?, last_name = ?,
            phone = ?, email = ?, address = ?, city = ?, district = ?,
            answers_json = ?, church_status = ?, church_role = ?, status = 'pending',
            training_status = ?, member_id = COALESCE(?, member_id),
            profile_photo_filename = CASE
              WHEN ? <> '' THEN ? ELSE profile_photo_filename
            END,
            cancelled_at = '',
            formation_status_token_hash = CASE
              WHEN ? <> '' THEN ? ELSE formation_status_token_hash
            END,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        value.registrationKind,
        value.activityName,
        value.firstName,
        value.lastName,
        value.phone,
        value.email,
        value.address,
        value.city,
        value.district,
        answersJson,
        value.churchStatus,
        value.churchRole,
        value.registrationKind === "formation" ? "in_progress" : "",
        memberId,
        memberProfilePhoto,
        memberProfilePhoto,
        statusTokenHash,
        statusTokenHash,
        existing.id,
      );
      registration = db.prepare("SELECT * FROM registrations WHERE id = ?").get(existing.id);
    } else {
      const result = db.prepare(`
        INSERT INTO registrations (
          registration_kind, activity_key, activity_name, first_name, last_name,
          phone, normalized_phone, email, address, city, district, answers_json
          , church_status, church_role, training_status, formation_status_token_hash,
          profile_photo_filename, member_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        value.registrationKind,
        value.activityKey,
        value.activityName,
        value.firstName,
        value.lastName,
        value.phone,
        value.normalizedPhone,
        value.email,
        value.address,
        value.city,
        value.district,
        answersJson,
        value.churchStatus,
        value.churchRole,
        value.registrationKind === "formation" ? "in_progress" : "",
        statusTokenHash,
        memberProfilePhoto,
        memberId,
      );
      registration = db.prepare("SELECT * FROM registrations WHERE id = ?").get(result.lastInsertRowid);
      created = true;
    }

    db.prepare(`
      INSERT INTO idempotency_requests (idempotency_key, request_type, request_hash, resource_id)
      VALUES (?, 'registration', ?, ?)
    `).run(idempotencyKey, requestHash, registration.id);

    return { registration, created, replay: false };
  });
}

function publicRegistration(row) {
  return {
    id: row.id,
    kind: row.registration_kind,
    activity: row.activity_name,
    status: row.status,
  };
}

const baptismAnswerSql = `CASE WHEN json_valid(answers_json)
  THEN lower(trim(COALESCE(CAST(json_extract(answers_json, '$.bapteme') AS TEXT), '')))
  ELSE ''
END`;

function getAdminSummary(db) {
  const registrations = Object.fromEntries(
    db.prepare(`
      SELECT status, COUNT(*) AS total FROM registrations
      WHERE registration_kind = 'membership'
      GROUP BY status
    `)
      .all()
      .map((row) => [row.status, row.total]),
  );
  const donations = {
    total: 0,
    pending_provider: 0,
    pending: 0,
    succeeded: 0,
    failed: 0,
  };
  for (const row of db.prepare(`
    SELECT status, COUNT(*) AS total FROM donation_intents GROUP BY status
  `).all()) {
    donations[row.status] = row.total;
    donations.total += row.total;
  }
  const training = Object.fromEntries(
    db.prepare(`
      SELECT training_status, COUNT(*) AS total FROM registrations
      WHERE registration_kind = 'formation' AND status = 'confirmed'
      GROUP BY training_status
    `).all().map((row) => [row.training_status, row.total]),
  );
  const memberships = Object.fromEntries(
    db.prepare(`
      SELECT status, COUNT(*) AS total FROM registrations
      WHERE registration_kind = 'membership'
      GROUP BY status
    `).all().map((row) => [row.status, row.total]),
  );
  const baptismCounts = db.prepare(`
    SELECT
      SUM(CASE WHEN ${baptismAnswerSql} IN ('oui', 'yes', 'true', '1') THEN 1 ELSE 0 END) AS baptized,
      SUM(CASE WHEN ${baptismAnswerSql} IN ('non', 'no', 'false', '0') THEN 1 ELSE 0 END) AS not_baptized,
      COUNT(*) AS total
    FROM registrations
    WHERE registration_kind = 'membership'
  `).get();
  const baptized = baptismCounts.baptized ?? 0;
  const notBaptized = baptismCounts.not_baptized ?? 0;
  const servantRows = db.prepare(`
    SELECT church_role, COUNT(*) AS total FROM registrations
    WHERE registration_kind = 'membership' AND status = 'confirmed'
      AND church_role <> '' AND church_role_status <> 'pending'
      AND church_role_status <> 'rejected'
    GROUP BY church_role
  `).all();
  const confirmedMemberships = db.prepare(`
    SELECT COUNT(*) AS total FROM registrations
    WHERE registration_kind = 'membership' AND status = 'confirmed'
  `).get().total;

  return {
    registrations,
    donations,
    memberships,
    membershipBaptism: {
      baptized,
      notBaptized,
      unspecified: baptismCounts.total - baptized - notBaptized,
    },
    servants: {
      total: servantRows.reduce((total, row) => total + row.total, 0),
      roles: Object.fromEntries(servantRows.map((row) => [row.church_role, row.total])),
      confirmedMembers: confirmedMemberships,
    },
    training: {
      in_progress: training.in_progress ?? 0,
      passed: training.passed ?? 0,
      failed: training.failed ?? 0,
    },
  };
}

function getVisibleAdminSummary(db, permissions) {
  const summary = getAdminSummary(db);
  return {
    ...(permissions.has("registrations") ? { registrations: summary.registrations } : {}),
    ...(permissions.has("members") ? {
      memberships: summary.memberships,
      membershipBaptism: summary.membershipBaptism,
    } : {}),
    ...(permissions.has("servants") ? { servants: summary.servants } : {}),
    ...(permissions.has("training") ? { training: summary.training } : {}),
    ...(permissions.has("donations") ? { donations: summary.donations } : {}),
  };
}

export function createApp({
  databasePath,
  jwtSecret,
  adminEmail,
  adminPassword,
  publicOrigins,
  trustProxyHops = 0,
  youtubeChannelId = DEFAULT_YOUTUBE_CHANNEL_ID,
  youtubeApiKey = "",
  fetchYouTubeFeed = globalThis.fetch,
  fetchYouTubeData = globalThis.fetch,
  liveKitUrl = "",
  liveKitApiKey = "",
  liveKitApiSecret = "",
}) {
  if (typeof jwtSecret !== "string" || jwtSecret.length < 32) {
    throw new Error("JWT_SECRET must contain at least 32 characters.");
  }
  if (!adminEmail || !adminPassword || adminPassword.length < 14) {
    throw new Error("ADMIN_EMAIL and an ADMIN_PASSWORD of at least 14 characters are required.");
  }
  if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0 || trustProxyHops > 10) {
    throw new Error("TRUST_PROXY_HOPS must be an integer between 0 and 10.");
  }

  const db = openDatabase(databasePath);
  const ownerEmail = adminEmail.trim().toLowerCase();
  const uploadDirectory = join(dirname(resolve(databasePath)), "uploads");
  mkdirSync(uploadDirectory, { recursive: true });
  const profilePhotoDirectory = join(dirname(resolve(databasePath)), "member-profile-photos");
  mkdirSync(profilePhotoDirectory, { recursive: true });
  const testimonyAudioDirectory = join(dirname(resolve(databasePath)), "testimony-audio");
  mkdirSync(testimonyAudioDirectory, { recursive: true });
  const liveKitConfigured = Boolean(liveKitUrl && liveKitApiKey && liveKitApiSecret);
  const liveKitHttpUrl = liveKitUrl.replace(/^wss:/i, "https:").replace(/^ws:/i, "http:");
  const liveKitRoomService = liveKitConfigured
    ? new RoomServiceClient(liveKitHttpUrl, liveKitApiKey, liveKitApiSecret)
    : null;
  let youtubeViewerCache = { videoId: "", count: null, expiresAt: 0 };
  const existingAdmin = db.prepare("SELECT id FROM admins LIMIT 1").get();
  if (!existingAdmin) {
    const passwordHash = bcrypt.hashSync(adminPassword, 12);
    db.prepare("INSERT INTO admins (email, password_hash, role) VALUES (?, ?, 'admin')")
      .run(ownerEmail, passwordHash);
  }

  const dummyPasswordHash = bcrypt.hashSync(randomUUID(), 12);
  const dummyMemberPasswordHash = bcrypt.hashSync(randomUUID(), 12);
  const allowedOrigins = new Set([
    ...(publicOrigins ?? [
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "http://localhost:3001",
    ]),
    "capacitor://localhost",
    "https://localhost",
    "http://localhost",
    "http://localhost:3001",
  ].map((origin) => origin.trim()).filter(Boolean));
  const isAllowedLocalDevelopmentOrigin = (origin) =>
    process.env.NODE_ENV !== "production"
    && !process.env.RAILWAY_ENVIRONMENT
    && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", trustProxyHops);
  app.use(helmet());
  app.use(cors({
    origin(origin, callback) {
      callback(null, !origin || allowedOrigins.has(origin) || isAllowedLocalDevelopmentOrigin(origin));
    },
    allowedHeaders: [
      "Authorization",
      "Content-Type",
      "Idempotency-Key",
      "X-Formation-Status-Token",
    ],
    exposedHeaders: ["X-Video-Archive"],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  }));
  app.use(express.json({ limit: "512kb", strict: true }));
  app.use("/api/admin", (_request, response, next) => {
    response.set("Cache-Control", "no-store");
    next();
  });

  const publicWriteLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Trop de demandes. Veuillez réessayer plus tard." },
  });
  const formationStatusLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 60,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Trop de vérifications. Réessayez plus tard." },
  });
  const loginLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 8,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Trop de tentatives de connexion. Réessayez plus tard." },
  });
  const adminLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 120,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Trop de requêtes administrateur. Réessayez plus tard." },
  });
  const testimonyAudioUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_TESTIMONY_AUDIO_BYTES, files: 1, fields: 8, parts: 10 },
  }).single("audio");
  const profilePhotoUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_PROFILE_PHOTO_BYTES, files: 1, fields: 20, parts: 22 },
  }).single("profilePhoto");
  const parseProfilePhoto = (request, response, next) => {
    profilePhotoUpload(request, response, (error) => {
      if (!error) {
        next();
        return;
      }
      if (error instanceof multer.MulterError) {
        response.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({
          message: error.code === "LIMIT_FILE_SIZE"
            ? "La photo ne doit pas dépasser 5 Mo."
            : "Le fichier photo envoyé est invalide.",
        });
        return;
      }
      next(error);
    });
  };
  const storeProfilePhoto = async (file) => {
    const type = PROFILE_PHOTO_TYPES.get(file.mimetype);
    if (!type || !hasValidProfilePhotoSignature(file.buffer, type.contentType)) {
      return null;
    }
    const filename = `${randomUUID()}.${type.extension}`;
    await writeFile(join(profilePhotoDirectory, filename), file.buffer, { flag: "wx" });
    return filename;
  };
  const removeProfilePhoto = async (filename) => {
    try {
      await unlink(join(profilePhotoDirectory, filename));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  };
  const sendProfilePhoto = (filename, response, next) => {
    if (!filename || !/^[0-9a-f-]+\.(jpg|png|webp)$/i.test(filename)) {
      response.status(404).json({ message: "Photo de profil introuvable." });
      return;
    }
    const extension = filename.split(".").pop().toLowerCase();
    const type = PROFILE_PHOTO_TYPES.get(
      `image/${extension === "jpg" ? "jpeg" : extension}`,
    );
    if (!type) {
      response.status(404).json({ message: "Photo de profil introuvable." });
      return;
    }
    response.set("Cache-Control", "private, no-store");
    response.type(type.contentType);
    response.sendFile(join(profilePhotoDirectory, filename), (error) => {
      if (!error) return;
      if (error.code === "ENOENT" && !response.headersSent) {
        response.status(404).json({ message: "Photo de profil introuvable." });
        return;
      }
      if (!response.headersSent) next(error);
    });
  };
  const authenticateMember = (request, response, next) => {
    response.set("Cache-Control", "no-store");
    const authorization = request.get("Authorization") ?? "";
    const [scheme, token] = authorization.split(" ");
    if (scheme !== "Bearer" || !token) {
      response.status(401).json({ message: "Authentification requise." });
      return;
    }

    let claims;
    try {
      claims = jwt.verify(token, jwtSecret, { algorithms: ["HS256"] });
    } catch {
      response.status(401).json({ message: "Session invalide ou expirée." });
      return;
    }
    const memberId = Number(claims.sub);
    if (claims.role !== "member" || !Number.isSafeInteger(memberId) || memberId < 1) {
      response.status(403).json({ message: "Accès membre requis." });
      return;
    }
    const member = db.prepare(`
      SELECT id, first_name, last_name, phone, email, status, profile_photo_filename,
             address, city, district, church_status, church_role,
             CASE WHEN church_role <> '' AND church_role_status = ''
               THEN 'approved' ELSE church_role_status END AS church_role_status
      FROM registrations
      WHERE id = ? AND activity_key = ?
    `).get(memberId, MEMBER_APP_ACTIVITY_KEY);
    if (!member) {
      response.status(404).json({ message: "Compte membre introuvable." });
      return;
    }
    request.member = member;
    next();
  };
  const optionalAuthenticateMember = (request, response, next) => {
    if (!request.get("Authorization")) {
      next();
      return;
    }
    authenticateMember(request, response, next);
  };

  const hasAdminPermission = (admin, permission) =>
    admin.isOwner || admin.permissions.includes(permission);
  const requireAdminPermission = (permission) => (request, response, next) => {
    if (hasAdminPermission(request.admin, permission)) {
      next();
      return;
    }
    response.status(403).json({ message: "Vous n’avez pas accès à cette section." });
  };
  const canManageAnnouncementType = (admin, type) =>
    hasAdminPermission(admin, "announcements") ||
    (type === "Formation" && hasAdminPermission(admin, "training"));
  const requireAnnouncementManagementPermission = (request, response, next) => {
    if (
      hasAdminPermission(request.admin, "announcements") ||
      hasAdminPermission(request.admin, "training")
    ) {
      next();
      return;
    }
    response.status(403).json({ message: "Vous n’avez pas accès à cette section." });
  };
  const authorizeRegistrationRead = (request, response, next) => {
    const permission = request.query.registrationKind === "formation"
      ? "training"
      : request.query.registrationKind === "membership"
        ? request.query.hasRole === "true" ? "servants" : "members"
        : "registrations";
    requireAdminPermission(permission)(request, response, next);
  };
  const authorizeRegistrationPhoto = (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
      response.status(400).json({ message: "Identifiant d’inscription invalide." });
      return;
    }
    const registration = db.prepare(`
      SELECT registration_kind, church_role, church_role_status
      FROM registrations WHERE id = ?
    `).get(id);
    if (!registration) {
      response.status(404).json({ message: "Inscription introuvable." });
      return;
    }
    const permission = registration.registration_kind === "formation" ? "training" : "members";
    if (
      hasAdminPermission(request.admin, permission) ||
      (registration.registration_kind === "membership" &&
        registration.church_role &&
        !["pending", "rejected"].includes(registration.church_role_status) &&
        hasAdminPermission(request.admin, "servants")) ||
      hasAdminPermission(request.admin, "registrations")
    ) {
      next();
      return;
    }
    response.status(403).json({ message: "Vous n’avez pas accès à cette photo." });
  };
  const authorizeRegistrationUpdate = (request, response, next) => {
    const id = Number(request.params.id);
    const parsed = churchProfileSchema.safeParse(request.body);
    if (!Number.isSafeInteger(id) || id < 1 || !parsed.success) {
      next();
      return;
    }
    const current = db.prepare(
      "SELECT registration_kind FROM registrations WHERE id = ?",
    ).get(id);
    if (!current) {
      next();
      return;
    }
    if (
      request.admin.isOwner ||
      hasAdminPermission(request.admin, "registrations")
    ) {
      next();
      return;
    }

    const changes = parsed.data;
    const allowed = (
      changes.trainingStatus === undefined ||
      (current.registration_kind === "formation" && hasAdminPermission(request.admin, "training"))
    ) && (
      changes.churchRole === undefined ||
      (
        current.registration_kind === "membership" &&
        (
          hasAdminPermission(request.admin, "members") ||
          hasAdminPermission(request.admin, "servants")
        )
      )
    ) && (
      changes.churchRoleStatus === undefined ||
      (
        current.registration_kind === "membership" &&
        (
          hasAdminPermission(request.admin, "members") ||
          hasAdminPermission(request.admin, "servants")
        )
      )
    ) && (
      (changes.status === undefined && changes.churchStatus === undefined) ||
      (
        current.registration_kind === "membership"
          ? hasAdminPermission(request.admin, "members")
          : current.registration_kind === "formation"
            ? hasAdminPermission(request.admin, "training")
            : hasAdminPermission(request.admin, "registrations")
      )
    );
    if (allowed) {
      next();
      return;
    }
    response.status(403).json({ message: "Vous n’avez pas accès à ces données." });
  };

  function parseTestimonyAudio(request, response, next) {
    testimonyAudioUpload(request, response, (error) => {
      if (!error) {
        next();
        return;
      }
      if (error instanceof multer.MulterError) {
        const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
        response.status(status).json({
          message: status === 413
            ? "Le fichier audio dépasse la limite de 12 Mo."
            : "Le fichier audio envoyé est invalide.",
        });
        return;
      }
      next(error);
    });
  }

  function authenticateAdmin(request, response, next) {
    const authorization = request.get("Authorization") ?? "";
    const [scheme, token] = authorization.split(" ");
    if (scheme !== "Bearer" || !token) {
      response.status(401).json({ message: "Authentification requise." });
      return;
    }

    let claims;
    try {
      claims = jwt.verify(token, jwtSecret, { algorithms: ["HS256"] });
    } catch {
      response.status(401).json({ message: "Session invalide ou expirée." });
      return;
    }

    if (claims.role !== "admin" || typeof claims.sub !== "string") {
      response.status(403).json({ message: "Accès administrateur requis." });
      return;
    }

    const adminId = Number(claims.sub);
    if (!Number.isSafeInteger(adminId)) {
      response.status(401).json({ message: "Session invalide ou expirée." });
      return;
    }
    const storedAdmin = db.prepare(
      "SELECT id, email, permissions_json, must_change_password FROM admins WHERE id = ?",
    ).get(adminId);
    if (!storedAdmin) {
      response.status(401).json({ message: "Ce compte administrateur n’existe plus." });
      return;
    }

    request.adminId = adminId;
    const isOwner = storedAdmin.email.toLowerCase() === ownerEmail;
    const permissions = isOwner
      ? ADMIN_PERMISSION_KEYS
      : parseAdminPermissions(storedAdmin.permissions_json);
    if (!isOwner && permissions.length === 0) {
      response.status(401).json({ message: "L’accès de ce compte administrateur a été retiré." });
      return;
    }
    const mustChangePassword = storedAdmin.must_change_password === 1;
    const requestPath = request.originalUrl.split("?")[0];
    const isProfileRequest = request.method === "GET"
      && requestPath === "/api/admin/auth/me";
    const isPasswordChangeRequest = request.method === "POST"
      && requestPath === "/api/admin/auth/change-password";
    if (mustChangePassword && !isProfileRequest && !isPasswordChangeRequest) {
      response.status(403).json({
        message: "Modifiez votre mot de passe avant d’accéder au tableau de bord.",
      });
      return;
    }
    request.admin = {
      id: storedAdmin.id,
      email: storedAdmin.email,
      isOwner,
      permissions,
      mustChangePassword,
    };
    next();
  }

  app.get("/api/health", (_request, response) => {
    response.json({ status: "ok" });
  });

  app.get("/", (_request, response) => {
    response.json({ service: "EGC API", status: "ok", health: "/api/health" });
  });

  app.use("/uploads", (_request, response, next) => {
    response.set("Cross-Origin-Resource-Policy", "cross-origin");
    next();
  }, express.static(uploadDirectory, {
    dotfiles: "deny",
    index: false,
  }));

  app.get("/api/annonces", (_request, response) => {
    db.prepare(`
      DELETE FROM announcements
      WHERE expires_at != '' AND julianday(expires_at) <= julianday('now')
    `).run();
    const announcements = db.prepare(`
      SELECT id, title, type, date, lieu, orateur,
             orateur_image AS orateurImage, freq, contenu, image,
             show_in_carousel AS showInCarousel,
             countdown_enabled AS countdownEnabled,
             direct_day AS directDay,
             direct_time AS directTime,
             expires_at AS expiresAt
      FROM announcements WHERE published = 1 ORDER BY id DESC
    `).all().map((announcement) => ({
      ...announcement,
      showInCarousel: Boolean(announcement.showInCarousel),
      countdownEnabled: Boolean(announcement.countdownEnabled),
    }));
    response.set("Cache-Control", "no-store");
    response.json(announcements);
  });

  app.post("/api/prayers", publicWriteLimit, optionalAuthenticateMember, (request, response) => {
    const parsed = z.object({
      name: z.string().trim().max(120).default(""),
      phone: z.string().trim().max(40).default(""),
      request: z.string().trim().min(5).max(3000),
      anonymous: z.boolean().default(false),
    }).strict().safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ message: "La demande de prière est invalide." });
      return;
    }
    const value = parsed.data;
    const result = db.prepare(`
      INSERT INTO prayer_requests (name, phone, request, anonymous, member_id)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      value.anonymous ? "" : value.name,
      value.anonymous ? "" : value.phone,
      value.request,
      value.anonymous ? 1 : 0,
      request.member?.id ?? null,
    );
    response.status(201).json({ id: Number(result.lastInsertRowid), status: "pending" });
  });

  app.post("/api/testimonies", publicWriteLimit, optionalAuthenticateMember, parseTestimonyAudio, async (request, response, next) => {
    const body = request.is("multipart/form-data")
      ? {
        ...request.body,
        consent: request.body.consent === "true",
        anonymous: request.body.anonymous === "true",
      }
      : request.body;
    const parsed = testimonySchema.safeParse(body);
    if (!parsed.success || !parsed.data.consent) {
      response.status(400).json({ message: "Le témoignage est invalide ou n’a pas été autorisé." });
      return;
    }
    if (parsed.data.mailboxToken && !isFormationStatusToken(parsed.data.mailboxToken)) {
      response.status(400).json({ message: "Le jeton de courrier est invalide." });
      return;
    }

    const file = request.file;
    if (!parsed.data.message || parsed.data.message.length < 10) {
      if (!file) {
        response.status(400).json({ message: "Ajoutez un texte ou un enregistrement audio à votre témoignage." });
        return;
      }
    }
    const contentType = file?.mimetype.split(";")[0].toLowerCase();
    const audioType = contentType ? TESTIMONY_AUDIO_TYPES.get(contentType) : null;
    if (file && (!audioType || !hasValidAudioSignature(file.buffer, contentType))) {
      response.status(400).json({ message: "Le format du fichier audio n’est pas pris en charge." });
      return;
    }

    const value = parsed.data;
    const audioFilename = file ? `${randomUUID()}.${audioType.extension}` : "";
    const audioPath = file ? join(testimonyAudioDirectory, audioFilename) : "";
    let result;
    try {
      if (file) await writeFile(audioPath, file.buffer, { flag: "wx" });
      result = db.prepare(`
        INSERT INTO testimonies (
          name, title, message, consent, anonymous, audio_filename, mailbox_token_hash,
          member_id
        ) VALUES (?, ?, ?, 1, ?, ?, ?, ?)
      `).run(
        value.name,
        value.title,
        value.message,
        value.anonymous ? 1 : 0,
        audioFilename,
        value.mailboxToken ? hashTrackingToken(value.mailboxToken) : "",
        request.member?.id ?? null,
      );
    } catch (error) {
      if (audioPath) {
        try {
          await unlink(audioPath);
        } catch (cleanupError) {
          if (cleanupError.code !== "ENOENT") {
            console.error("Unable to remove an unlinked testimony audio file:", cleanupError);
          }
        }
      }
      next(error);
      return;
    }
    response.status(201).json({ id: Number(result.lastInsertRowid), status: "pending" });
  });

  function sendTestimonyAudio(filename, response, next) {
    const match = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(webm|ogg|m4a|wav|mp3)$/i.exec(filename);
    if (!match) {
      response.status(404).json({ message: "Fichier audio introuvable." });
      return;
    }
    const contentType = [...TESTIMONY_AUDIO_TYPES.values()]
      .find((type) => type.extension === match[2].toLowerCase())?.contentType;
    if (!contentType) {
      response.status(404).json({ message: "Fichier audio introuvable." });
      return;
    }
    response.set({
      "Cache-Control": "private, no-store",
      "Cross-Origin-Resource-Policy": "cross-origin",
      "Content-Type": contentType,
    });
    response.sendFile(join(testimonyAudioDirectory, filename), (error) => {
      if (error) next(error);
    });
  }

  app.get("/api/impact-groups", (_request, response) => {
    const groups = db.prepare(`
      SELECT id, name, area, leader, phone, schedule
      FROM impact_groups
      WHERE active = 1
      ORDER BY name ASC
    `).all();
    response.set("Cache-Control", "no-store");
    response.json(groups);
  });

  let channelVideosCache = { expiresAt: 0, allVideos: null, sundayVideos: null };
  const fetchAllYouTubeVideos = async () => {
    if (!/^UC[\w-]{22}$/.test(youtubeChannelId)) {
      throw new Error("YOUTUBE_CHANNEL_ID must be a valid YouTube channel ID.");
    }

    const uploadsPlaylistId = `UU${youtubeChannelId.slice(2)}`;
    const videos = [];
    const pageTokens = new Set();
    let pageToken = null;
    do {
      const url = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
      url.searchParams.set("part", "snippet");
      url.searchParams.set("playlistId", uploadsPlaylistId);
      url.searchParams.set("maxResults", "50");
      url.searchParams.set("key", youtubeApiKey);
      if (pageToken) url.searchParams.set("pageToken", pageToken);

      const playlistResponse = await fetchYouTubeFeed(
        url,
        { signal: AbortSignal.timeout(8000) },
      );
      if (!playlistResponse.ok) {
        throw new Error(`YouTube Data API HTTP ${playlistResponse.status}`);
      }

      const page = await playlistResponse.json();
      if (!Array.isArray(page.items)) {
        throw new Error("YouTube Data API returned an invalid playlist page.");
      }
      videos.push(...parseYouTubePlaylistVideos(page.items));
      pageToken = page.nextPageToken || null;
      if (pageToken && pageTokens.has(pageToken)) {
        throw new Error("YouTube Data API repeated a playlist page token.");
      }
      if (pageToken) pageTokens.add(pageToken);
    } while (pageToken);

    return videos;
  };

  app.get("/api/videos", async (request, response) => {
    const includeAllVideos = request.query.scope === "all";
    const cachedVideos = includeAllVideos
      ? channelVideosCache.allVideos
      : channelVideosCache.sundayVideos;
    if (cachedVideos && channelVideosCache.expiresAt > Date.now()) {
      response.set("Cache-Control", "public, max-age=300");
      response.set(
        "X-Video-Archive",
        includeAllVideos && !youtubeApiKey ? "recent-only" : "complete",
      );
      response.json(cachedVideos);
      return;
    }
    try {
      let allVideos;
      let sundayVideos;
      if (includeAllVideos && youtubeApiKey) {
        allVideos = await fetchAllYouTubeVideos();
        const seenDates = new Set();
        sundayVideos = allVideos.filter((video) => {
          if (!video.sundayOfMonth || !video.date || seenDates.has(video.date)) return false;
          seenDates.add(video.date);
          return true;
        }).slice(0, 4);
      } else {
        const feedUrl =
          `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(youtubeChannelId)}`;
        const feedResponse = await fetchYouTubeFeed(
          feedUrl,
          { signal: AbortSignal.timeout(8000) },
        );
        if (feedResponse.ok) {
          const feed = await feedResponse.text();
          allVideos = parseChannelFeedVideos(feed);
          sundayVideos = parseSundayVideos(feed);
        } else {
          console.warn(`YouTube RSS HTTP ${feedResponse.status}; using channel page fallback.`);
          const channelResponse = await fetchYouTubeFeed(
            "https://www.youtube.com/@egliseglorieuseduchrist/videos",
            { signal: AbortSignal.timeout(8000) },
          );
          if (!channelResponse.ok) {
            throw new Error(`YouTube channel page HTTP ${channelResponse.status}`);
          }
          allVideos = parseChannelVideos(await channelResponse.text());
          sundayVideos = FALLBACK_VIDEO_IDS.map((id, index) => ({
            id,
            title: `Prédication du ${index === 0 ? "1er" : `${index + 1}e`} dimanche du mois`,
            published: null,
            date: null,
            sundayOfMonth: index + 1,
          }));
        }
      }
      channelVideosCache = {
        expiresAt: Date.now() + 5 * 60 * 1000,
        allVideos,
        sundayVideos,
      };
      response.set("Cache-Control", "public, max-age=300");
      response.set(
        "X-Video-Archive",
        includeAllVideos && !youtubeApiKey ? "recent-only" : "complete",
      );
      response.json(includeAllVideos ? allVideos : sundayVideos);
    } catch (error) {
      console.error("Unable to load channel videos from YouTube:", error.message);
      if (includeAllVideos && youtubeApiKey) {
        response.status(502).json({
          message: "Impossible de charger l’archive complète de YouTube pour le moment.",
        });
        return;
      }
      const sundayVideos = FALLBACK_VIDEO_IDS.map((id, index) => ({
        id,
        title: `Prédication du ${index === 0 ? "1er" : `${index + 1}e`} dimanche du mois`,
        published: null,
        date: null,
        sundayOfMonth: index + 1,
      }));
      channelVideosCache = {
        expiresAt: Date.now() + 5 * 60 * 1000,
        allVideos: sundayVideos,
        sundayVideos,
      };
      response.set("Cache-Control", "public, max-age=300");
      response.json(sundayVideos);
    }
  });

  const loadYouTubeLive = async () => {
    try {
      const channelResponse = await fetchYouTubeFeed(
        "https://www.youtube.com/@egliseglorieuseduchrist/live",
        { signal: AbortSignal.timeout(8000) },
      );
      if (!channelResponse.ok) throw new Error(`YouTube live page HTTP ${channelResponse.status}`);
      const live = parseLiveVideo(await channelResponse.text(), channelResponse.url) || {
        actif: false,
      };
      return {
        ...live,
        url: live.videoId
          ? `https://www.youtube.com/watch?v=${encodeURIComponent(live.videoId)}`
          : "https://youtube.com/@egliseglorieuseduchrist/live",
      };
    } catch (error) {
      console.error("Unable to load YouTube live status:", error.message);
      return {
        actif: false,
        url: "https://youtube.com/@egliseglorieuseduchrist/live",
      };
    }
  };
  const loadYouTubeViewerCount = async (videoId) => {
    if (!videoId || !youtubeApiKey) return null;
    if (youtubeViewerCache.videoId === videoId && youtubeViewerCache.expiresAt > Date.now()) {
      return youtubeViewerCache.count;
    }
    try {
      const query = new URLSearchParams({
        part: "liveStreamingDetails",
        id: videoId,
        key: youtubeApiKey,
      });
      const result = await fetchYouTubeData(
        `https://www.googleapis.com/youtube/v3/videos?${query}`,
        { signal: AbortSignal.timeout(5000) },
      );
      if (!result.ok) throw new Error(`YouTube Data API HTTP ${result.status}`);
      const data = await result.json();
      const value = data.items?.[0]?.liveStreamingDetails?.concurrentViewers;
      const count = /^\d+$/.test(String(value ?? "")) ? Number(value) : null;
      youtubeViewerCache = { videoId, count, expiresAt: Date.now() + 15_000 };
      return count;
    } catch (error) {
      console.error("Unable to load YouTube concurrent viewers:", error.message);
      youtubeViewerCache = { videoId, count: null, expiresAt: Date.now() + 15_000 };
      return null;
    }
  };
  const getLiveViewerCount = async (roomName) => {
    if (!liveKitRoomService || !roomName) return null;
    try {
      const participants = await liveKitRoomService.listParticipants(roomName);
      const viewerIdentities = new Set(
        db.prepare("SELECT identity FROM live_participants WHERE room_name = ?")
          .all(roomName)
          .map(({ identity }) => identity),
      );
      return participants.filter(({ identity }) => viewerIdentities.has(identity)).length;
    } catch (error) {
      console.error("Unable to load private live participants:", error.message);
      return null;
    }
  };
  const createLiveToken = async ({
    identity,
    name,
    roomName,
    canPublish,
    canPublishData = false,
  }) => {
    const token = new AccessToken(liveKitApiKey, liveKitApiSecret, {
      identity,
      name,
      ttl: "10m",
    });
    token.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish,
      canPublishData,
      canSubscribe: true,
      ...(canPublish
        ? {
          canPublishSources: [
            TrackSource.CAMERA,
            TrackSource.MICROPHONE,
          ],
        }
        : {}),
    });
    return token.toJwt();
  };

  app.get("/api/live", async (_request, response) => {
    response.set("Cache-Control", "no-store");
    const settings = db.prepare("SELECT * FROM live_settings WHERE id = 1").get();
    const youtube = await loadYouTubeLive();
    const privateLiveActive = Boolean(settings.room_name);
    const [youtubeViewers, privateViewers] = await Promise.all([
      youtube.actif ? loadYouTubeViewerCount(youtube.videoId) : null,
      privateLiveActive ? getLiveViewerCount(settings.room_name) : 0,
    ]);
    const youtubeVisible = settings.youtube_visible === 1;
    response.json({
      actif: privateLiveActive || (youtubeVisible && youtube.actif),
      youtube: {
        ...youtube,
        visible: youtubeVisible,
        viewerCount: youtubeViewers,
      },
      privateLive: {
        actif: privateLiveActive,
        title: privateLiveActive ? settings.title : "",
        resolution: privateLiveActive ? settings.resolution : "",
        viewerCount: privateViewers,
      },
      url: youtube.url,
      ...(youtube.videoId ? { videoId: youtube.videoId } : {}),
    });
  });

  app.post("/api/admin/auth/login", loginLimit, async (request, response) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ message: "Adresse e-mail ou mot de passe invalide." });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const admin = db.prepare(
      `SELECT id, email, password_hash, permissions_json, must_change_password
       FROM admins WHERE email = ?`,
    ).get(email);
    const passwordMatches = await bcrypt.compare(
      parsed.data.password,
      admin?.password_hash ?? dummyPasswordHash,
    );

    if (!admin || !passwordMatches) {
      response.status(401).json({ message: "Identifiants incorrects." });
      return;
    }

    const isOwner = admin.email.toLowerCase() === ownerEmail;
    const permissions = isOwner
      ? ADMIN_PERMISSION_KEYS
      : parseAdminPermissions(admin.permissions_json);
    if (!isOwner && permissions.length === 0) {
      response.status(403).json({ message: "Ce compte administrateur est désactivé. Contactez le Super admin." });
      return;
    }
    const token = jwt.sign(
      { role: "admin" },
      jwtSecret,
      { algorithm: "HS256", subject: String(admin.id), expiresIn: "20m" },
    );
    response.json({
      token,
      expiresIn: 1200,
      admin: {
        email: admin.email,
        role: isOwner ? "super_admin" : "admin",
        isOwner,
        permissions,
        mustChangePassword: admin.must_change_password === 1,
      },
    });
  });

  app.post("/api/inscription", publicWriteLimit, parseProfilePhoto, async (request, response) => {
    const parsed = parseRegistration(request.body, "membership");
    if (parsed.error) {
      response.status(400).json({ message: parsed.error });
      return;
    }

    const idempotencyKey = getIdempotencyKey(request) ?? randomUUID();
    const profilePhotoFilename = request.file ? await storeProfilePhoto(request.file) : "";
    if (request.file && !profilePhotoFilename) {
      response.status(400).json({ message: "La photo doit être une image JPG, PNG ou WEBP valide." });
      return;
    }
    let result;
    try {
      result = createRegistration(db, parsed.value, idempotencyKey, "", profilePhotoFilename);
    } catch (error) {
      if (profilePhotoFilename) await removeProfilePhoto(profilePhotoFilename);
      throw error;
    }
    if (profilePhotoFilename && (result.conflict || result.replay)) {
      await removeProfilePhoto(profilePhotoFilename);
    }
    if (result.conflict === "idempotency") {
      response.status(409).json({ message: "Cette clé de demande a déjà été utilisée pour d’autres données." });
      return;
    }
    if (result.conflict === "already_confirmed") {
      response.status(409).json({ message: "Une inscription validée existe déjà pour ce numéro." });
      return;
    }

    response.status(result.created ? 201 : 200).json({
      success: true,
      reused: !result.created,
      registration: publicRegistration(result.registration),
    });
  });

  app.post("/api/members/register", publicWriteLimit, parseProfilePhoto, async (request, response) => {
    const parsed = memberRegisterSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        message: parsed.error.issues[0]?.message ?? "Les informations d’inscription sont invalides.",
      });
      return;
    }
    if (!request.file) {
      response.status(400).json({ message: "Une photo de profil est obligatoire." });
      return;
    }

    const value = parsed.data;
    const normalizedPhone = normalizePhone(value.phone);
    if (normalizedPhone.length < 8 || normalizedPhone.length > 12) {
      response.status(400).json({ message: "Numéro de téléphone invalide." });
      return;
    }
    const email = value.email?.trim().toLowerCase() || null;
    const passwordHash = await bcrypt.hash(value.password, 12);

    const existing = db.prepare(`
      SELECT id, status
      FROM registrations
      WHERE activity_key = ? AND normalized_phone = ?
    `).get(MEMBER_APP_ACTIVITY_KEY, normalizedPhone);
    if (existing && existing.status !== "rejected") {
      response.status(409).json({
        message: existing.status === "confirmed"
          ? "Ce numéro est déjà associé à un membre validé."
          : "Une demande d’inscription est déjà en attente pour ce numéro.",
      });
      return;
    }

    if (email) {
      const emailOwner = db.prepare(`
        SELECT normalized_phone
        FROM registrations
        WHERE activity_key = ? AND email COLLATE NOCASE = ?
      `).get(MEMBER_APP_ACTIVITY_KEY, email);
      if (emailOwner && emailOwner.normalized_phone !== normalizedPhone) {
        response.status(409).json({
          message: "Cette adresse e-mail est déjà associée à un compte membre.",
        });
        return;
      }
    }

    const profilePhotoFilename = await storeProfilePhoto(request.file);
    if (!profilePhotoFilename) {
      response.status(400).json({ message: "La photo doit être une image JPG, PNG ou WEBP valide." });
      return;
    }

    let registrationId;
    try {
      if (existing) {
        db.prepare(`
          UPDATE registrations
          SET first_name = ?, last_name = ?, phone = ?, email = ?,
              password_hash = ?, profile_photo_filename = ?,
              status = 'pending', updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(
          value.firstName,
          value.lastName,
          value.phone,
          email,
          passwordHash,
          profilePhotoFilename,
          existing.id,
        );
        registrationId = existing.id;
      } else {
        const result = db.prepare(`
          INSERT INTO registrations (
            registration_kind, activity_key, activity_name, first_name, last_name,
            phone, normalized_phone, email, answers_json, status, password_hash,
            profile_photo_filename
          ) VALUES ('membership', ?, 'Accès à l’application EGC', ?, ?, ?, ?, ?, '{}', 'pending', ?, ?)
        `).run(
          MEMBER_APP_ACTIVITY_KEY,
          value.firstName,
          value.lastName,
          value.phone,
          normalizedPhone,
          email,
          passwordHash,
          profilePhotoFilename,
        );
        registrationId = Number(result.lastInsertRowid);
      }
    } catch (error) {
      await removeProfilePhoto(profilePhotoFilename);
      throw error;
    }

    response.status(201).json({
      success: true,
      registration: {
        id: registrationId,
        status: "pending",
        firstName: value.firstName,
        lastName: value.lastName,
      },
    });
  });

  app.post("/api/members/claim/start", loginLimit, (request, response) => {
    response.set("Cache-Control", "no-store");
    const parsed = memberClaimStartSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(404).json({ message: "Nom de compte introuvable ou déjà activé." });
      return;
    }
    const member = db.prepare(`
      SELECT first_name, last_name
      FROM registrations
      WHERE activity_key = ?
        AND member_username = ? COLLATE NOCASE
        AND status = 'confirmed'
        AND password_hash = ''
    `).get(MEMBER_APP_ACTIVITY_KEY, parsed.data.username.toUpperCase());
    if (!member) {
      response.status(404).json({ message: "Nom de compte introuvable ou déjà activé." });
      return;
    }
    response.json({
      requiresActivation: true,
      member: { firstName: member.first_name, lastName: member.last_name },
    });
  });

  app.post("/api/members/claim", loginLimit, parseProfilePhoto, async (request, response) => {
    response.set("Cache-Control", "no-store");
    const parsed = memberClaimSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        message: parsed.error.issues[0]?.message ?? "Les informations d’activation sont invalides.",
      });
      return;
    }
    if (!request.file) {
      response.status(400).json({ message: "Une photo de profil est obligatoire." });
      return;
    }
    const member = db.prepare(`
      SELECT id, status
      FROM registrations
      WHERE activity_key = ?
        AND member_username = ? COLLATE NOCASE
        AND password_hash = ''
    `).get(MEMBER_APP_ACTIVITY_KEY, parsed.data.username.toUpperCase());
    if (!member || member.status !== "confirmed") {
      response.status(409).json({ message: "Ce compte ne peut plus être activé." });
      return;
    }
    const profilePhotoFilename = await storeProfilePhoto(request.file);
    if (!profilePhotoFilename) {
      response.status(400).json({ message: "La photo doit être une image JPG, PNG ou WEBP valide." });
      return;
    }
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const activated = db.prepare(`
      UPDATE registrations
      SET password_hash = ?, profile_photo_filename = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND status = 'confirmed' AND password_hash = ''
    `).run(passwordHash, profilePhotoFilename, member.id);
    if (activated.changes !== 1) {
      await removeProfilePhoto(profilePhotoFilename);
      response.status(409).json({ message: "Ce compte ne peut plus être activé." });
      return;
    }
    const activatedMember = db.prepare(`
      SELECT id, first_name, last_name, phone, email, status,
             address, city, district, church_status, church_role, church_role_status
      FROM registrations WHERE id = ?
    `).get(member.id);
    const token = jwt.sign(
      { role: "member" },
      jwtSecret,
      { algorithm: "HS256", subject: String(activatedMember.id), expiresIn: "30d" },
    );
    response.status(201).json({
      token,
      expiresIn: 2592000,
      status: activatedMember.status,
      member: {
        id: activatedMember.id,
        firstName: activatedMember.first_name,
        lastName: activatedMember.last_name,
        phone: activatedMember.phone,
        email: activatedMember.email,
        address: activatedMember.address,
        city: activatedMember.city,
        district: activatedMember.district,
        churchStatus: activatedMember.church_status,
        churchRole: activatedMember.church_role,
        churchRoleStatus: activatedMember.church_role_status,
      },
    });
  });

  app.post("/api/members/login", loginLimit, async (request, response) => {
    response.set("Cache-Control", "no-store");
    const parsed = memberLoginSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ message: "Identifiants invalides." });
      return;
    }

    const identifier = parsed.data.identifier;
    const looksLikeEmail = identifier.includes("@");
    const looksLikeUsername = /^EGC-[A-F0-9]{24}$/i.test(identifier);
    const normalizedPhone = normalizePhone(identifier);
    const member = looksLikeEmail
      ? db.prepare(`
          SELECT * FROM registrations
          WHERE activity_key = ?
            AND email COLLATE NOCASE = ?
          LIMIT 1
        `).get(MEMBER_APP_ACTIVITY_KEY, identifier.toLowerCase())
      : looksLikeUsername
        ? db.prepare(`
            SELECT * FROM registrations
            WHERE activity_key = ?
              AND member_username = ? COLLATE NOCASE
            LIMIT 1
          `).get(MEMBER_APP_ACTIVITY_KEY, identifier.toUpperCase())
      : db.prepare(`
          SELECT * FROM registrations
          WHERE activity_key = ?
            AND normalized_phone = ?
          LIMIT 1
        `).get(MEMBER_APP_ACTIVITY_KEY, normalizedPhone);

    const passwordMatches = await bcrypt.compare(
      parsed.data.password,
      member?.password_hash && member.password_hash !== ""
        ? member.password_hash
        : dummyMemberPasswordHash,
    );

    if (!member || !passwordMatches) {
      response.status(401).json({ message: "Numéro/e-mail ou mot de passe incorrect." });
      return;
    }
    const token = jwt.sign(
      { role: "member" },
      jwtSecret,
      { algorithm: "HS256", subject: String(member.id), expiresIn: "30d" },
    );
    response.json({
      token,
      expiresIn: 2592000,
      status: member.status,
      member: {
        id: member.id,
        firstName: member.first_name,
        lastName: member.last_name,
        phone: member.phone,
        email: member.email,
        address: member.address,
        city: member.city,
        district: member.district,
        churchStatus: member.church_status,
        churchRole: member.church_role,
        churchRoleStatus: member.church_role_status || (
          member.church_role ? "approved" : ""
        ),
      },
    });
  });

  app.get("/api/members/session", authenticateMember, (request, response) => {
    const member = request.member;
    db.prepare(`
      UPDATE registrations SET last_seen_at = CURRENT_TIMESTAMP WHERE id = ?
    `).run(member.id);
    response.json({
      status: member.status,
      member: {
        id: member.id,
        firstName: member.first_name,
        lastName: member.last_name,
        phone: member.phone,
        email: member.email,
        address: member.address,
        city: member.city,
        district: member.district,
        churchStatus: member.church_status,
        churchRole: member.church_role,
        churchRoleStatus: member.church_role_status,
      },
    });
  });

  app.patch("/api/members/profile", authenticateMember, (request, response) => {
    const parsed = memberProfileUpdateSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ message: "Informations du profil invalides." });
      return;
    }

    const memberId = request.member.id;
    const normalizedPhone = normalizePhone(parsed.data.phone);
    const phoneOwner = db.prepare(`
      SELECT id FROM registrations
      WHERE activity_key = ?
        AND normalized_phone = ?
        AND id != ?
      LIMIT 1
    `).get(MEMBER_APP_ACTIVITY_KEY, normalizedPhone, memberId);
    if (phoneOwner) {
      response.status(409).json({ message: "Ce numéro est déjà associé à un autre compte." });
      return;
    }

    const email = parsed.data.email ?? "";
    const emailOwner = email
      ? db.prepare(`
          SELECT id FROM registrations
          WHERE activity_key = ?
            AND email COLLATE NOCASE = ?
            AND id != ?
          LIMIT 1
        `).get(MEMBER_APP_ACTIVITY_KEY, email.toLowerCase(), memberId)
      : null;
    if (emailOwner) {
      response.status(409).json({ message: "Cette adresse e-mail est déjà associée à un autre compte." });
      return;
    }

    db.prepare(`
      UPDATE registrations
      SET first_name = ?,
          last_name = ?,
          phone = ?,
          normalized_phone = ?,
          email = ?,
          address = ?,
          city = ?,
          district = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      parsed.data.firstName,
      parsed.data.lastName,
      parsed.data.phone,
      normalizedPhone,
      email,
      parsed.data.address,
      parsed.data.city,
      parsed.data.district,
      memberId,
    );

    const member = db.prepare(`
      SELECT * FROM registrations WHERE id = ?
    `).get(memberId);
    response.json({
      success: true,
      member: {
        id: member.id,
        firstName: member.first_name,
        lastName: member.last_name,
        phone: member.phone,
        email: member.email,
        address: member.address,
        city: member.city,
        district: member.district,
        churchStatus: member.church_status,
        churchRole: member.church_role,
        churchRoleStatus: member.church_role_status,
      },
    });
  });

  app.post("/api/members/presence", authenticateMember, (request, response) => {
    db.prepare(`
      UPDATE registrations SET last_seen_at = CURRENT_TIMESTAMP WHERE id = ?
    `).run(request.member.id);
    response.status(204).end();
  });

  app.get("/api/members/app-data", authenticateMember, (request, response) => {
    response.set("Cache-Control", "no-store");
    const entries = db.prepare(`
      SELECT data_key AS key, value_json, updated_at AS updatedAt
      FROM member_app_data
      WHERE member_id = ?
    `).all(request.member.id).map((entry) => ({
      key: entry.key,
      value: JSON.parse(entry.value_json),
      updatedAt: entry.updatedAt,
    }));
    response.json({ entries });
  });

  app.put("/api/members/app-data", authenticateMember, (request, response) => {
    response.set("Cache-Control", "no-store");
    const parsed = memberAppDataSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ message: "Les données de progression sont invalides." });
      return;
    }
    const keys = new Set();
    const now = Date.now();
    for (const entry of parsed.data.entries) {
      if (
        keys.has(entry.key) ||
        !Number.isSafeInteger(entry.updatedAt) ||
        entry.updatedAt > now + 5 * 60 * 1000
      ) {
        response.status(400).json({ message: "Une entrée de progression est invalide." });
        return;
      }
      keys.add(entry.key);
    }

    const saveEntry = db.prepare(`
      INSERT INTO member_app_data (member_id, data_key, value_json, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT (member_id, data_key) DO UPDATE SET
        value_json = excluded.value_json,
        updated_at = excluded.updated_at
      WHERE excluded.updated_at >= member_app_data.updated_at
    `);
    inTransaction(db, () => {
      for (const entry of parsed.data.entries) {
        saveEntry.run(
          request.member.id,
          entry.key,
          JSON.stringify(entry.value),
          entry.updatedAt,
        );
      }
    });
    const entries = db.prepare(`
      SELECT data_key AS key, value_json, updated_at AS updatedAt
      FROM member_app_data
      WHERE member_id = ?
    `).all(request.member.id).map((entry) => ({
      key: entry.key,
      value: JSON.parse(entry.value_json),
      updatedAt: entry.updatedAt,
    }));
    response.json({ entries });
  });

  app.get("/api/members/activities", authenticateMember, (request, response) => {
    response.set("Cache-Control", "no-store");
    const memberId = request.member.id;
    response.json({
      formations: db.prepare(`
        SELECT id, activity_name AS activityName, status, training_status AS trainingStatus,
               cancelled_at AS cancelledAt, created_at AS createdAt, updated_at AS updatedAt
        FROM registrations
        WHERE member_id = ? AND registration_kind = 'formation'
        ORDER BY id DESC
        LIMIT 100
      `).all(memberId),
      prayers: db.prepare(`
        SELECT id, request, anonymous, status, created_at AS createdAt, updated_at AS updatedAt
        FROM prayer_requests
        WHERE member_id = ?
        ORDER BY id DESC
        LIMIT 100
      `).all(memberId).map((item) => ({
        ...item,
        anonymous: Boolean(item.anonymous),
      })),
      testimonies: db.prepare(`
        SELECT id, title, message, anonymous, admin_reply AS reply,
               admin_reply_at AS replyUpdatedAt, created_at AS createdAt,
               updated_at AS updatedAt
        FROM testimonies
        WHERE member_id = ?
        ORDER BY id DESC
        LIMIT 100
      `).all(memberId).map((item) => ({
        ...item,
        anonymous: Boolean(item.anonymous),
      })),
      donations: db.prepare(`
        SELECT id, amount_xaf AS amount, operator, status, created_at AS createdAt
        FROM donation_intents
        WHERE member_id = ?
        ORDER BY id DESC
        LIMIT 100
      `).all(memberId),
      visits: db.prepare(`
        SELECT id, visit_date AS visitDate, status, created_at AS createdAt
        FROM visit_plans
        WHERE member_id = ?
        ORDER BY id DESC
        LIMIT 100
      `).all(memberId),
    });
  });

  app.get("/api/members/messages", authenticateMember, (request, response) => {
    response.set("Cache-Control", "no-store");
    const messages = db.prepare(`
      SELECT messages.id, messages.title, messages.body,
             messages.created_at AS createdAt, recipients.read_at AS readAt
      FROM member_message_recipients AS recipients
      JOIN member_messages AS messages ON messages.id = recipients.message_id
      WHERE recipients.member_id = ?
      ORDER BY messages.id DESC
      LIMIT 100
    `).all(request.member.id).map((message) => ({
      ...message,
      isUnread: message.readAt === "",
    }));
    response.json({ messages });
  });

  app.patch("/api/members/messages/read", authenticateMember, (request, response) => {
    const updated = db.prepare(`
      UPDATE member_message_recipients
      SET read_at = CURRENT_TIMESTAMP
      WHERE member_id = ? AND read_at = ''
    `).run(request.member.id);
    response.json({ success: true, updated: updated.changes });
  });

  app.post("/api/members/live/token", authenticateMember, async (request, response) => {
    if (!["pending", "confirmed"].includes(request.member.status)) {
      response.status(403).json({ message: "Ce compte ne peut pas rejoindre le direct." });
      return;
    }
    if (!liveKitRoomService) {
      response.status(503).json({ message: "Le service de direct n’est pas encore configuré." });
      return;
    }
    const settings = db.prepare(`
      SELECT room_name, title, resolution FROM live_settings WHERE id = 1
    `).get();
    if (!settings.room_name) {
      response.status(409).json({ message: "Aucun live EGC n’est en cours." });
      return;
    }

    const identity = randomUUID();
    try {
      const token = await createLiveToken({
        identity,
        name: request.member.first_name,
        roomName: settings.room_name,
        canPublish: false,
        canPublishData: true,
      });
      db.prepare(`
        INSERT INTO live_participants (identity, registration_id, room_name)
        VALUES (?, ?, ?)
      `).run(identity, request.member.id, settings.room_name);
      response.json({
        serverUrl: liveKitUrl,
        token,
        title: settings.title,
        resolution: settings.resolution,
      });
    } catch (error) {
      console.error("Unable to create member live token:", error.message);
      response.status(502).json({ message: "Impossible de rejoindre le direct." });
    }
  });

  app.post("/api/members/profile/church-role", authenticateMember, (request, response) => {
    const parsed = memberChurchRoleSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        message: parsed.error.issues[0]?.message ?? "Département invalide.",
      });
      return;
    }

    const { churchRole } = parsed.data;
    const currentRoleStatus = request.member.church_role_status || (
      request.member.church_role ? "approved" : ""
    );
    if (currentRoleStatus === "approved") {
      if (churchRole === request.member.church_role) {
        response.json({
          success: true,
          churchRole,
          churchRoleStatus: "approved",
        });
        return;
      }
      response.status(409).json({
        message: "Votre fonction est déjà validée. Contactez l’administration pour la modifier.",
      });
      return;
    }

    const nextRoleStatus = churchRole ? "pending" : "";
    const updated = db.prepare(`
      UPDATE registrations
      SET church_role = ?, church_role_status = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND activity_key = ? AND church_role_status <> 'approved'
    `).run(churchRole, nextRoleStatus, request.member.id, MEMBER_APP_ACTIVITY_KEY);
    if (updated.changes !== 1) {
      response.status(409).json({
        message: "Votre fonction vient d’être validée. Contactez l’administration pour la modifier.",
      });
      return;
    }
    response.json({
      success: true,
      churchRole,
      churchRoleStatus: nextRoleStatus,
    });
  });

  app.get("/api/members/profile/photo", authenticateMember, (request, response, next) => {
    sendProfilePhoto(request.member.profile_photo_filename, response, next);
  });

  app.post(
    "/api/members/profile/photo",
    authenticateMember,
    parseProfilePhoto,
    async (request, response) => {
      if (!request.file) {
        response.status(400).json({ message: "Une photo de profil est obligatoire." });
        return;
      }
      const profilePhotoFilename = await storeProfilePhoto(request.file);
      if (!profilePhotoFilename) {
        response.status(400).json({
          message: "La photo doit être une image JPG, PNG ou WEBP valide.",
        });
        return;
      }
      let updated;
      try {
        updated = db.prepare(`
          UPDATE registrations
          SET profile_photo_filename = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ? AND activity_key = ?
        `).run(profilePhotoFilename, request.member.id, MEMBER_APP_ACTIVITY_KEY);
      } catch (error) {
        await removeProfilePhoto(profilePhotoFilename);
        throw error;
      }
      if (updated.changes !== 1) {
        await removeProfilePhoto(profilePhotoFilename);
        response.status(404).json({ message: "Compte membre introuvable." });
        return;
      }
      response.json({ success: true });
    },
  );

  app.post("/api/formations", publicWriteLimit, optionalAuthenticateMember, parseProfilePhoto, async (request, response) => {
    const parsed = parseRegistration(request.body, "formation");
    if (parsed.error) {
      response.status(400).json({ message: parsed.error });
      return;
    }

    const statusToken = request.get("X-Formation-Status-Token") ?? "";
    if (statusToken && !isFormationStatusToken(statusToken)) {
      response.status(400).json({ message: "Jeton de suivi de formation invalide." });
      return;
    }

    const idempotencyKey = getIdempotencyKey(request) ?? randomUUID();
    const profilePhotoFilename = request.file ? await storeProfilePhoto(request.file) : "";
    if (request.file && !profilePhotoFilename) {
      response.status(400).json({ message: "La photo doit être une image JPG, PNG ou WEBP valide." });
      return;
    }
    let result;
    try {
      result = createRegistration(
        db,
        parsed.value,
        idempotencyKey,
        statusToken ? hashTrackingToken(statusToken) : "",
        profilePhotoFilename,
        request.member?.id ?? null,
      );
    } catch (error) {
      if (profilePhotoFilename) await removeProfilePhoto(profilePhotoFilename);
      throw error;
    }
    if (profilePhotoFilename && (result.conflict || result.replay)) {
      await removeProfilePhoto(profilePhotoFilename);
    }
    if (result.conflict === "idempotency") {
      response.status(409).json({ message: "Cette clé de demande a déjà été utilisée pour d’autres données." });
      return;
    }
    if (result.conflict === "already_confirmed") {
      response.status(409).json({ message: "Cette inscription à la formation est déjà validée." });
      return;
    }

    response.status(result.created ? 201 : 200).json({
      success: true,
      reused: !result.created,
      registration: publicRegistration(result.registration),
    });
  });

  app.get("/api/formations/status", formationStatusLimit, (request, response) => {
    response.set("Cache-Control", "no-store");
    const statusToken = request.get("X-Formation-Status-Token") ?? "";
    if (!isFormationStatusToken(statusToken)) {
      response.status(404).json({ message: "Suivi de formation introuvable." });
      return;
    }

    const registration = db.prepare(`
      SELECT activity_name, status, training_status, updated_at, cancelled_at
      FROM registrations
      WHERE registration_kind = 'formation'
        AND formation_status_token_hash = ?
    `).get(hashTrackingToken(statusToken));
    if (!registration) {
      response.status(404).json({ message: "Suivi de formation introuvable." });
      return;
    }

    response.json({
      activity: registration.activity_name,
      registrationStatus: registration.cancelled_at ? "cancelled" : registration.status,
      trainingStatus: registration.training_status,
      updatedAt: registration.updated_at,
    });
  });

  app.delete("/api/formations/status", formationStatusLimit, (request, response) => {
    response.set("Cache-Control", "no-store");
    const statusToken = request.get("X-Formation-Status-Token") ?? "";
    if (!isFormationStatusToken(statusToken)) {
      response.status(404).json({ message: "Suivi de formation introuvable." });
      return;
    }

    const tokenHash = hashTrackingToken(statusToken);
    const registration = db.prepare(`
      SELECT id, status, cancelled_at FROM registrations
      WHERE registration_kind = 'formation'
        AND formation_status_token_hash = ?
    `).get(tokenHash);
    if (!registration) {
      response.status(404).json({ message: "Suivi de formation introuvable." });
      return;
    }
    if (registration.cancelled_at) {
      response.status(204).end();
      return;
    }
    if (registration.status !== "pending") {
      response.status(409).json({
        message: "Seules les demandes en attente peuvent être annulées.",
      });
      return;
    }

    const cancelled = db.prepare(`
      UPDATE registrations
      SET cancelled_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND status = 'pending' AND cancelled_at = ''
    `).run(registration.id);
    if (cancelled.changes === 0) {
      const current = db.prepare(
        "SELECT status, cancelled_at FROM registrations WHERE id = ?",
      ).get(registration.id);
      if (current?.cancelled_at) {
        response.status(204).end();
        return;
      }
      response.status(409).json({
        message: "Cette demande n’est plus en attente et ne peut pas être annulée.",
      });
      return;
    }
    response.status(204).end();
  });

  app.post("/api/mailbox", formationStatusLimit, (request, response) => {
    response.set("Cache-Control", "no-store");
    const parsed = mailboxRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ message: "Les jetons du courrier sont invalides." });
      return;
    }
    if (
      [...parsed.data.testimonyTokens, ...parsed.data.formationTokens]
        .some((token) => !isFormationStatusToken(token))
    ) {
      response.status(400).json({ message: "Un jeton du courrier est invalide." });
      return;
    }

    const testimonies = parsed.data.testimonyTokens.map((token) => {
      const testimony = db.prepare(`
        SELECT title, admin_reply, admin_reply_at FROM testimonies
        WHERE mailbox_token_hash = ?
      `).get(hashTrackingToken(token));
      return testimony
        ? {
          found: true,
          title: testimony.title,
          reply: testimony.admin_reply,
          updatedAt: testimony.admin_reply_at,
        }
        : { found: false };
    });
    const formations = parsed.data.formationTokens.map((token) => {
      const registration = db.prepare(`
        SELECT activity_name, status, training_status, updated_at, cancelled_at
        FROM registrations
        WHERE registration_kind = 'formation'
          AND formation_status_token_hash = ?
      `).get(hashTrackingToken(token));
      return registration
        ? {
          found: true,
          activity: registration.activity_name,
          registrationStatus: registration.cancelled_at
            ? "cancelled"
            : registration.status,
          trainingStatus: registration.training_status,
          updatedAt: registration.updated_at,
        }
        : { found: false };
    });
    response.json({ testimonies, formations });
  });

  app.post("/api/visits", publicWriteLimit, optionalAuthenticateMember, (request, response) => {
    const parsed = visitPlanSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ message: "Vérifiez les informations de votre visite." });
      return;
    }

    const plan = parsed.data;
    const result = db.prepare(`
      INSERT INTO visit_plans (
        first_name, contact, visit_date, adults, children, first_visit, needs, consent,
        member_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
    `).run(
      plan.firstName,
      plan.contact,
      plan.visitDate,
      plan.adults,
      plan.children,
      plan.firstVisit ? 1 : 0,
      plan.needs,
      request.member?.id ?? null,
    );
    response.status(201).json({ success: true, id: Number(result.lastInsertRowid) });
  });

  app.post("/api/pay", publicWriteLimit, optionalAuthenticateMember, (request, response) => {
    const parsed = donationSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ success: false, message: "Les informations du don sont invalides." });
      return;
    }

    const idempotencyKey = getIdempotencyKey(request);
    if (!idempotencyKey) {
      response.status(400).json({
        success: false,
        message: "Une clé de requête unique est requise pour éviter les doublons.",
      });
      return;
    }

    const value = {
      fullName: parsed.data.noms_prenoms,
      phone: parsed.data.phone,
      normalizedPhone: normalizePhone(parsed.data.phone),
      amountXaf: parsed.data.amount,
      operator: parsed.data.operator,
    };
    const requestHash = hashRequest(
      request.member ? { value, memberId: request.member.id } : value,
    );
    const result = inTransaction(db, () => {
      const previous = findIdempotentRequest(db, idempotencyKey, "donation", requestHash);
      if (previous?.conflict) return { conflict: true };
      if (previous) {
        return {
          donation: db.prepare("SELECT * FROM donation_intents WHERE id = ?").get(previous.resourceId),
          replay: true,
        };
      }

      const inserted = db.prepare(`
        INSERT INTO donation_intents (
          full_name, phone, normalized_phone, amount_xaf, operator, member_id
        ) VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        value.fullName,
        value.phone,
        value.normalizedPhone,
        value.amountXaf,
        value.operator,
        request.member?.id ?? null,
      );

      db.prepare(`
        INSERT INTO idempotency_requests (idempotency_key, request_type, request_hash, resource_id)
        VALUES (?, 'donation', ?, ?)
      `).run(idempotencyKey, requestHash, inserted.lastInsertRowid);

      return {
        donation: db.prepare("SELECT * FROM donation_intents WHERE id = ?").get(inserted.lastInsertRowid),
        replay: false,
      };
    });

    if (result.conflict) {
      response.status(409).json({
        success: false,
        message: "Cette clé de demande a déjà été utilisée pour un autre don.",
      });
      return;
    }

    response.status(202).json({
      success: true,
      status: "pending_provider",
      donationId: result.donation.id,
      replay: result.replay,
      message: `Demande enregistrée en attente de l’activation de ${value.operator}. Aucun paiement n’a été effectué.`,
    });
  });

  app.use("/api/admin", adminLimit, authenticateAdmin);

  app.get("/api/admin/notifications", (request, response) => {
    const sinceValue = request.query.since;
    const since = sinceValue === undefined
      ? null
      : typeof sinceValue === "string" && !Number.isNaN(Date.parse(sinceValue))
        ? new Date(sinceValue).toISOString()
        : null;
    if (sinceValue !== undefined && since === null) {
      response.status(400).json({ message: "Curseur de notification invalide." });
      return;
    }

    const cursor = new Date().toISOString();
    const limit = since ? 200 : 20;
    const timeFilter = (column) => since
      ? `WHERE datetime(${column}) >= datetime(?)`
      : "";
    const timeParams = since ? [since, limit] : [limit];
    const timestamp = (value) =>
      new Date(`${value.replace(" ", "T")}Z`).toISOString();
    const notifications = [];
    const addNotification = (id, section, title, detail, createdAt) => {
      if (!hasAdminPermission(request.admin, section)) return;
      notifications.push({
        id: `${section}:${id}`,
        section,
        title,
        detail,
        createdAt: timestamp(createdAt),
      });
    };

    if (
      hasAdminPermission(request.admin, "members")
      || hasAdminPermission(request.admin, "registrations")
      || hasAdminPermission(request.admin, "training")
    ) {
      const registrations = db.prepare(`
        SELECT id, registration_kind, activity_name, first_name, last_name, created_at
        FROM registrations
        ${timeFilter("created_at")}
        ORDER BY created_at DESC, id DESC
        LIMIT ?
      `).all(...timeParams);
      for (const registration of registrations) {
        const section = registration.registration_kind === "membership"
          ? hasAdminPermission(request.admin, "members")
            ? "members"
            : "registrations"
          : hasAdminPermission(request.admin, "training")
            ? "training"
            : "registrations";
        const kind = registration.registration_kind === "membership"
          ? "Nouvelle adhésion"
          : "Nouvelle inscription en formation";
        addNotification(
          registration.id,
          section,
          kind,
          `${registration.first_name} ${registration.last_name} · ${registration.activity_name}`,
          registration.created_at,
        );
      }
    }

    if (hasAdminPermission(request.admin, "servants")) {
      const roleFilter = since
        ? "AND datetime(updated_at) >= datetime(?)"
        : "";
      const roleParams = since ? [since, limit] : [limit];
      const roleRequests = db.prepare(`
        SELECT id, first_name, last_name, church_role, updated_at
        FROM registrations
        WHERE church_role_status = 'pending'
          AND church_role <> ''
          AND datetime(updated_at) > datetime(created_at)
          ${roleFilter}
        ORDER BY updated_at DESC, id DESC
        LIMIT ?
      `).all(...roleParams);
      for (const roleRequest of roleRequests) {
        addNotification(
          `role-${roleRequest.id}`,
          "servants",
          "Nouvelle demande de fonction",
          `${roleRequest.first_name} ${roleRequest.last_name} · ${roleRequest.church_role}`,
          roleRequest.updated_at,
        );
      }
    }

    if (hasAdminPermission(request.admin, "donations")) {
      const donations = db.prepare(`
        SELECT id, amount_xaf, operator, created_at
        FROM donation_intents
        ${timeFilter("created_at")}
        ORDER BY created_at DESC, id DESC
        LIMIT ?
      `).all(...timeParams);
      for (const donation of donations) {
        addNotification(
          donation.id,
          "donations",
          "Nouveau don enregistré",
          `${Number(donation.amount_xaf).toLocaleString("fr-FR")} FCFA · ${donation.operator}`,
          donation.created_at,
        );
      }
    }

    if (hasAdminPermission(request.admin, "visits")) {
      const visits = db.prepare(`
        SELECT id, first_name, visit_date, created_at
        FROM visit_plans
        ${timeFilter("created_at")}
        ORDER BY created_at DESC, id DESC
        LIMIT ?
      `).all(...timeParams);
      for (const visit of visits) {
        addNotification(
          visit.id,
          "visits",
          "Nouvelle visite prévue",
          `${visit.first_name} · ${visit.visit_date}`,
          visit.created_at,
        );
      }
    }

    if (hasAdminPermission(request.admin, "prayers")) {
      const prayers = db.prepare(`
        SELECT id, name, anonymous, created_at
        FROM prayer_requests
        ${timeFilter("created_at")}
        ORDER BY created_at DESC, id DESC
        LIMIT ?
      `).all(...timeParams);
      for (const prayer of prayers) {
        addNotification(
          prayer.id,
          "prayers",
          "Nouvelle demande de prière",
          prayer.anonymous ? "Demande anonyme" : prayer.name || "Demande reçue",
          prayer.created_at,
        );
      }
    }

    if (hasAdminPermission(request.admin, "testimonies")) {
      const testimonies = db.prepare(`
        SELECT id, name, title, anonymous, created_at
        FROM testimonies
        ${timeFilter("created_at")}
        ORDER BY created_at DESC, id DESC
        LIMIT ?
      `).all(...timeParams);
      for (const testimony of testimonies) {
        addNotification(
          testimony.id,
          "testimonies",
          "Nouveau témoignage",
          testimony.anonymous
            ? testimony.title
            : testimony.name || testimony.title,
          testimony.created_at,
        );
      }
    }

    notifications.sort((left, right) =>
      Date.parse(right.createdAt) - Date.parse(left.createdAt)
      || right.id.localeCompare(left.id));
    response.json({
      notifications: notifications.slice(0, limit),
      cursor,
    });
  });

  app.get("/api/admin/live", requireAdminPermission("live"), async (_request, response) => {
    const settings = db.prepare("SELECT * FROM live_settings WHERE id = 1").get();
    const youtube = await loadYouTubeLive();
    let activeParticipants = null;
    if (settings.room_name && liveKitRoomService) {
      try {
        activeParticipants = await liveKitRoomService.listParticipants(settings.room_name);
      } catch (error) {
        console.error("Unable to load admin live participants:", error.message);
      }
    }

    const participantIdentities = new Set(
      (activeParticipants ?? []).map(({ identity }) => identity),
    );
    const registeredViewers = settings.room_name
      ? db.prepare(`
        SELECT p.identity, r.id, r.first_name, r.last_name
        FROM live_participants p
        JOIN registrations r ON r.id = p.registration_id
        WHERE p.room_name = ?
      `).all(settings.room_name)
      : [];
    const onlineRegistrationIds = new Set(
      registeredViewers
        .filter(({ identity }) => participantIdentities.has(identity))
        .map(({ id }) => id),
    );
    const authorizedMembers = db.prepare(`
      SELECT id, first_name, last_name, status
      FROM registrations
      WHERE registration_kind = 'membership'
        AND activity_key = ?
        AND status IN ('pending', 'confirmed')
      ORDER BY last_name COLLATE NOCASE, first_name COLLATE NOCASE
    `).all(MEMBER_APP_ACTIVITY_KEY)
      .map((member) => ({
        firstName: member.first_name,
        lastName: member.last_name,
        status: member.status,
        connected: onlineRegistrationIds.has(member.id),
      }));
    const privateViewerCount = activeParticipants === null
      ? null
      : onlineRegistrationIds.size;

    response.json({
      liveKitConfigured,
      youtube: {
        actif: youtube.actif,
        url: youtube.url,
        videoId: youtube.videoId ?? "",
        visible: settings.youtube_visible === 1,
        viewerCount: youtube.actif
          ? await loadYouTubeViewerCount(youtube.videoId)
          : null,
      },
      privateLive: {
        actif: Boolean(settings.room_name),
        title: settings.title,
        resolution: settings.resolution,
        startedAt: settings.started_at,
        viewerCount: privateViewerCount,
        authorizedCount: authorizedMembers.length,
        authorizedMembers,
      },
    });
  });

  app.patch(
    "/api/admin/live/youtube-visibility",
    requireAdminPermission("live"),
    (request, response) => {
      const parsed = youtubeVisibilitySchema.safeParse(request.body);
      if (!parsed.success) {
        response.status(400).json({ message: "Visibilité YouTube invalide." });
        return;
      }
      db.prepare("UPDATE live_settings SET youtube_visible = ? WHERE id = 1")
        .run(parsed.data.visible ? 1 : 0);
      response.json({ success: true, visible: parsed.data.visible });
    },
  );

  app.post(
    "/api/admin/live/start",
    requireAdminPermission("live"),
    async (request, response) => {
      const parsed = liveStartSchema.safeParse(request.body);
      if (!parsed.success) {
        response.status(400).json({ message: "Titre ou qualité vidéo invalide." });
        return;
      }
      if (!liveKitRoomService) {
        response.status(503).json({
          message: "Le service LiveKit n’est pas encore configuré sur l’API.",
        });
        return;
      }
      const settings = db.prepare("SELECT room_name FROM live_settings WHERE id = 1").get();
      if (settings.room_name) {
        response.status(409).json({ message: "Un live EGC est déjà en cours." });
        return;
      }

      const roomName = `egc-live-${randomUUID()}`;
      try {
        await liveKitRoomService.createRoom({
          name: roomName,
          emptyTimeout: 300,
          departureTimeout: 30,
          maxParticipants: 2000,
          metadata: JSON.stringify({
            title: parsed.data.title,
            resolution: parsed.data.resolution,
          }),
        });
        const startedAt = new Date().toISOString();
        db.prepare(`
          UPDATE live_settings
          SET room_name = ?, title = ?, resolution = ?, started_by = ?, started_at = ?
          WHERE id = 1
        `).run(roomName, parsed.data.title, parsed.data.resolution, request.admin.id, startedAt);
        const token = await createLiveToken({
          identity: `host-${randomUUID()}`,
          name: "Équipe EGC",
          roomName,
          canPublish: true,
        });
        response.status(201).json({
          success: true,
          serverUrl: liveKitUrl,
          token,
          roomName,
          title: parsed.data.title,
          resolution: parsed.data.resolution,
          dimensions: LIVE_RESOLUTIONS[parsed.data.resolution],
        });
      } catch (error) {
        console.error("Unable to start private EGC live:", error.message);
        db.prepare(`
          UPDATE live_settings
          SET room_name = '', title = '', resolution = '', started_by = NULL, started_at = ''
          WHERE id = 1 AND room_name = ?
        `).run(roomName);
        response.status(502).json({ message: "Impossible de démarrer le live." });
      }
    },
  );

  app.post(
    "/api/admin/live/token",
    requireAdminPermission("live"),
    async (_request, response) => {
      if (!liveKitRoomService) {
        response.status(503).json({ message: "Le service LiveKit n’est pas configuré." });
        return;
      }
      const settings = db.prepare("SELECT room_name FROM live_settings WHERE id = 1").get();
      if (!settings.room_name) {
        response.status(409).json({ message: "Aucun live EGC n’est en cours." });
        return;
      }
      try {
        const token = await createLiveToken({
          identity: `host-${randomUUID()}`,
          name: "Équipe EGC",
          roomName: settings.room_name,
          canPublish: true,
        });
        response.json({ serverUrl: liveKitUrl, token, roomName: settings.room_name });
      } catch (error) {
        console.error("Unable to create private live publisher token:", error.message);
        response.status(502).json({ message: "Impossible de rejoindre le live." });
      }
    },
  );

  app.post(
    "/api/admin/live/stop",
    requireAdminPermission("live"),
    async (_request, response) => {
      const settings = db.prepare("SELECT room_name FROM live_settings WHERE id = 1").get();
      if (!settings.room_name) {
        response.json({ success: true, actif: false });
        return;
      }
      if (!liveKitRoomService) {
        response.status(503).json({ message: "Le service LiveKit n’est pas configuré." });
        return;
      }
      try {
        await liveKitRoomService.deleteRoom(settings.room_name);
        db.prepare(`
          UPDATE live_settings
          SET room_name = '', title = '', resolution = '', started_by = NULL, started_at = ''
          WHERE id = 1
        `).run();
        db.prepare("DELETE FROM live_participants WHERE room_name = ?").run(settings.room_name);
        response.json({ success: true, actif: false });
      } catch (error) {
        console.error("Unable to stop private EGC live:", error.message);
        response.status(502).json({ message: "Impossible d’arrêter le live." });
      }
    },
  );

  app.get("/api/admin/auth/me", (request, response) => {
    response.json({
      admin: {
        email: request.admin.email,
        role: request.admin.isOwner ? "super_admin" : "admin",
        isOwner: request.admin.isOwner,
        permissions: request.admin.permissions,
        mustChangePassword: request.admin.mustChangePassword,
      },
    });
  });

  app.post("/api/admin/auth/change-password", async (request, response) => {
    if (!request.admin.mustChangePassword) {
      response.status(400).json({ message: "Aucun changement de mot de passe obligatoire." });
      return;
    }

    const parsed = adminPasswordChangeSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        message: "Le nouveau mot de passe doit contenir au moins 14 caractères.",
      });
      return;
    }

    const storedAdmin = db.prepare(
      "SELECT password_hash FROM admins WHERE id = ?",
    ).get(request.adminId);
    if (!storedAdmin || !(await bcrypt.compare(parsed.data.currentPassword, storedAdmin.password_hash))) {
      response.status(400).json({ message: "Le mot de passe temporaire est incorrect." });
      return;
    }
    if (await bcrypt.compare(parsed.data.newPassword, storedAdmin.password_hash)) {
      response.status(400).json({
        message: "Choisissez un nouveau mot de passe différent du mot de passe temporaire.",
      });
      return;
    }

    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    db.prepare(`
      UPDATE admins
      SET password_hash = ?, must_change_password = 0
      WHERE id = ?
    `).run(passwordHash, request.adminId);
    response.json({
      admin: {
        email: request.admin.email,
        role: request.admin.isOwner ? "super_admin" : "admin",
        isOwner: request.admin.isOwner,
        permissions: request.admin.permissions,
        mustChangePassword: false,
      },
    });
  });

  app.get("/api/admin/administrators", (request, response) => {
    if (!request.admin.isOwner) {
      response.status(403).json({ message: "Seul le Super admin peut gérer les administrateurs." });
      return;
    }

    const administrators = db.prepare(`
      SELECT id, email, permissions_json, must_change_password, created_at AS createdAt
      FROM admins ORDER BY email COLLATE NOCASE
    `).all().map((administrator) => {
      const isOwner = administrator.email.toLowerCase() === ownerEmail;
      return {
        id: administrator.id,
        email: administrator.email,
        createdAt: administrator.createdAt,
        role: isOwner ? "super_admin" : "admin",
        isOwner,
        permissions: isOwner
          ? ADMIN_PERMISSION_KEYS
          : parseAdminPermissions(administrator.permissions_json),
        mustChangePassword: administrator.must_change_password === 1,
      };
    });
    response.json({ administrators });
  });

  app.post("/api/admin/administrators", async (request, response) => {
    if (!request.admin.isOwner) {
      response.status(403).json({ message: "Seul le Super admin peut gérer les administrateurs." });
      return;
    }

    const parsed = adminCreationSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        message: "Indiquez un e-mail valide, un mot de passe d’au moins 14 caractères et un ou deux onglets.",
      });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const result = db.prepare(`
      INSERT INTO admins (
        email, password_hash, role, permissions_json, must_change_password
      )
      VALUES (?, ?, 'admin', ?, 1)
      ON CONFLICT(email) DO NOTHING
    `).run(email, passwordHash, JSON.stringify(parsed.data.permissions));
    if (result.changes === 0) {
      response.status(409).json({ message: "Un compte administrateur utilise déjà cet e-mail." });
      return;
    }

    const administrator = db.prepare(`
      SELECT id, email, created_at AS createdAt FROM admins WHERE email = ?
    `).get(email);
    response.status(201).json({
      administrator: {
        ...administrator,
        role: "admin",
        isOwner: false,
        permissions: parsed.data.permissions,
        mustChangePassword: true,
      },
    });
  });

  app.patch("/api/admin/administrators/:id/permissions", (request, response) => {
    if (!request.admin.isOwner) {
      response.status(403).json({ message: "Seul le Super admin peut gérer les administrateurs." });
      return;
    }

    const id = Number(request.params.id);
    const parsed = adminPermissionsUpdateSchema.safeParse(request.body);
    if (!Number.isSafeInteger(id) || id < 1 || !parsed.success) {
      response.status(400).json({ message: "La configuration des accès est invalide." });
      return;
    }

    const administrator = db.prepare(
      "SELECT id, email, must_change_password FROM admins WHERE id = ?",
    ).get(id);
    if (!administrator) {
      response.status(404).json({ message: "Administrateur introuvable." });
      return;
    }
    if (administrator.email.toLowerCase() === ownerEmail) {
      response.status(400).json({ message: "Les accès du Super admin ne peuvent pas être limités." });
      return;
    }

    db.prepare("UPDATE admins SET permissions_json = ? WHERE id = ?")
      .run(JSON.stringify(parsed.data.permissions), id);
    response.json({
      administrator: {
        id: administrator.id,
        email: administrator.email,
        role: "admin",
        isOwner: false,
        permissions: parsed.data.permissions,
        mustChangePassword: administrator.must_change_password === 1,
      },
    });
  });

  app.delete("/api/admin/administrators/:id", (request, response) => {
    if (!request.admin.isOwner) {
      response.status(403).json({ message: "Seul le Super admin peut gérer les administrateurs." });
      return;
    }

    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
      response.status(400).json({ message: "L’identifiant administrateur est invalide." });
      return;
    }

    const administrator = db.prepare("SELECT id, email FROM admins WHERE id = ?").get(id);
    if (!administrator) {
      response.status(404).json({ message: "Administrateur introuvable." });
      return;
    }
    if (administrator.email.toLowerCase() === ownerEmail) {
      response.status(400).json({ message: "Le compte Super admin ne peut pas être supprimé." });
      return;
    }

    db.prepare("DELETE FROM admins WHERE id = ?").run(id);
    response.json({
      administrator: {
        id: administrator.id,
        email: administrator.email,
      },
    });
  });

  app.get("/api/admin/overview", requireAdminPermission("overview"), (request, response) => {
    const permissions = new Set(request.admin.permissions);
    const summary = getVisibleAdminSummary(db, permissions);
    const stats = [];
    const total = (counts) => Object.values(counts)
      .reduce((sum, count) => sum + Number(count || 0), 0);

    if (permissions.has("registrations")) {
      stats.push({
        key: "registrations",
        value: total(summary.registrations),
        pending: summary.registrations.pending ?? 0,
      });
    }
    if (permissions.has("members")) {
      stats.push({
        key: "members",
        value: total(summary.memberships),
        pending: summary.memberships.pending ?? 0,
      });
    }
    if (permissions.has("servants")) {
      stats.push({
        key: "servants",
        value: summary.servants.total,
        pending: 0,
        detail: `${Object.keys(summary.servants.roles).length} fonctions`,
      });
    }
    if (permissions.has("training")) {
      stats.push({
        key: "training",
        value: total(summary.training),
        pending: summary.training.in_progress ?? 0,
      });
    }
    if (permissions.has("donations")) {
      stats.push({
        key: "donations",
        value: summary.donations.total,
        pending: summary.donations.pending_provider,
      });
    }
    if (permissions.has("visits")) {
      const visitCounts = Object.fromEntries(db.prepare(`
        SELECT status, COUNT(*) AS total FROM visit_plans GROUP BY status
      `).all().map((row) => [row.status, row.total]));
      stats.push({
        key: "visits",
        value: total(visitCounts),
        pending: visitCounts.pending ?? 0,
      });
    }
    if (permissions.has("prayers")) {
      const prayerCounts = Object.fromEntries(db.prepare(`
        SELECT status, COUNT(*) AS total FROM prayer_requests GROUP BY status
      `).all().map((row) => [row.status, row.total]));
      stats.push({
        key: "prayers",
        value: total(prayerCounts),
        pending: prayerCounts.pending ?? 0,
      });
    }
    if (permissions.has("testimonies")) {
      const testimonyCounts = db.prepare(`
        SELECT COUNT(*) AS total, SUM(CASE WHEN published = 0 THEN 1 ELSE 0 END) AS pending
        FROM testimonies
      `).get();
      stats.push({
        key: "testimonies",
        value: testimonyCounts.total,
        pending: testimonyCounts.pending ?? 0,
      });
    }
    if (permissions.has("announcements")) {
      const announcementCounts = db.prepare(`
        SELECT COUNT(*) AS total, SUM(CASE WHEN published = 1 THEN 1 ELSE 0 END) AS published
        FROM announcements
      `).get();
      stats.push({
        key: "announcements",
        value: announcementCounts.total,
        pending: 0,
        detail: `${announcementCounts.published ?? 0} publiées`,
      });
    }

    response.json({ stats, summary });
  });

  app.get("/api/admin/prayers", requireAdminPermission("prayers"), (request, response) => {
    const pagination = paginationSchema.safeParse(request.query);
    if (!pagination.success) {
      response.status(400).json({ message: "Paramètres de pagination invalides." });
      return;
    }

    const { limit, page: requestedPage } = pagination.data;
    const total = db.prepare("SELECT COUNT(*) AS total FROM prayer_requests").get().total;
    const totalPages = Math.ceil(total / limit);
    const page = Math.min(requestedPage, Math.max(1, totalPages));
    const prayers = db.prepare(`
      SELECT id, name, phone, request, anonymous, status, created_at, updated_at
      FROM prayer_requests
      ORDER BY id DESC
      LIMIT ? OFFSET ?
    `).all(limit, (page - 1) * limit).map((prayer) => ({
      ...prayer,
      anonymous: Boolean(prayer.anonymous),
      name: prayer.anonymous ? "" : prayer.name,
      phone: prayer.anonymous ? "" : prayer.phone,
    }));
    const summary = Object.fromEntries(
      db.prepare(`
        SELECT status, COUNT(*) AS total
        FROM prayer_requests
        GROUP BY status
      `).all().map((row) => [row.status, row.total]),
    );
    response.json({
      prayers,
      summary,
      pagination: { page, limit, total, totalPages },
    });
  });

  app.patch("/api/admin/prayers/:id", requireAdminPermission("prayers"), (request, response) => {
    const id = Number(request.params.id);
    const parsed = prayerRequestStatusSchema.safeParse(request.body);
    if (!Number.isSafeInteger(id) || id < 1 || !parsed.success) {
      response.status(400).json({ message: "Mise à jour de la demande de prière invalide." });
      return;
    }
    const updated = db.prepare(`
      UPDATE prayer_requests
      SET status = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(parsed.data.status, id);
    if (updated.changes === 0) {
      response.status(404).json({ message: "Demande de prière introuvable." });
      return;
    }
    response.json({ success: true, id, status: parsed.data.status });
  });

  app.get("/api/admin/visit-plans", requireAdminPermission("visits"), (request, response) => {
    const pagination = paginationSchema.safeParse(request.query);
    if (!pagination.success) {
      response.status(400).json({ message: "Paramètres de pagination invalides." });
      return;
    }

    const { limit, page: requestedPage } = pagination.data;
    const total = db.prepare("SELECT COUNT(*) AS total FROM visit_plans").get().total;
    const totalPages = Math.ceil(total / limit);
    const page = Math.min(requestedPage, Math.max(1, totalPages));
    const visitPlans = db.prepare(`
      SELECT id, first_name, contact, visit_date, adults, children, first_visit, needs,
             status, created_at, updated_at
      FROM visit_plans
      ORDER BY
        CASE WHEN visit_date >= date('now') THEN 0 ELSE 1 END,
        CASE WHEN visit_date >= date('now') THEN visit_date END ASC,
        visit_date DESC,
        id DESC
      LIMIT ? OFFSET ?
    `).all(limit, (page - 1) * limit);
    response.json({
      visitPlans,
      pagination: { page, limit, total, totalPages },
    });
  });

  app.patch("/api/admin/visit-plans/:id", requireAdminPermission("visits"), (request, response) => {
    const id = Number(request.params.id);
    const parsed = z.object({ status: z.enum(["pending", "contacted"]) }).strict()
      .safeParse(request.body);
    if (!Number.isSafeInteger(id) || id < 1 || !parsed.success) {
      response.status(400).json({ message: "Mise à jour de la visite invalide." });
      return;
    }
    const updated = db.prepare(`
      UPDATE visit_plans
      SET status = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(parsed.data.status, id);
    if (updated.changes === 0) {
      response.status(404).json({ message: "Visite introuvable." });
      return;
    }
    response.json({ success: true, id, status: parsed.data.status });
  });

  app.get("/api/admin/testimonies", requireAdminPermission("testimonies"), (_request, response) => {
    const testimonies = db.prepare(`
      SELECT id, name, title, message, anonymous, published,
             audio_filename <> '' AS hasAudio,
             mailbox_token_hash <> '' AS hasMailbox,
             admin_reply AS adminReply, admin_reply_at AS adminReplyAt,
             created_at AS createdAt
      FROM testimonies
      ORDER BY id DESC
    `).all().map((testimony) => ({
      ...testimony,
      anonymous: Boolean(testimony.anonymous),
      published: Boolean(testimony.published),
      hasAudio: Boolean(testimony.hasAudio),
      hasMailbox: Boolean(testimony.hasMailbox),
    }));
    response.json({ testimonies });
  });

  app.patch("/api/admin/testimonies/:id", requireAdminPermission("testimonies"), (request, response) => {
    const id = Number(request.params.id);
    const parsed = testimonyPublicationSchema.safeParse(request.body);
    if (!Number.isSafeInteger(id) || id < 1 || !parsed.success) {
      response.status(400).json({ message: "La mise à jour du témoignage est invalide." });
      return;
    }
    const result = db.prepare(`
      UPDATE testimonies
      SET published = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(parsed.data.published ? 1 : 0, id);
    if (result.changes === 0) {
      response.status(404).json({ message: "Témoignage introuvable." });
      return;
    }
    response.json({ id, published: parsed.data.published });
  });

  app.post(
    "/api/admin/testimonies/:id/reply",
    requireAdminPermission("testimonies"),
    (request, response) => {
      const id = Number(request.params.id);
      const parsed = testimonyReplySchema.safeParse(request.body);
      if (!Number.isSafeInteger(id) || id < 1 || !parsed.success) {
        response.status(400).json({ message: "La réponse au témoignage est invalide." });
        return;
      }

      const testimony = db.prepare(
        "SELECT mailbox_token_hash FROM testimonies WHERE id = ?",
      ).get(id);
      if (!testimony) {
        response.status(404).json({ message: "Témoignage introuvable." });
        return;
      }
      if (!testimony.mailbox_token_hash) {
        response.status(409).json({
          message: "Cet expéditeur ne peut pas recevoir de courrier dans l’application.",
        });
        return;
      }

      const adminReplyAt = new Date().toISOString();
      db.prepare(`
        UPDATE testimonies
        SET admin_reply = ?, admin_reply_at = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(parsed.data.reply, adminReplyAt, id);
      response.json({ id, adminReply: parsed.data.reply, adminReplyAt });
    },
  );

  app.get(
    "/api/admin/testimonies/:id/audio",
    requireAdminPermission("testimonies"),
    (request, response, next) => {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
      response.status(404).json({ message: "Fichier audio introuvable." });
      return;
    }
    const testimony = db.prepare("SELECT audio_filename FROM testimonies WHERE id = ?").get(id);
    if (!testimony?.audio_filename) {
      response.status(404).json({ message: "Fichier audio introuvable." });
      return;
    }
    sendTestimonyAudio(testimony.audio_filename, response, next);
    },
  );

  app.get("/api/admin/annonces", requireAnnouncementManagementPermission, (request, response) => {
    db.prepare(`
      DELETE FROM announcements
      WHERE expires_at != '' AND julianday(expires_at) <= julianday('now')
    `).run();
    const announcementFilter = hasAdminPermission(request.admin, "announcements")
      ? ""
      : "WHERE type = 'Formation'";
    const announcements = db.prepare(`
      SELECT id, title, type, date, lieu, orateur,
             orateur_image AS orateurImage, freq, contenu, image, published,
             show_in_carousel AS showInCarousel,
             countdown_enabled AS countdownEnabled,
             direct_day AS directDay,
             direct_time AS directTime,
             expires_at AS expiresAt,
             created_at, updated_at
      FROM announcements ${announcementFilter} ORDER BY id DESC
    `).all().map((announcement) => ({
      ...announcement,
      published: Boolean(announcement.published),
      showInCarousel: Boolean(announcement.showInCarousel),
      countdownEnabled: Boolean(announcement.countdownEnabled),
    }));
    response.json(announcements);
  });

  app.post(
    "/api/admin/uploads",
    requireAnnouncementManagementPermission,
    express.raw({ type: () => true, limit: "5mb" }),
    async (request, response, next) => {
      try {
        const contentType = request.get("Content-Type")?.split(";")[0].trim().toLowerCase();
        const buffer = request.body;
        if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
          response.status(400).json({ message: "Sélectionnez une image à importer." });
          return;
        }

        let extension;
        if (
          contentType === "image/png" &&
          buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        ) {
          extension = "png";
        } else if (
          contentType === "image/jpeg" &&
          buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
        ) {
          extension = "jpg";
        } else if (
          contentType === "image/webp" &&
          buffer.toString("ascii", 0, 4) === "RIFF" &&
          buffer.toString("ascii", 8, 12) === "WEBP"
        ) {
          extension = "webp";
        } else {
          response.status(400).json({ message: "Formats acceptés : JPEG, PNG ou WebP valide." });
          return;
        }

        const filename = `${randomUUID()}.${extension}`;
        await mkdir(uploadDirectory, { recursive: true });
        await writeFile(join(uploadDirectory, filename), buffer, { flag: "wx" });
        response.status(201).json({ image: `/uploads/${filename}` });
      } catch (error) {
        next(error);
      }
    },
  );

  app.post("/api/admin/annonces", requireAnnouncementManagementPermission, (request, response) => {
    const parsed = announcementSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ message: "Les informations de l’annonce sont invalides." });
      return;
    }
    const announcement = parsed.data;
    if (!canManageAnnouncementType(request.admin, announcement.type)) {
      response.status(403).json({
        message: "Les administrateurs Formation peuvent publier uniquement des formations.",
      });
      return;
    }
    if (!hasCarouselCapacity(db, announcement)) {
      response.status(400).json({
        message: "Le carrousel ne peut pas contenir plus de 7 annonces publiées.",
      });
      return;
    }
    const result = db.prepare(`
      INSERT INTO announcements (
        title, type, date, lieu, orateur, orateur_image, freq, contenu, image,
        show_in_carousel, published, countdown_enabled, direct_day, direct_time, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      announcement.title,
      announcement.type,
      announcement.date,
      announcement.lieu,
      announcement.orateur,
      announcement.orateurImage,
      announcement.freq,
      announcement.contenu,
      announcement.image,
      announcement.showInCarousel ? 1 : 0,
      announcement.published ? 1 : 0,
      announcement.countdownEnabled ? 1 : 0,
      announcement.directDay,
      announcement.directTime,
      announcement.expiresAt,
    );
    response.status(201).json({ id: result.lastInsertRowid, ...announcement });
  });

  app.patch("/api/admin/annonces/:id", requireAnnouncementManagementPermission, (request, response) => {
    const id = Number(request.params.id);
    const parsed = announcementSchema.safeParse(request.body);
    if (!Number.isSafeInteger(id) || id < 1 || !parsed.success) {
      response.status(400).json({ message: "Les informations de l’annonce sont invalides." });
      return;
    }
    const announcement = parsed.data;
    const currentAnnouncement = db.prepare(
      "SELECT type FROM announcements WHERE id = ?",
    ).get(id);
    if (!currentAnnouncement) {
      response.status(404).json({ message: "Annonce introuvable." });
      return;
    }
    if (
      !canManageAnnouncementType(request.admin, currentAnnouncement.type) ||
      !canManageAnnouncementType(request.admin, announcement.type)
    ) {
      response.status(403).json({
        message: "Les administrateurs Formation peuvent gérer uniquement des formations.",
      });
      return;
    }
    if (!hasCarouselCapacity(db, announcement, id)) {
      response.status(400).json({
        message: "Le carrousel ne peut pas contenir plus de 7 annonces publiées.",
      });
      return;
    }
    const updated = db.prepare(`
      UPDATE announcements
      SET title = ?, type = ?, date = ?, lieu = ?, orateur = ?, orateur_image = ?,
          freq = ?, contenu = ?, image = ?, show_in_carousel = ?, published = ?,
          countdown_enabled = ?, direct_day = ?, direct_time = ?, expires_at = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      announcement.title,
      announcement.type,
      announcement.date,
      announcement.lieu,
      announcement.orateur,
      announcement.orateurImage,
      announcement.freq,
      announcement.contenu,
      announcement.image,
      announcement.showInCarousel ? 1 : 0,
      announcement.published ? 1 : 0,
      announcement.countdownEnabled ? 1 : 0,
      announcement.directDay,
      announcement.directTime,
      announcement.expiresAt,
      id,
    );
    if (updated.changes === 0) {
      response.status(404).json({ message: "Annonce introuvable." });
      return;
    }
    response.json({ id, ...announcement });
  });

  app.delete("/api/admin/annonces/:id", requireAnnouncementManagementPermission, (request, response) => {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
      response.status(400).json({ message: "Identifiant d’annonce invalide." });
      return;
    }
    const currentAnnouncement = db.prepare(
      "SELECT type FROM announcements WHERE id = ?",
    ).get(id);
    if (!currentAnnouncement) {
      response.status(404).json({ message: "Annonce introuvable." });
      return;
    }
    if (!canManageAnnouncementType(request.admin, currentAnnouncement.type)) {
      response.status(403).json({
        message: "Les administrateurs Formation peuvent supprimer uniquement des formations.",
      });
      return;
    }
    const deleted = db.prepare("DELETE FROM announcements WHERE id = ?").run(id);
    if (deleted.changes === 0) {
      response.status(404).json({ message: "Annonce introuvable." });
      return;
    }
    response.status(204).end();
  });

  app.post("/api/admin/members", requireAdminPermission("members"), (request, response) => {
    const parsed = adminMemberCreateSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({
        message: parsed.error.issues[0]?.message ?? "Les informations du membre sont invalides.",
      });
      return;
    }

    const value = parsed.data;
    const normalizedPhone = normalizePhone(value.phone);
    if (normalizedPhone.length < 8 || normalizedPhone.length > 12) {
      response.status(400).json({ message: "Numéro de téléphone invalide." });
      return;
    }
    const email = value.email?.trim().toLowerCase() ?? "";
    const creation = inTransaction(db, () => {
      const existingPhone = db.prepare(`
        SELECT id FROM registrations
        WHERE activity_key = ? AND normalized_phone = ?
      `).get(MEMBER_APP_ACTIVITY_KEY, normalizedPhone);
      if (existingPhone) return { conflict: "phone" };

      if (email) {
        const existingEmail = db.prepare(`
        SELECT id FROM registrations
        WHERE activity_key = ? AND email COLLATE NOCASE = ?
        `).get(MEMBER_APP_ACTIVITY_KEY, email);
        if (existingEmail) return { conflict: "email" };
      }

      const username = generateMemberUsername(db);
      const result = db.prepare(`
        INSERT INTO registrations (
          registration_kind, activity_key, activity_name, first_name, last_name,
          phone, normalized_phone, email, address, city, district, answers_json,
          status, member_username
        ) VALUES (
          'membership', ?, 'Accès à l’application EGC', ?, ?, ?, ?, ?, ?, ?, ?, '{}',
          'confirmed', ?
        )
      `).run(
        MEMBER_APP_ACTIVITY_KEY,
        value.firstName,
        value.lastName,
        value.phone,
        normalizedPhone,
        email || null,
        value.address,
        value.city,
        value.district,
        username,
      );
      return { id: Number(result.lastInsertRowid), username };
    });
    if (creation.conflict === "phone") {
      response.status(409).json({
        message: "Un compte membre utilise déjà ce numéro. Validez ou mettez à jour son dossier existant.",
      });
      return;
    }
    if (creation.conflict === "email") {
      response.status(409).json({ message: "Cette adresse e-mail est déjà associée à un compte membre." });
      return;
    }
    response.status(201).json({
      success: true,
      registration: {
        id: creation.id,
        firstName: value.firstName,
        lastName: value.lastName,
        status: "confirmed",
        username: creation.username,
      },
    });
  });

  app.post("/api/admin/messages", requireAdminPermission("members"), (request, response) => {
    const parsed = memberMessageSchema.safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ message: "Le courrier ou ses destinataires sont invalides." });
      return;
    }

    const { filter } = parsed.data;
    const conditions = [
      "activity_key = ?",
      "registration_kind = 'membership'",
    ];
    const values = [MEMBER_APP_ACTIVITY_KEY];
    if (filter.type === "servants") {
      conditions.push("church_role <> '' AND church_role_status IN ('', 'approved')");
    } else if (filter.type === "function") {
      conditions.push("church_role = ? AND church_role_status IN ('', 'approved')");
      values.push(filter.value);
    } else if (filter.type === "status") {
      conditions.push("status = ?");
      values.push(filter.value);
    }
    const recipients = db.prepare(`
      SELECT id FROM registrations
      WHERE ${conditions.join(" AND ")}
      ORDER BY id
    `).all(...values);
    if (recipients.length === 0) {
      response.status(409).json({ message: "Aucun membre ne correspond à ce filtre." });
      return;
    }

    const messageId = inTransaction(db, () => {
      const message = db.prepare(`
        INSERT INTO member_messages (title, body, audience_json, created_by)
        VALUES (?, ?, ?, ?)
      `).run(
        parsed.data.title,
        parsed.data.body,
        JSON.stringify(filter),
        request.admin.id,
      );
      const insertRecipient = db.prepare(`
        INSERT INTO member_message_recipients (message_id, member_id)
        VALUES (?, ?)
      `);
      for (const recipient of recipients) {
        insertRecipient.run(message.lastInsertRowid, recipient.id);
      }
      return Number(message.lastInsertRowid);
    });
    response.status(201).json({
      success: true,
      id: messageId,
      recipientCount: recipients.length,
    });
  });

  app.delete("/api/admin/members/:id", requireAdminPermission("members"), async (request, response, next) => {
    const memberId = Number(request.params.id);
    if (!Number.isSafeInteger(memberId) || memberId < 1) {
      response.status(400).json({ message: "Identifiant de membre invalide." });
      return;
    }
    try {
      const deleted = inTransaction(db, () => {
        const member = db.prepare(`
          SELECT id, profile_photo_filename
          FROM registrations
          WHERE id = ? AND activity_key = ? AND registration_kind = 'membership'
        `).get(memberId, MEMBER_APP_ACTIVITY_KEY);
        if (!member) return null;

        const photos = new Set(
          [
            member.profile_photo_filename,
            ...db.prepare(`
              SELECT profile_photo_filename
              FROM registrations
              WHERE member_id = ? AND profile_photo_filename <> ''
            `).all(memberId).map((row) => row.profile_photo_filename),
          ].filter(Boolean),
        );
        const audioFiles = db.prepare(`
          SELECT audio_filename
          FROM testimonies
          WHERE member_id = ? AND audio_filename <> ''
        `).all(memberId).map((row) => row.audio_filename);

        db.prepare(`
          DELETE FROM idempotency_requests
          WHERE request_type = 'donation'
            AND resource_id IN (
              SELECT id FROM donation_intents WHERE member_id = ?
            )
        `).run(memberId);
        db.prepare(`
          DELETE FROM idempotency_requests
          WHERE request_type = 'registration'
            AND resource_id IN (
              SELECT id FROM registrations WHERE member_id = ?
            )
        `).run(memberId);
        db.prepare("DELETE FROM registrations WHERE member_id = ?").run(memberId);
        db.prepare("DELETE FROM prayer_requests WHERE member_id = ?").run(memberId);
        db.prepare("DELETE FROM testimonies WHERE member_id = ?").run(memberId);
        db.prepare("DELETE FROM donation_intents WHERE member_id = ?").run(memberId);
        db.prepare("DELETE FROM visit_plans WHERE member_id = ?").run(memberId);
        db.prepare("DELETE FROM member_app_data WHERE member_id = ?").run(memberId);
        db.prepare(`
          DELETE FROM registrations
          WHERE id = ? AND activity_key = ? AND registration_kind = 'membership'
        `).run(memberId, MEMBER_APP_ACTIVITY_KEY);
        return { photos: [...photos], audioFiles };
      });
      if (!deleted) {
        response.status(404).json({ message: "Compte membre introuvable." });
        return;
      }

      let cleanupWarnings = 0;
      for (const filename of deleted.photos) {
        if (!/^[0-9a-f-]+\.(jpg|png|webp)$/i.test(filename)) continue;
        try {
          await removeProfilePhoto(filename);
        } catch (error) {
          cleanupWarnings++;
          console.error("Unable to remove a deleted member profile photo:", error);
        }
      }
      for (const filename of deleted.audioFiles) {
        if (!/^[0-9a-f-]+\.(webm|ogg|m4a|wav|mp3)$/i.test(filename)) continue;
        try {
          await unlink(join(testimonyAudioDirectory, filename));
        } catch (error) {
          if (error.code !== "ENOENT") {
            cleanupWarnings++;
            console.error("Unable to remove deleted member testimony audio:", error);
          }
        }
      }
      response.json({ success: true, cleanupWarnings });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/admin/registrations", authorizeRegistrationRead, (request, response) => {
    const status = request.query.status;
    if (status && !["pending", "confirmed", "rejected"].includes(status)) {
      response.status(400).json({ message: "Filtre de statut invalide." });
      return;
    }
    const registrationKind = request.query.registrationKind ?? "membership";
    if (registrationKind && !["membership", "formation"].includes(registrationKind)) {
      response.status(400).json({ message: "Filtre de type d’inscription invalide." });
      return;
    }
    const hasRole = request.query.hasRole;
    if (hasRole !== undefined && !["true", "false"].includes(hasRole)) {
      response.status(400).json({ message: "Filtre de fonction invalide." });
      return;
    }
    const includePendingRoleRequests = request.query.includePendingRoleRequests;
    if (
      includePendingRoleRequests !== undefined &&
      !["true", "false"].includes(includePendingRoleRequests)
    ) {
      response.status(400).json({ message: "Filtre des demandes de fonction invalide." });
      return;
    }
    if (
      includePendingRoleRequests === "true" &&
      (hasRole !== "true" || registrationKind !== "membership")
    ) {
      response.status(400).json({
        message: "Les demandes de fonction concernent uniquement le répertoire des serviteurs.",
      });
      return;
    }
    const trainingStatus = request.query.trainingStatus;
    if (trainingStatus && !["in_progress", "passed", "failed"].includes(trainingStatus)) {
      response.status(400).json({ message: "Filtre de résultat de formation invalide." });
      return;
    }
    if (trainingStatus && registrationKind !== "formation") {
      response.status(400).json({ message: "Le résultat concerne uniquement les formations." });
      return;
    }
    const baptism = request.query.baptism;
    if (baptism && !["baptized", "not_baptized", "unspecified"].includes(baptism)) {
      response.status(400).json({ message: "Filtre de baptême invalide." });
      return;
    }
    if (baptism && registrationKind !== "membership") {
      response.status(400).json({ message: "Le filtre de baptême concerne uniquement les membres." });
      return;
    }
    const churchStatus = typeof request.query.churchStatus === "string"
      ? request.query.churchStatus.trim().slice(0, 80)
      : "";
    const churchRole = typeof request.query.churchRole === "string"
      ? request.query.churchRole.trim().slice(0, 120)
      : "";

    const pagination = paginationSchema.safeParse(request.query);
    if (!pagination.success) {
      response.status(400).json({ message: "Paramètres de pagination invalides." });
      return;
    }

    const { limit } = pagination.data;
    const filters = [];
    const values = [];
    if (status) {
      filters.push("status = ?");
      values.push(status);
    }
    if (registrationKind) {
      filters.push("registration_kind = ?");
      values.push(registrationKind);
    }
    if (hasRole === "true") {
      filters.push("church_role <> '' AND church_role_status <> 'rejected'");
      if (includePendingRoleRequests !== "true") {
        filters.push("church_role_status <> 'pending'");
      }
      if (!status) {
        filters.push("status = 'confirmed'");
      }
    }
    if (hasRole === "false") filters.push("church_role = ''");
    if (churchStatus) {
      filters.push("church_status = ?");
      values.push(churchStatus);
    }
    if (churchRole) {
      filters.push("church_role = ?");
      values.push(churchRole);
    }
    if (trainingStatus) {
      filters.push("training_status = ?");
      values.push(trainingStatus);
    }
    if (baptism === "baptized") {
      filters.push(`${baptismAnswerSql} IN ('oui', 'yes', 'true', '1')`);
    } else if (baptism === "not_baptized") {
      filters.push(`${baptismAnswerSql} IN ('non', 'no', 'false', '0')`);
    } else if (baptism === "unspecified") {
      filters.push(`${baptismAnswerSql} NOT IN ('oui', 'yes', 'true', '1', 'non', 'no', 'false', '0')`);
    }
    const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
    const total = db.prepare(`SELECT COUNT(*) AS total FROM registrations ${where}`).get(...values).total;
    const totalPages = Math.ceil(total / limit);
    const page = Math.min(pagination.data.page, Math.max(1, totalPages));
    const offset = (page - 1) * limit;
    const query = db.prepare(`
        SELECT id, registration_kind, activity_name, first_name, last_name, phone,
               email, address, city, district, church_status, church_role,
               church_role_status,
               activity_key, member_username,
               last_seen_at,
               CASE WHEN last_seen_at <> ''
                     AND datetime(last_seen_at) >= datetime('now', '-2 minutes')
                 THEN 1 ELSE 0 END AS is_online,
               profile_photo_filename <> '' AS has_profile_photo,
               CASE WHEN json_valid(answers_json)
                 THEN CAST(json_extract(answers_json, '$.telephone2') AS TEXT)
                 ELSE ''
               END AS secondary_phone,
               CASE WHEN json_valid(answers_json)
                 THEN CAST(json_extract(answers_json, '$.naissance') AS TEXT)
                 ELSE ''
               END AS birth_date,
               CASE WHEN json_valid(answers_json)
                 THEN CAST(json_extract(answers_json, '$.bapteme') AS TEXT)
                 ELSE ''
               END AS baptism,
               training_status,
               CASE WHEN registration_kind = 'formation' AND cancelled_at <> ''
                 THEN 'cancelled' ELSE status END AS status,
               created_at, updated_at
        FROM registrations ${where} ORDER BY id DESC LIMIT ? OFFSET ?
      `).all(...values, limit, offset);
    response.json({
      registrations: query,
      summary: getVisibleAdminSummary(db, new Set(request.admin.permissions)),
      pagination: { page, limit, total, totalPages },
    });
  });

  app.get("/api/admin/registrations/:id/photo", authorizeRegistrationPhoto, (request, response, next) => {
    const registration = db.prepare(`
      SELECT profile_photo_filename FROM registrations WHERE id = ?
    `).get(Number(request.params.id));
    if (!registration?.profile_photo_filename) {
      response.status(404).json({ message: "Photo de profil introuvable." });
      return;
    }
    sendProfilePhoto(registration.profile_photo_filename, response, next);
  });

  app.patch("/api/admin/registrations/:id", authorizeRegistrationUpdate, (request, response) => {
    const id = Number(request.params.id);
    const parsed = churchProfileSchema.safeParse(request.body);
    if (!Number.isSafeInteger(id) || id < 1 || !parsed.success) {
      response.status(400).json({ message: "Demande de mise à jour invalide." });
      return;
    }

    const churchRoleDecisionOnly = parsed.data.churchRoleStatus !== undefined;
    if (
      churchRoleDecisionOnly &&
      Object.entries(parsed.data).some(
        ([key, value]) => key !== "churchRoleStatus" && value !== undefined,
      )
    ) {
      response.status(400).json({
        message: "La décision sur la fonction doit être envoyée séparément.",
      });
      return;
    }

    if (churchRoleDecisionOnly) {
      const current = db.prepare(`
        SELECT registration_kind, church_role, church_role_status
        FROM registrations WHERE id = ?
      `).get(id);
      if (!current) {
        response.status(404).json({ message: "Inscription introuvable." });
        return;
      }
      if (current.registration_kind !== "membership" || !current.church_role) {
        response.status(400).json({
          message: "Cette fiche ne contient pas de demande de fonction.",
        });
        return;
      }
      if (current.church_role_status !== "pending") {
        response.status(409).json({
          message: "Cette demande de fonction a déjà été traitée.",
        });
        return;
      }
    }

    const fields = [];
    const values = [];
    const statusOnly = parsed.data.status !== undefined
      && parsed.data.churchStatus === undefined
      && parsed.data.churchRole === undefined
      && parsed.data.churchRoleStatus === undefined
      && parsed.data.trainingStatus === undefined;
    if (parsed.data.status) {
      fields.push("status = ?");
      values.push(parsed.data.status);
    }
    if (parsed.data.churchStatus !== undefined) {
      fields.push("church_status = ?");
      values.push(parsed.data.churchStatus);
    }
    if (parsed.data.churchRole !== undefined) {
      fields.push("church_role = ?");
      values.push(parsed.data.churchRole);
      fields.push("church_role_status = ?");
      values.push(parsed.data.churchRole ? "approved" : "");
      fields.push(
        "church_status = CASE WHEN ? <> '' THEN 'En service' " +
        "WHEN church_status = 'En service' THEN '' ELSE church_status END",
      );
      values.push(parsed.data.churchRole);
    }
    if (churchRoleDecisionOnly) {
      fields.push("church_role_status = ?");
      values.push(parsed.data.churchRoleStatus);
      if (parsed.data.churchRoleStatus === "approved") {
        fields.push("church_status = 'En service'");
      } else {
        fields.push(
          "church_status = CASE WHEN church_status = 'En service' THEN '' ELSE church_status END",
        );
      }
    }
    if (parsed.data.trainingStatus !== undefined) {
      if (parsed.data.status !== undefined) {
        response.status(400).json({ message: "Le résultat de formation se met à jour séparément." });
        return;
      }
      const current = db.prepare("SELECT registration_kind, status FROM registrations WHERE id = ?").get(id);
      if (!current) {
        response.status(404).json({ message: "Inscription introuvable." });
        return;
      }
      if (current.registration_kind !== "formation") {
        response.status(400).json({ message: "Le résultat concerne uniquement les formations." });
        return;
      }
      if (current.status !== "confirmed") {
        response.status(409).json({ message: "Validez d’abord l’inscription à la formation." });
        return;
      }
      fields.push("training_status = ?");
      values.push(parsed.data.trainingStatus);
    }
    const trainingStatusOnly = parsed.data.trainingStatus !== undefined
      && parsed.data.status === undefined
      && parsed.data.churchStatus === undefined
      && parsed.data.churchRole === undefined
      && parsed.data.churchRoleStatus === undefined;
    if (!fields.length) {
      response.status(400).json({ message: "Aucune modification fournie." });
      return;
    }
    fields.push("updated_at = CURRENT_TIMESTAMP");
    values.push(id);
    const updated = db.prepare(`
      UPDATE registrations SET ${fields.join(", ")}
      WHERE id = ?${statusOnly
        ? "         AND (registration_kind = 'membership' OR (status = 'pending' AND cancelled_at = ''))"
        : churchRoleDecisionOnly
          ? " AND registration_kind = 'membership' AND church_role_status = 'pending' AND church_role <> ''"
        : trainingStatusOnly
          ? " AND registration_kind = 'formation' AND status = 'confirmed'"
          : ""}
    `).run(...values);
    if (updated.changes === 0) {
      const current = db.prepare(
        "SELECT id, status, registration_kind, cancelled_at FROM registrations WHERE id = ?",
      ).get(id);
      if (!current) {
        response.status(404).json({ message: "Inscription introuvable." });
        return;
      }
      if (statusOnly && (
        current.registration_kind !== "membership" &&
        (current.status !== "pending" || current.cancelled_at)
      )) {
        response.status(409).json({ message: "Cette inscription a déjà été traitée." });
        return;
      }
      if (trainingStatusOnly && (
        current.registration_kind !== "formation" || current.status !== "confirmed"
      )) {
        response.status(409).json({ message: "L’inscription à la formation a changé de statut." });
        return;
      }
      if (churchRoleDecisionOnly) {
        response.status(409).json({
          message: "Cette demande de fonction a déjà été traitée.",
        });
        return;
      }
    }
    response.json({ success: true, id, ...parsed.data });
  });

  app.get("/api/admin/donations", requireAdminPermission("donations"), (request, response) => {
    const pagination = paginationSchema.safeParse(request.query);
    if (!pagination.success) {
      response.status(400).json({ message: "Paramètres de pagination invalides." });
      return;
    }

    const total = db.prepare("SELECT COUNT(*) AS total FROM donation_intents").get().total;
    const totalPages = Math.ceil(total / pagination.data.limit);
    const page = Math.min(pagination.data.page, Math.max(1, totalPages));
    const offset = (page - 1) * pagination.data.limit;
    const donations = db.prepare(`
      SELECT id, full_name, phone, amount_xaf, operator, status, created_at, updated_at
      FROM donation_intents ORDER BY id DESC LIMIT ? OFFSET ?
    `).all(pagination.data.limit, offset);
    response.json({
      donations,
      summary: getVisibleAdminSummary(db, new Set(request.admin.permissions)),
      pagination: {
        page,
        limit: pagination.data.limit,
        total,
        totalPages,
      },
    });
  });

  app.use((error, _request, response, _next) => {
    if (error?.type === "entity.parse.failed") {
      response.status(400).json({ message: "Corps JSON invalide." });
      return;
    }
    if (error?.type === "entity.too.large") {
      response.status(413).json({ message: "La requête dépasse la limite autorisée." });
      return;
    }
    if (error?.code === "SQLITE_CONSTRAINT_UNIQUE") {
      response.status(409).json({ message: "Une demande équivalente existe déjà." });
      return;
    }
    console.error("API request failed:", error?.message ?? "Unknown error");
    response.status(500).json({ message: "Erreur interne du serveur." });
  });

  return { app, db };
}
