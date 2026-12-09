import type { z } from 'zod';
import type {
  adminBeforeAfterSchema,
  adminCategorySchema,
  adminCompanySettingsSchema,
  adminGalleryItemSchema,
  adminLoginSchema,
  adminOrderStageUpdateSchema,
  adminQuoteStatusUpdateSchema,
  adminServiceSchema,
  adminTestimonialSchema,
  orderTrackQuerySchema,
  quoteSimulatorSchema,
} from './schemas.js';

export type QuoteSimulatorInput = z.infer<typeof quoteSimulatorSchema>;
export type OrderTrackQueryInput = z.infer<typeof orderTrackQuerySchema>;
export type AdminLoginInput = z.infer<typeof adminLoginSchema>;
export type AdminServiceInput = z.infer<typeof adminServiceSchema>;
export type AdminCategoryInput = z.infer<typeof adminCategorySchema>;
export type AdminGalleryItemInput = z.infer<typeof adminGalleryItemSchema>;
export type AdminBeforeAfterInput = z.infer<typeof adminBeforeAfterSchema>;
export type AdminTestimonialInput = z.infer<typeof adminTestimonialSchema>;
export type AdminCompanySettingsInput = z.infer<typeof adminCompanySettingsSchema>;
export type AdminOrderStageUpdateInput = z.infer<typeof adminOrderStageUpdateSchema>;
export type AdminQuoteStatusUpdateInput = z.infer<typeof adminQuoteStatusUpdateSchema>;

export interface PublicCompanyProfileDto {
  readonly whatsappE164: string;
  readonly isWhatsappConfigured: boolean;
  readonly phoneDisplay: string;
  readonly isPhoneConfigured: boolean;
  readonly cityRegion: string;
  readonly acceptsNationalShipping: boolean;
  readonly email: string;
  readonly isEmailConfigured: boolean;
  readonly address: string;
  readonly isAddressConfigured: boolean;
  readonly businessHours: string;
  readonly isBusinessHoursConfigured: boolean;
  readonly aboutHistory: string;
  readonly yearsExperienceLabel: string;
  readonly googleReviewsUrl: string;
  readonly googleRatingLabel: string;
  readonly logoUrl: string;
  readonly defaultWhatsappMessage: string;
}

export interface PublicServiceDto {
  readonly id: number;
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly iconName: string;
  readonly isFeatured: boolean;
  readonly sortOrder: number;
}

export interface PublicCategoryDto {
  readonly id: number;
  readonly slug: string;
  readonly name: string;
  readonly sortOrder: number;
}

export interface PublicGalleryItemDto {
  readonly id: number;
  readonly categoryId: number;
  readonly categorySlug: string;
  readonly categoryName: string;
  readonly serviceId: number | null;
  readonly serviceTitle: string | null;
  readonly title: string;
  readonly description: string;
  readonly imagePath: string;
  readonly altText: string;
  readonly sortOrder: number;
}

export interface PublicBeforeAfterDto {
  readonly id: number;
  readonly title: string;
  readonly categoryLabel: string;
  readonly description: string;
  readonly beforeImagePath: string | null;
  readonly afterImagePath: string | null;
  readonly sortOrder: number;
}

export interface PublicTestimonialDto {
  readonly id: number;
  readonly customerName: string;
  readonly customerRoleOrCity: string;
  readonly partOrVehicle: string;
  readonly serviceTitle: string;
  readonly rating: number;
  readonly quoteText: string;
  readonly sortOrder: number;
}

export interface OrderTimelineEventDto {
  readonly stage: number;
  readonly stageLabel: string;
  readonly publicNote: string | null;
  readonly createdAt: string;
}

export interface PublicTrackedOrderDto {
  readonly trackingCode: string;
  readonly partSummary: string;
  readonly serviceTitle: string;
  readonly currentStage: number;
  readonly currentStageLabel: string;
  readonly publicNote: string | null;
  readonly updatedAt: string;
  readonly history: readonly OrderTimelineEventDto[];
}

export interface QuoteSubmissionResponseDto {
  readonly success: boolean;
  readonly message: string;
  readonly trackingCode?: string;
  readonly whatsappUrl?: string;
  readonly isWhatsappConfigured?: boolean;
  readonly errors?: readonly string[];
}

export interface OrderTrackResponseDto {
  readonly success: boolean;
  readonly message?: string;
  readonly order?: PublicTrackedOrderDto;
}

export interface AdminDashboardKpisDto {
  readonly pendingQuotes: number;
  readonly activeOrders: number;
  readonly completedOrders: number;
  readonly totalGalleryProjects: number;
  readonly isEphemeralDb: boolean;
}
