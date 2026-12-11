import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const adminUsers = sqliteTable('admin_users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  lastLoginAt: text('last_login_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const adminSessions = sqliteTable('admin_sessions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  tokenHash: text('token_hash').notNull().unique(),
  userId: integer('user_id')
    .notNull()
    .references(() => adminUsers.id, { onDelete: 'cascade' }),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  expiresAt: text('expires_at').notNull(),
  createdAt: text('created_at').notNull(),
});

export const companySettings = sqliteTable('company_settings', {
  id: integer('id').primaryKey(),
  whatsappE164: text('whatsapp_e164').notNull().default('5571991022674'),
  phoneDisplay: text('phone_display').notNull().default('(71) 9 9102-2674'),
  cityRegion: text('city_region').notNull().default('Salvador - BA'),
  acceptsNationalShipping: integer('accepts_national_shipping', { mode: 'boolean' })
    .notNull()
    .default(true),
  email: text('email').notNull().default(''),
  address: text('address').notNull().default(''),
  businessHours: text('business_hours').notNull().default(''),
  aboutHistory: text('about_history').notNull().default(''),
  yearsExperienceLabel: text('years_experience_label').notNull().default(''),
  googleReviewsUrl: text('google_reviews_url').notNull().default(''),
  googleRatingLabel: text('google_rating_label').notNull().default(''),
  logoUrl: text('logo_url').notNull().default(''),
  updatedAt: text('updated_at').notNull(),
});

export const mediaBlobs = sqliteTable(
  'media_blobs',
  {
    storedFilename: text('stored_filename').primaryKey(),
    visibility: text('visibility').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    dataBase64: text('data_base64').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_media_visibility').on(t.visibility)]
);

export const services = sqliteTable('services', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  iconName: text('icon_name').notNull(),
  isFeatured: integer('is_featured', { mode: 'boolean' }).notNull().default(false),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const categories = sqliteTable('categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

export const galleryItems = sqliteTable(
  'gallery_items',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    categoryId: integer('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    serviceId: integer('service_id').references(() => services.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    description: text('description').notNull(),
    imagePath: text('image_path').notNull(),
    altText: text('alt_text').notNull(),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_gallery_cat_active').on(t.categoryId, t.isActive)]
);

export const beforeAfterItems = sqliteTable('before_after_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  categoryLabel: text('category_label').notNull(),
  description: text('description').notNull(),
  beforeImagePath: text('before_image_path'),
  afterImagePath: text('after_image_path'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const testimonials = sqliteTable(
  'testimonials',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    customerName: text('customer_name').notNull(),
    customerRoleOrCity: text('customer_role_or_city').notNull().default(''),
    partOrVehicle: text('part_or_vehicle').notNull(),
    serviceTitle: text('service_title').notNull().default(''),
    rating: integer('rating').notNull().default(5),
    quoteText: text('quote_text').notNull(),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_testimonials_active').on(t.isActive, t.sortOrder)]
);

export const quoteRequests = sqliteTable('quote_requests', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  trackingCode: text('tracking_code').notNull().unique(),
  customerSegment: text('customer_segment').notNull().default('automotivo_particular'),
  customerName: text('customer_name').notNull(),
  customerEmail: text('customer_email').notNull(),
  customerPhoneDigits: text('customer_phone_digits').notNull(),
  cityState: text('city_state').notNull().default(''),
  companyDocument: text('company_document').notNull().default(''),
  vehicleType: text('vehicle_type').notNull(),
  partName: text('part_name').notNull(),
  substrateMaterial: text('substrate_material').notNull().default('nao_sei'),
  serviceId: integer('service_id').references(() => services.id, { onDelete: 'set null' }),
  serviceTitleSnapshot: text('service_title_snapshot').notNull(),
  partCondition: text('part_condition').notNull(),
  notes: text('notes').notNull(),
  status: text('status').notNull().default('pending'),
  emailNotifiedAt: text('email_notified_at'),
  ipHash: text('ip_hash'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const quoteAttachments = sqliteTable('quote_attachments', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  quoteRequestId: integer('quote_request_id')
    .notNull()
    .references(() => quoteRequests.id, { onDelete: 'cascade' }),
  storedFilename: text('stored_filename').notNull().unique(),
  originalFilename: text('original_filename').notNull(),
  mimeType: text('mime_type').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  createdAt: text('created_at').notNull(),
});

export const orders = sqliteTable(
  'orders',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    trackingCode: text('tracking_code').notNull(),
    quoteRequestId: integer('quote_request_id')
      .unique()
      .references(() => quoteRequests.id, { onDelete: 'set null' }),
    customerName: text('customer_name').notNull(),
    customerEmailNormalized: text('customer_email_normalized').notNull(),
    customerPhoneLast4: text('customer_phone_last4').notNull(),
    customerPhoneDigits: text('customer_phone_digits').notNull(),
    partSummary: text('part_summary').notNull(),
    serviceTitle: text('service_title').notNull(),
    currentStage: integer('current_stage').notNull().default(1),
    publicNote: text('public_note'),
    internalNote: text('internal_note'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [uniqueIndex('uq_orders_tracking').on(t.trackingCode)]
);

export const orderStageHistory = sqliteTable(
  'order_stage_history',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    stage: integer('stage').notNull(),
    stageLabel: text('stage_label').notNull(),
    publicNote: text('public_note'),
    changedByUserId: integer('changed_by_user_id').references(() => adminUsers.id, {
      onDelete: 'set null',
    }),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_order_history_order').on(t.orderId)]
);

export const rateLimits = sqliteTable(
  'rate_limits',
  {
    bucketKey: text('bucket_key').primaryKey(),
    timestampsJson: text('timestamps_json').notNull(),
    lastHitMs: integer('last_hit_ms').notNull(),
    expiresAtMs: integer('expires_at_ms').notNull(),
  },
  (t) => [index('idx_rate_limits_expires').on(t.expiresAtMs)]
);
