import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

export function openDatabase(databasePath) {
  const resolvedPath = resolve(databasePath);
  mkdirSync(dirname(resolvedPath), { recursive: true });

  const db = new DatabaseSync(resolvedPath);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role = 'admin'),
      permissions_json TEXT NOT NULL DEFAULT '[]',
      must_change_password INTEGER NOT NULL DEFAULT 0 CHECK (must_change_password IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS live_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      youtube_visible INTEGER NOT NULL DEFAULT 1 CHECK (youtube_visible IN (0, 1)),
      room_name TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL DEFAULT '',
      resolution TEXT NOT NULL DEFAULT '',
      started_by INTEGER,
      started_at TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (started_by) REFERENCES admins(id) ON DELETE SET NULL
    );
    INSERT OR IGNORE INTO live_settings (id) VALUES (1);

    CREATE TABLE IF NOT EXISTS live_participants (
      identity TEXT PRIMARY KEY,
      registration_id INTEGER NOT NULL,
      room_name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (registration_id) REFERENCES registrations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS registrations (
      id INTEGER PRIMARY KEY,
      registration_kind TEXT NOT NULL CHECK (registration_kind IN ('membership', 'formation')),
      activity_key TEXT NOT NULL,
      activity_name TEXT NOT NULL,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      normalized_phone TEXT NOT NULL,
      email TEXT,
      address TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      district TEXT NOT NULL DEFAULT '',
      answers_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'confirmed', 'rejected')),
      church_status TEXT NOT NULL DEFAULT '',
      church_role TEXT NOT NULL DEFAULT '',
      church_role_status TEXT NOT NULL DEFAULT ''
        CHECK (church_role_status IN ('', 'pending', 'approved', 'rejected')),
      training_status TEXT NOT NULL DEFAULT ''
        CHECK (training_status IN ('', 'in_progress', 'passed', 'failed')),
      formation_status_token_hash TEXT NOT NULL DEFAULT '',
      cancelled_at TEXT NOT NULL DEFAULT '',
      member_username TEXT NOT NULL DEFAULT '',
      profile_photo_filename TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      last_seen_at TEXT NOT NULL DEFAULT '',
      UNIQUE (activity_key, normalized_phone)
    );

    CREATE TABLE IF NOT EXISTS donation_intents (
      id INTEGER PRIMARY KEY,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      normalized_phone TEXT NOT NULL,
      amount_xaf INTEGER NOT NULL CHECK (amount_xaf >= 100),
      operator TEXT NOT NULL CHECK (operator IN (
        'MTN Mobile Money', 'Airtel Money', 'Visa / Mastercard', 'PayPal'
      )),
      status TEXT NOT NULL DEFAULT 'pending_provider'
        CHECK (status IN ('pending_provider', 'pending', 'succeeded', 'failed')),
      provider_reference TEXT UNIQUE,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS visit_plans (
      id INTEGER PRIMARY KEY,
      first_name TEXT NOT NULL,
      contact TEXT NOT NULL,
      visit_date TEXT NOT NULL,
      adults INTEGER NOT NULL CHECK (adults BETWEEN 1 AND 12),
      children INTEGER NOT NULL CHECK (children BETWEEN 0 AND 12),
      first_visit INTEGER NOT NULL DEFAULT 1 CHECK (first_visit IN (0, 1)),
      needs TEXT NOT NULL DEFAULT '',
      consent INTEGER NOT NULL CHECK (consent = 1),
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'contacted')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS idempotency_requests (
      idempotency_key TEXT PRIMARY KEY,
      request_type TEXT NOT NULL CHECK (request_type IN ('registration', 'donation')),
      request_hash TEXT NOT NULL,
      resource_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS registrations_status_id
      ON registrations(status, id DESC);
    CREATE INDEX IF NOT EXISTS registrations_kind_id
      ON registrations(registration_kind, id DESC);
    CREATE INDEX IF NOT EXISTS donations_status_id
      ON donation_intents(status, id DESC);
    CREATE INDEX IF NOT EXISTS visit_plans_date_id
      ON visit_plans(visit_date, id DESC);

    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY,
      title TEXT NOT NULL,
      type TEXT NOT NULL,
      date TEXT NOT NULL DEFAULT '',
      lieu TEXT NOT NULL DEFAULT '',
      orateur TEXT NOT NULL DEFAULT '',
      orateur_image TEXT NOT NULL DEFAULT '',
      freq TEXT NOT NULL DEFAULT '',
      contenu TEXT NOT NULL,
      image TEXT NOT NULL DEFAULT '',
      published INTEGER NOT NULL DEFAULT 1 CHECK (published IN (0, 1)),
      countdown_enabled INTEGER NOT NULL DEFAULT 0 CHECK (countdown_enabled IN (0, 1)),
      direct_day TEXT NOT NULL DEFAULT '',
      direct_time TEXT NOT NULL DEFAULT '',
      expires_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS prayer_requests (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      request TEXT NOT NULL,
      anonymous INTEGER NOT NULL DEFAULT 0 CHECK (anonymous IN (0, 1)),
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'in_progress', 'completed')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS testimonies (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      consent INTEGER NOT NULL DEFAULT 0 CHECK (consent IN (0, 1)),
      anonymous INTEGER NOT NULL DEFAULT 0 CHECK (anonymous IN (0, 1)),
      audio_filename TEXT NOT NULL DEFAULT '',
      mailbox_token_hash TEXT NOT NULL DEFAULT '',
      admin_reply TEXT NOT NULL DEFAULT '',
      admin_reply_at TEXT NOT NULL DEFAULT '',
      published INTEGER NOT NULL DEFAULT 0 CHECK (published IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS impact_groups (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      area TEXT NOT NULL,
      leader TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      schedule TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const adminColumns = new Set(
    db.prepare("PRAGMA table_info(admins)").all().map((column) => column.name),
  );
  if (!adminColumns.has("permissions_json")) {
    db.exec(`
      ALTER TABLE admins
      ADD COLUMN permissions_json TEXT NOT NULL DEFAULT '[]'
    `);
  }
  if (!adminColumns.has("must_change_password")) {
    db.exec(`
      ALTER TABLE admins
      ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0
        CHECK (must_change_password IN (0, 1))
    `);
  }

  const donationTableSql = db.prepare(`
    SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'donation_intents'
  `).get()?.sql ?? "";
  if (!donationTableSql.includes("'Visa / Mastercard'") || !donationTableSql.includes("'PayPal'")) {
    db.exec(`
      BEGIN IMMEDIATE;
      DROP INDEX IF EXISTS donations_status_id;
      ALTER TABLE donation_intents RENAME TO donation_intents_legacy;
      CREATE TABLE donation_intents (
        id INTEGER PRIMARY KEY,
        full_name TEXT NOT NULL,
        phone TEXT NOT NULL,
        normalized_phone TEXT NOT NULL,
        amount_xaf INTEGER NOT NULL CHECK (amount_xaf >= 100),
        operator TEXT NOT NULL CHECK (operator IN (
          'MTN Mobile Money', 'Airtel Money', 'Visa / Mastercard', 'PayPal'
        )),
        status TEXT NOT NULL DEFAULT 'pending_provider'
          CHECK (status IN ('pending_provider', 'pending', 'succeeded', 'failed')),
        provider_reference TEXT UNIQUE,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      INSERT INTO donation_intents (
        id, full_name, phone, normalized_phone, amount_xaf, operator,
        status, provider_reference, created_at, updated_at
      )
      SELECT id, full_name, phone, normalized_phone, amount_xaf, operator,
             status, provider_reference, created_at, updated_at
      FROM donation_intents_legacy;
      DROP TABLE donation_intents_legacy;
      CREATE INDEX donations_status_id ON donation_intents(status, id DESC);
      COMMIT;
    `);
  }

  const announcementColumns = new Set(
    db.prepare("PRAGMA table_info(announcements)").all().map((column) => column.name),
  );
  if (!announcementColumns.has("orateur")) {
    db.exec("ALTER TABLE announcements ADD COLUMN orateur TEXT NOT NULL DEFAULT ''");
  }
  if (!announcementColumns.has("orateur_image")) {
    db.exec("ALTER TABLE announcements ADD COLUMN orateur_image TEXT NOT NULL DEFAULT ''");
  }
  if (!announcementColumns.has("show_in_carousel")) {
    db.exec(`
      ALTER TABLE announcements
      ADD COLUMN show_in_carousel INTEGER NOT NULL DEFAULT 1
      CHECK (show_in_carousel IN (0, 1))
    `);
  }
  if (!announcementColumns.has("countdown_enabled")) {
    db.exec(`
      ALTER TABLE announcements
      ADD COLUMN countdown_enabled INTEGER NOT NULL DEFAULT 0
      CHECK (countdown_enabled IN (0, 1))
    `);
  }
  if (!announcementColumns.has("direct_day")) {
    db.exec("ALTER TABLE announcements ADD COLUMN direct_day TEXT NOT NULL DEFAULT ''");
  }
  if (!announcementColumns.has("direct_time")) {
    db.exec("ALTER TABLE announcements ADD COLUMN direct_time TEXT NOT NULL DEFAULT ''");
  }
  if (!announcementColumns.has("expires_at")) {
    db.exec("ALTER TABLE announcements ADD COLUMN expires_at TEXT NOT NULL DEFAULT ''");
  }

  const registrationColumns = new Set(
    db.prepare("PRAGMA table_info(registrations)").all().map((column) => column.name),
  );
  for (const column of ["address", "city", "district"]) {
    if (!registrationColumns.has(column)) {
      db.exec(`ALTER TABLE registrations ADD COLUMN ${column} TEXT NOT NULL DEFAULT ''`);
    }
  }
  for (const column of ["church_status", "church_role"]) {
    if (!registrationColumns.has(column)) {
      db.exec(`ALTER TABLE registrations ADD COLUMN ${column} TEXT NOT NULL DEFAULT ''`);
    }
  }
  if (!registrationColumns.has("church_role_status")) {
    db.exec(`
      ALTER TABLE registrations ADD COLUMN church_role_status TEXT NOT NULL DEFAULT ''
      CHECK (church_role_status IN ('', 'pending', 'approved', 'rejected'))
    `);
    db.exec(`
      UPDATE registrations
      SET church_role_status = 'approved'
      WHERE church_role <> ''
    `);
  }
  if (!registrationColumns.has("training_status")) {
    db.exec(`
      ALTER TABLE registrations ADD COLUMN training_status TEXT NOT NULL DEFAULT ''
      CHECK (training_status IN ('', 'in_progress', 'passed', 'failed'))
    `);
  }
  if (!registrationColumns.has("formation_status_token_hash")) {
    db.exec(`
      ALTER TABLE registrations
      ADD COLUMN formation_status_token_hash TEXT NOT NULL DEFAULT ''
    `);
  }
  if (!registrationColumns.has("cancelled_at")) {
    db.exec(`
      ALTER TABLE registrations ADD COLUMN cancelled_at TEXT NOT NULL DEFAULT ''
    `);
  }
  if (!registrationColumns.has("password_hash")) {
    db.exec("ALTER TABLE registrations ADD COLUMN password_hash TEXT NOT NULL DEFAULT ''");
  }
  if (!registrationColumns.has("member_username")) {
    db.exec("ALTER TABLE registrations ADD COLUMN member_username TEXT NOT NULL DEFAULT ''");
  }
  if (!registrationColumns.has("profile_photo_filename")) {
    db.exec("ALTER TABLE registrations ADD COLUMN profile_photo_filename TEXT NOT NULL DEFAULT ''");
  }
  if (!registrationColumns.has("last_seen_at")) {
    db.exec("ALTER TABLE registrations ADD COLUMN last_seen_at TEXT NOT NULL DEFAULT ''");
  }
  db.prepare(`
    UPDATE registrations
    SET activity_key = 'membership:egc-mobile',
        activity_name = 'Accès à l’application EGC'
    WHERE registration_kind = 'membership'
      AND activity_key = 'membership:eglise'
      AND password_hash <> ''
  `).run();

  const testimonyColumns = new Set(
    db.prepare("PRAGMA table_info(testimonies)").all().map((column) => column.name),
  );
  if (!testimonyColumns.has("anonymous")) {
    db.exec(`
      ALTER TABLE testimonies ADD COLUMN anonymous INTEGER NOT NULL DEFAULT 0
      CHECK (anonymous IN (0, 1))
    `);
  }
  if (!testimonyColumns.has("audio_filename")) {
    db.exec("ALTER TABLE testimonies ADD COLUMN audio_filename TEXT NOT NULL DEFAULT ''");
  }
  for (const column of ["mailbox_token_hash", "admin_reply", "admin_reply_at"]) {
    if (!testimonyColumns.has(column)) {
      db.exec(`ALTER TABLE testimonies ADD COLUMN ${column} TEXT NOT NULL DEFAULT ''`);
    }
  }
  for (const table of [
    "registrations",
    "prayer_requests",
    "testimonies",
    "donation_intents",
    "visit_plans",
  ]) {
    const columns = new Set(
      db.prepare(`PRAGMA table_info(${table})`).all().map((column) => column.name),
    );
    if (!columns.has("member_id")) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN member_id INTEGER REFERENCES registrations(id) ON DELETE SET NULL`);
    }
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS member_app_data (
      member_id INTEGER NOT NULL,
      data_key TEXT NOT NULL,
      value_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (member_id, data_key),
      FOREIGN KEY (member_id) REFERENCES registrations(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS member_messages (
      id INTEGER PRIMARY KEY,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      audience_json TEXT NOT NULL,
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by) REFERENCES admins(id) ON DELETE SET NULL
    );
    CREATE TABLE IF NOT EXISTS member_message_recipients (
      message_id INTEGER NOT NULL,
      member_id INTEGER NOT NULL,
      read_at TEXT NOT NULL DEFAULT '',
      PRIMARY KEY (message_id, member_id),
      FOREIGN KEY (message_id) REFERENCES member_messages(id) ON DELETE CASCADE,
      FOREIGN KEY (member_id) REFERENCES registrations(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS registrations_member_id
      ON registrations(member_id, id DESC);
    CREATE INDEX IF NOT EXISTS registrations_last_seen_at
      ON registrations(last_seen_at DESC)
      WHERE last_seen_at <> '';
    CREATE INDEX IF NOT EXISTS member_message_recipients_member
      ON member_message_recipients(member_id, message_id DESC);
    CREATE INDEX IF NOT EXISTS prayer_requests_member_id
      ON prayer_requests(member_id, id DESC);
    CREATE INDEX IF NOT EXISTS testimonies_member_id
      ON testimonies(member_id, id DESC);
    CREATE INDEX IF NOT EXISTS donations_member_id
      ON donation_intents(member_id, id DESC);
    CREATE INDEX IF NOT EXISTS visit_plans_member_id
      ON visit_plans(member_id, id DESC);
  `);
  db.prepare(`
    UPDATE registrations
    SET member_id = (
      SELECT member.id
      FROM registrations AS member
      WHERE member.activity_key = 'membership:egc-mobile'
        AND member.normalized_phone = registrations.normalized_phone
      LIMIT 1
    )
    WHERE registration_kind = 'formation'
      AND member_id IS NULL
  `).run();
  db.prepare(`
    UPDATE donation_intents
    SET member_id = (
      SELECT member.id
      FROM registrations AS member
      WHERE member.activity_key = 'membership:egc-mobile'
        AND member.normalized_phone = donation_intents.normalized_phone
      LIMIT 1
    )
    WHERE member_id IS NULL
  `).run();
  db.exec(`
    CREATE INDEX IF NOT EXISTS testimonies_published_id
      ON testimonies(published, id DESC);
    CREATE INDEX IF NOT EXISTS testimonies_mailbox_token_hash
      ON testimonies(mailbox_token_hash)
      WHERE mailbox_token_hash <> '';
  `);

  db.exec(`
    CREATE INDEX IF NOT EXISTS registrations_church_status_id
      ON registrations(church_status, id DESC);
    CREATE INDEX IF NOT EXISTS registrations_church_role_id
      ON registrations(church_role, id DESC);
    CREATE INDEX IF NOT EXISTS registrations_training_status_id
      ON registrations(training_status, id DESC);
    CREATE INDEX IF NOT EXISTS registrations_formation_status_token_hash
      ON registrations(formation_status_token_hash)
      WHERE formation_status_token_hash <> '';
    CREATE INDEX IF NOT EXISTS registrations_status_church_status_role_id
      ON registrations(status, church_status, church_role, id DESC);
    CREATE UNIQUE INDEX IF NOT EXISTS registrations_member_username_unique
      ON registrations(member_username COLLATE NOCASE)
      WHERE member_username <> '';
  `);
  db.exec(`
    UPDATE registrations
    SET address = COALESCE(NULLIF(json_extract(answers_json, '$.adresse'), ''),
                           NULLIF(json_extract(answers_json, '$.address'), ''), address),
        city = COALESCE(NULLIF(json_extract(answers_json, '$.ville'), ''),
                        NULLIF(json_extract(answers_json, '$.city'), ''), city),
        district = COALESCE(NULLIF(json_extract(answers_json, '$.arrondissement'), ''),
                            NULLIF(json_extract(answers_json, '$.district'), ''), district)
    WHERE json_valid(answers_json)
  `);
  db.exec(`
    UPDATE registrations
    SET church_status = COALESCE(NULLIF(json_extract(answers_json, '$.statut'), ''), church_status),
        church_role = COALESCE(NULLIF(json_extract(answers_json, '$.services'), ''), church_role)
    WHERE json_valid(answers_json)
  `);
  db.exec(`
    UPDATE registrations
    SET training_status = CASE
      WHEN registration_kind = 'formation' AND training_status = '' THEN 'in_progress'
      WHEN registration_kind = 'membership' THEN ''
      ELSE training_status
    END
  `);

  return db;
}
