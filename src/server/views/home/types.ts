import type {
  PublicBeforeAfterDto,
  PublicCategoryDto,
  PublicCompanyProfileDto,
  PublicGalleryItemDto,
  PublicServiceDto,
  PublicTestimonialDto,
} from '../../../shared/types.js';

export interface HomeViewProps {
  readonly csrfToken: string;
  readonly company: PublicCompanyProfileDto;
  readonly services: readonly PublicServiceDto[];
  readonly categories: readonly PublicCategoryDto[];
  readonly galleryItems: readonly PublicGalleryItemDto[];
  readonly beforeAfterItems: readonly PublicBeforeAfterDto[];
  readonly testimonials: readonly PublicTestimonialDto[];
}

export interface HomeRenderContext {
  readonly props: HomeViewProps;
  readonly company: PublicCompanyProfileDto;
  readonly canonicalUrl: string;
  readonly ogImageUrl: string;
  readonly whatsappHref: string;
  readonly shippingWhatsappHref: string;
}
