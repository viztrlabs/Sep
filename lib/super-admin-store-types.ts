
function makeSafeProxy(fallback: any = {}): any {
  return new Proxy(fallback, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === "then" || typeof prop === "symbol") return undefined;
      return (..._args: any[]) => undefined;
    },
  });
}

export type Booking = any;
export const Booking: any = {};
export type BookingServiceType = any;
export const BookingServiceType: any = {};
export type BookingStatus = any;
export const BookingStatus: any = {};
export type Comment = any;
export const Comment: any = {};
export type CommentFilters = any;
export const CommentFilters: any = {};
export type CommentStatus = any;
export const CommentStatus: any = {};
export type CreateComment = any;
export const CreateComment: any = {};
export type GA4Credentials = any;
export const GA4Credentials: any = {};
export type GA4CredentialsInput = any;
export const GA4CredentialsInput: any = {};
export type GTMPageRule = any;
export const GTMPageRule: any = {};
export type GTMSettings = any;
export const GTMSettings: any = {};
export type GTMSettingsInput = any;
export const GTMSettingsInput: any = {};
export type UpdateComment = any;
export const UpdateComment: any = {};
export type UpdateGA4Credentials = any;
export const UpdateGA4Credentials: any = {};
