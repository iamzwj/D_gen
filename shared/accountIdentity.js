export const ACCOUNT_IDENTITY_LABELS = Object.freeze({
  marketing: '营销部',
  happiness: '幸福社',
  yanxuanjia: '研选家',
  pulin: '朴邻',
})

const IDENTITY_BRANDS = Object.freeze({ yanxuanjia: '研选家', pulin: '朴邻' })

export function scopedBrand(user) {
  return Object.hasOwn(IDENTITY_BRANDS, user?.identity) ? IDENTITY_BRANDS[user.identity] : null
}

export function canViewBrand(user, brand) {
  const scope = scopedBrand(user)
  return Boolean(user) && (!scope || scope === brand)
}
