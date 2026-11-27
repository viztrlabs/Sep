import { z } from 'zod';

const flexObj = () => z.record(z.any());

export const PaginationParamsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

export const ProjectTypeSchema = z.string();
export const ProjectStatusSchema = z.string();
export const PaymentStatusSchema = z.string();
export const FeatureToggleCategorySchema = z.string();
export const FeatureToggleEnvironmentSchema = z.string();
export const GpuNodeStatusSchema = z.string();

export const AdminUserSchema = flexObj();
export const UpdateAdminUserSchema = flexObj();
export const BookingSchema = flexObj();
export const CreateBookingSchema = flexObj();
export const UpdateBookingSchema = flexObj();
export const ApproveBookingSchema = flexObj();
export const RejectBookingSchema = flexObj();
export const BookingFiltersSchema = flexObj();
export const ContactFiltersSchema = flexObj();
export const CreateContactSchema = flexObj();
export const ManagedProjectSchema = flexObj();
export const CreateProjectSchema = flexObj();
export const UpdateProjectSchema = flexObj();
export const FeatureToggleSchema = flexObj();
export const UpdateFeatureToggleSchema = flexObj();
export const GpuNodeSchema = flexObj();
export const UpdateGpuNodeSchema = flexObj();
export const GpuFiltersSchema = flexObj();
export const CreateSystemLogSchema = flexObj();
export const TourSchema = flexObj();
export const CreateTourSchema = flexObj();
export const UpdateTourSchema = flexObj();
export const CreateXRLinkSchema = flexObj();

export type PaginationParams = z.infer<typeof PaginationParamsSchema>;
export type AdminUser = Record<string, any>;
export type UpdateAdminUser = Record<string, any>;
export type Booking = Record<string, any>;
export type CreateBooking = Record<string, any>;
export type UpdateBooking = Record<string, any>;
export type ApproveBooking = Record<string, any>;
export type RejectBooking = Record<string, any>;
export type BookingFilters = Record<string, any>;
export type ContactFilters = Record<string, any>;
export type ContactStats = Record<string, any>;
export type ContactSubmission = Record<string, any>;
export type ManagedProject = Record<string, any>;
export type CreateProject = Record<string, any>;
export type UpdateProject = Record<string, any>;
export type FeatureToggle = Record<string, any>;
export type UpdateFeatureToggle = Record<string, any>;
export type GpuNode = Record<string, any>;
export type UpdateGpuNode = Record<string, any>;
export type GpuFilters = Record<string, any>;
export type SystemHealthLog = Record<string, any>;
export type Tour = Record<string, any>;
export type CreateTour = Record<string, any>;
export type UpdateTour = Record<string, any>;
export type XRLink = Record<string, any>;
export type RevenueMetric = Record<string, any>;
export type RevenueSummary = Record<string, any>;
