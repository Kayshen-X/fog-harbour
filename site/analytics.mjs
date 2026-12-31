import { initializeApp } from 'firebase/app'
import { initializeAnalytics, isSupported, logEvent, setConsent, setAnalyticsCollectionEnabled } from 'firebase/analytics'
import { eventData } from './events.mjs'

const config = {
  apiKey: FIREBASE_WEB_API_KEY,
  projectId: 'fog-harbour',
  appId: '1:22792411634:web:228063b01df6da01f0736b',
  measurementId: 'G-PJP8X1ETZV',
}
const canonical = 'https://kayshen-x.github.io/fog-harbour/'
const context = {
  page_location: canonical, page_title: '雾港夜局', page_referrer: '',
  game_id: 'fog_harbour'
}
let analytics, starting, active = false, epoch = 0
async function init() {
  if (!(await isSupported()) || !active) return
  const defaults = {
    ...context, send_page_view: false, allow_google_signals: false,
    allow_ad_personalization_signals: false, cookie_prefix: 'fogharbour',
    cookie_domain: 'none', cookie_path: '/fog-harbour/', cookie_expires: 2592000,
    cookie_update: false
  }
  window.dataLayer ??= []
  function push() { window.dataLayer.push(arguments) }
  push('set', defaults)
  setConsent({
    analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied',
    ad_personalization: 'denied', personalization_storage: 'denied'
  })
  const app = initializeApp(config, 'fog-harbour-pages')
  analytics = initializeAnalytics(app, {config: defaults})
  return analytics
}
export function track(name, round, flag) {
  if (!active) return
  const fields = eventData(name, round, flag)
  if (!fields) return
  const current = epoch
  starting?.then(a => {
    if (a && active && current === epoch) logEvent(a, name, {...context, ...fields})
  }).catch(() => {})
}
export function enable() {
  if (active || !config.apiKey || location.origin + location.pathname.replace(/index\.html$/, '') !== canonical) return
  active = true
  window['ga-disable-' + config.measurementId] = false
  if (analytics) {
    setConsent({analytics_storage:'granted'})
    setAnalyticsCollectionEnabled(analytics, true)
  }
  starting ??= init().catch(() => null)
  track('page_view')
}
export function disable() {
  active = false
  epoch++
  window['ga-disable-' + config.measurementId] = true
  if (analytics) {
    setAnalyticsCollectionEnabled(analytics, false)
    setConsent({analytics_storage: 'denied'})
  } else starting = null
  for (const entry of document.cookie.split(';')) {
    const name = entry.split('=')[0].trim()
    if (/^fogharbour[_a-zA-Z0-9-]*$/.test(name))
      document.cookie = name + '=; Max-Age=0; Path=/fog-harbour/; SameSite=Lax; Secure'
  }
}
