export const SUPER_ADMIN_EMAIL = 'zhangwj159@onewo.com'

export function isSuperAdmin(user) {
  return typeof user?.email === 'string' && user.email.trim().toLowerCase() === SUPER_ADMIN_EMAIL
}
