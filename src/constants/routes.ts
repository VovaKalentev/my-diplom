export const ROUTES = {
  HOME: '/',
  REPORT: '/report',
} as const;

export type ROUTES = (typeof ROUTES)[keyof typeof ROUTES];
